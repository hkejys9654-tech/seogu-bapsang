// 자동 배포: main에 올라오면 GitHub가 파이어베이스에 반영 (.github/workflows/deploy-server.yml)
// 서구밥상 호출 알림 서버 (Blaze 요금제)
// 비용 안전장치: 서버는 최대 2대·256MB만 쓰고, 호출 상태가 "called"로 바뀔 때 한 번만 알림을 보냅니다.
const {setGlobalOptions}=require("firebase-functions/v2");
const {onDocumentUpdated}=require("firebase-functions/v2/firestore");
const {onRequest}=require("firebase-functions/v2/https");
const {initializeApp}=require("firebase-admin/app");
const {getFirestore}=require("firebase-admin/firestore");
const {getMessaging}=require("firebase-admin/messaging");
const {getAuth}=require("firebase-admin/auth");
const {defineSecret}=require("firebase-functions/params");
const crypto=require("crypto");

initializeApp();
setGlobalOptions({region:"asia-northeast3",maxInstances:2,memory:"256MiB",timeoutSeconds:30});

// 한 사람 = 국·부서·이름·번호 네 가지가 모두 같은 사람 (앱의 personId와 같은 계산)
const personId=p=>{if(!p)return"";if(typeof p.pid==="string"&&/^[0-9]{4}-[0-9a-f]{8}$/.test(p.pid))return p.pid;const emp=String(p.emp||"");if(!/^[0-9]{4}$/.test(emp))return"";const s=[p.orgKey,p.dept,p.name].map(v=>String(v||"").normalize("NFC").replace(/\s+/g,"")).join("|");let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return emp+"-"+h.toString(16).padStart(8,"0")};
const sameName=(a,b)=>String(a||"").replace(/\s+/g,"")===String(b||"").replace(/\s+/g,"");
const APP_URL="https://hkejys9654-tech.github.io/seogu-bapsang/?open=my";

exports.registerPushToken=onRequest({cors:["https://hkejys9654-tech.github.io"]},async (request,response)=>{
  if(request.method!=="POST")return response.status(405).json({error:"method_not_allowed"});
  const {token,emp,name,orgKey,dept}=request.body||{};
  if(typeof token!=="string"||token.length<20||token.length>4096||!/^[0-9]{4}$/.test(String(emp||"")))return response.status(400).json({error:"invalid_request"});
  const clip=v=>String(v||"").slice(0,40);
  const pid=personId({emp:String(emp),orgKey:clip(orgKey),dept:clip(dept),name:clip(name)});
  await getFirestore().collection("pushTokens").doc(pid).set({token,pid,emp:String(emp),name:clip(name),orgKey:clip(orgKey),dept:clip(dept),enabled:true,updatedAt:new Date()},{merge:true});
  return response.json({ok:true});
});

// 직원 명단: 앱이 명단을 직접 읽거나 고치지 못하게 막고, 이 창구로만 등록·검색합니다.
// 검색은 이름 두 글자 이상, 한 번에 8명까지. 청사 와이파이는 모두 같은 주소로 보이므로 주소당 분당 300회로 넉넉히 둡니다.
const STAFF_PER_MIN=300,staffHits=new Map();
function staffBusy(ip,now){
  if(staffHits.size>500)staffHits.clear();
  const h=staffHits.get(ip);
  if(!h||now-h.at>=60000){staffHits.set(ip,{at:now,n:1});return false}
  return ++h.n>STAFF_PER_MIN;
}
exports.staffDirectory=onRequest({cors:["https://hkejys9654-tech.github.io"]},async (request,response)=>{
  if(request.method!=="POST")return response.status(405).json({error:"method_not_allowed"});
  const b=request.body||{},flat=v=>String(v||"").normalize("NFC").replace(/\s+/g,"");
  if(b.action==="ready")return response.json({ok:true}); // 검색창을 열 때 서버를 미리 깨움(명단은 읽지 않음)
  const ip=String((request.headers||{})["x-forwarded-for"]||request.ip||"unknown").split(",")[0].trim();
  if(staffBusy(ip,Date.now()))return response.status(429).json({error:"too_many"});
  const staff=getFirestore().collection("staff");
  if(b.action==="search"){
    const q=flat(b.q);
    if(!/^[가-힣]{2,5}$/.test(q))return response.status(400).json({error:"invalid_name"});
    const snap=await staff.where("nameKey",">=",q).where("nameKey","<=",q+"\uf8ff").limit(8).get();
    return response.json({rows:snap.docs.map(d=>{const v=d.data();return {pid:v.pid||"",emp:v.emp||d.id.slice(0,4),name:v.name||"",orgKey:v.orgKey||"",dept:v.dept||""}})});
  }
  if(b.action==="save"){
    const clip=v=>String(v||"").slice(0,40),name=flat(b.name),emp=String(b.emp||""),orgKey=clip(b.orgKey),dept=clip(b.dept);
    if(!/^[가-힣]{2,5}$/.test(name)||!/^[0-9]{4}$/.test(emp)||!dept)return response.status(400).json({error:"invalid_request"});
    const pid=personId({emp,orgKey,dept,name});
    await staff.doc(pid).set({pid,emp,name,nameKey:name,orgKey,orgName:clip(b.orgName),dept,updatedAt:new Date()},{merge:true});
    return response.json({ok:true});
  }
  return response.status(400).json({error:"invalid_request"});
});

// 대표자와 함께 가는 직원(동행)에게 모두 알림을 보냅니다.
exports.notifyEntryCall=onDocumentUpdated("reservations/{reservationId}",async event=>{
  if(!event.data)return;
  const before=event.data.before.data(),after=event.data.after.data();
  if(!after||after.callStatus!=="called"||!after.emp)return;
  if(before&&before.callStatus==="called"&&before.callBatchId===after.callBatchId)return;

  // 받는 사람: 대표자 + 동행. 네 가지 정보로 만든 열쇠로 찾고, 예전(번호만) 등록은 이름·부서가 같을 때만 씀
  const people=[after,...(Array.isArray(after.members)?after.members:[])].filter(m=>m&&/^[0-9]{4}$/.test(String(m.emp||""))).slice(0,10);
  const db=getFirestore(),queue=String(after.queueNumber||"").padStart(3,"0");
  const found=await Promise.all(people.map(async m=>{
    const pid=m===after||m.orgKey?personId(m):(typeof m.pid==="string"?m.pid:"");
    if(pid){const d=await db.collection("pushTokens").doc(pid).get();if(d.exists)return d;}
    const old=await db.collection("pushTokens").doc(String(m.emp)).get();
    return old.exists&&sameName(old.data().name,m.name)&&sameName(old.data().dept,m.dept)?old:null;
  }));
  const docs=[...new Map(found.filter(Boolean).map(d=>[d.ref.path,d])).values()];
  await Promise.all(docs.filter(d=>d.exists&&d.data().enabled!==false&&d.data().token).map(async d=>{
    try{
      await getMessaging().send({
        token:d.data().token,
        data:{title:"🍚 지금 입장하세요",body:`${after.time} · 대기번호 ${queue}번 · ${after.callToken||"초록 입장표를 확인하세요"}`,url:APP_URL,reservationId:event.params.reservationId},
        webpush:{headers:{Urgency:"high",TTL:"600"},fcmOptions:{link:APP_URL}}
      });
    }catch(err){
      // 앱을 지웠거나 알림을 끈 휴대폰은 다음부터 보내지 않습니다.
      if(/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(String(err&&err.code)))await d.ref.set({enabled:false,updatedAt:new Date()},{merge:true});
      else console.error(err);
    }
  }));
});

// 관리자 로그인: 번호는 서버 비밀값(ADMIN_CODE)에만 있고 앱에는 없습니다.
// 맞으면 그 기기의 로그인에 12시간짜리 관리자 표시를 붙이고, Firestore 규칙이 이 표시를 확인합니다.
// 같은 곳에서 5번 틀리면 15분, 전체에서 한 시간에 30번 틀리면 15분 동안 잠급니다.
const ADMIN_CODE=defineSecret("ADMIN_CODE");
const ADMIN_HOURS=12,MAX_FAILS=5,GLOBAL_FAILS=30,LOCK_MS=15*60*1000,WINDOW_MS=60*60*1000;
const sha=v=>crypto.createHash("sha256").update(String(v)).digest();
exports.adminLogin=onRequest({cors:["https://hkejys9654-tech.github.io"],secrets:[ADMIN_CODE]},async (request,response)=>{
  if(request.method!=="POST")return response.status(405).json({error:"method_not_allowed"});
  const {code,idToken}=request.body||{};
  if(typeof code!=="string"||!code||code.length>64||typeof idToken!=="string")return response.status(400).json({error:"invalid_request"});
  let uid;
  try{uid=(await getAuth().verifyIdToken(idToken)).uid;}catch(err){return response.status(401).json({error:"invalid_token"});}
  const db=getFirestore(),now=Date.now();
  const ip=String(request.headers["x-forwarded-for"]||request.ip||"unknown").split(",")[0].trim();
  const refs=[db.collection("adminAttempts").doc("ip_"+sha(ip).toString("hex").slice(0,32)),db.collection("adminAttempts").doc("all")];
  const states=(await Promise.all(refs.map(r=>r.get()))).map(s=>s.exists?s.data():{});
  const lock=Math.max(...states.map(d=>Number(d.lockUntil||0)));
  if(lock>now)return response.status(429).json({error:"locked",minutes:Math.ceil((lock-now)/60000)});
  const ok=crypto.timingSafeEqual(sha(code),sha(ADMIN_CODE.value()));
  if(!ok){
    await db.runTransaction(async tx=>{
      const cur=(await Promise.all(refs.map(r=>tx.get(r)))).map(s=>s.exists?s.data():{});
      cur.forEach((d,i)=>{
        const fresh=now-Number(d.windowStart||0)>WINDOW_MS,fails=(fresh?0:Number(d.fails||0))+1,limit=i===0?MAX_FAILS:GLOBAL_FAILS;
        tx.set(refs[i],fails>=limit?{fails:0,windowStart:now,lockUntil:now+LOCK_MS}:{fails,windowStart:fresh?now:Number(d.windowStart),lockUntil:0});
      });
    });
    return response.status(403).json({error:"wrong_code"});
  }
  await refs[0].set({fails:0,windowStart:now,lockUntil:0});
  const expiresAt=now+ADMIN_HOURS*60*60*1000;
  await getAuth().setCustomUserClaims(uid,{admin:true,adminExp:expiresAt});
  return response.json({ok:true,expiresAt});
});

// 자동 호출: 평일 11~12시 매분 실행. 타임이 시작되면 그 타임 예약자 전원을 '호출'로 바꾸고(→ notifyEntryCall이 알림 발송),
// 타임 동안 새로 들어온 대기자(재대기 등)도 이어서 부릅니다. 관리자가 '마감'한 타임은 건너뜁니다.
const {onSchedule}=require("firebase-functions/v2/scheduler");
const DEFAULT_SLOTS=[["11:40",40],["11:45",40],["11:50",40],["11:55",40],["12:00",40],["12:05",40]];
const WORDS=["솔잎","한결","새봄","느티","푸른","이음","바른","마루","온빛","다온"];
const toMin=t=>{const [h,m]=String(t).split(":").map(Number);return h*60+m;};
function koreaNow(){const d=new Date(Date.now()+9*3600*1000);return {date:d.toISOString().slice(0,10),min:d.getUTCHours()*60+d.getUTCMinutes()};}
function slotsFor(date,versions){
  let pick=null;for(const v of versions||[])if(v&&typeof v.from==="string"&&v.from<=date&&(!pick||v.from>pick.from))pick=v;
  const list=pick&&Array.isArray(pick.slots)?pick.slots.map(s=>[String(s.time),Number(s.cap)]).filter(s=>/^\d{2}:\d{2}$/.test(s[0])):[];
  return (list.length?list:DEFAULT_SLOTS).sort((a,b)=>a[0].localeCompare(b[0]));
}
function slotEnd(slots,i){const start=toMin(slots[i][0]);if(i<slots.length-1)return toMin(slots[i+1][0]);return start+(i>0?start-toMin(slots[i-1][0]):5);}
exports.autoCallSlots=onSchedule({schedule:"* 11-12 * * 1-5",timeZone:"Asia/Seoul",retryCount:0,maxInstances:1},async()=>{
  const db=getFirestore(),{date,min}=koreaNow();
  // 2026-11-25 한꺼번에 몰리는 문제로 중단. config/autoCall 문서의 enabled가 true일 때만 동작(스케줄러도 일시중지해 둠).
  const sw=await db.collection("config").doc("autoCall").get();
  if(!sw.exists||sw.data().enabled!==true)return;
  const cfg=await db.collection("config").doc("slotSchedule").get();
  const slots=slotsFor(date,cfg.exists?cfg.data().versions:[]);
  for(let i=0;i<slots.length;i++){
    const time=slots[i][0];
    if(min<toMin(time)||min>=slotEnd(slots,i))continue;
    const key=date+"_"+time.replace(":",""),controlRef=db.collection("queueControls").doc(key),slotRef=db.collection("slotCounts").doc(key);
    const query=db.collection("reservations").where("date","==",date).where("time","==",time).where("status","==","reserved");
    await db.runTransaction(async tx=>{
      const [control,ledgerSnap,rows]=await Promise.all([tx.get(controlRef),tx.get(slotRef),tx.get(query)]);
      if(control.exists&&control.data().closed===true)return;
      const waiting=rows.docs.filter(d=>{const r=d.data();return r.qrEligible!==false&&r.callStatus!=="called";});
      if(!waiting.length)return;
      const now=new Date(),token="초록 · "+WORDS[Math.floor(Math.random()*WORDS.length)],batchId=key+"_auto_"+now.getTime();
      const entries={};
      for(const d of waiting){
        const r=d.data();
        tx.update(d.ref,{callStatus:"called",callToken:token,callBatchId:batchId,calledAt:now,autoCalled:true,updatedAt:now});
        const q=Number(r.queueNumber);if(Number.isInteger(q)&&q>0)entries[String(q)]={size:Math.max(1,Math.min(10,Math.trunc(Number(r.partySize)||1))),waiting:false};
      }
      if(Object.keys(entries).length&&ledgerSnap.exists)tx.set(slotRef,{queueEntries:entries,updatedAt:now},{merge:true});
      tx.set(controlRef,{date,time,callRevision:Number(control.exists&&control.data().callRevision||0)+1,autoCalledAt:now,updatedAt:now},{merge:true});
    });
  }
});

// 매일 점검 보고서 (평일 13:30, 점심 운영이 끝난 뒤).
// 예전 "순위 보고서" 함수 자리를 그대로 씁니다(이름을 바꾸면 예약 작업이 하나 더 생겨서 이름은 유지).
// 결과는 이름을 "이*민"처럼 가려 dailyReports/health_{날짜} 에 저장 → 열쇠 없이 열람 가능. 읽기 2천 번 안팎이라 무료 한도 안입니다.
const READ_PRICE_KRW_PER_1000=0.248; // 2026년 11월 실제 청구서 기준(170만 건에 422원)
async function readOpsSince(startMs,endMs){
  const tokenRes=await fetch("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",{headers:{"Metadata-Flavor":"Google"}});
  if(!tokenRes.ok)throw new Error("token "+tokenRes.status);
  const {access_token}=await tokenRes.json();
  const secs=Math.max(60,Math.round((endMs-startMs)/1000));
  const q=new URLSearchParams({
    filter:'metric.type="firestore.googleapis.com/document/read_ops_count"',
    "interval.startTime":new Date(startMs).toISOString(),"interval.endTime":new Date(endMs).toISOString(),
    "aggregation.alignmentPeriod":secs+"s","aggregation.perSeriesAligner":"ALIGN_SUM",
    "aggregation.crossSeriesReducer":"REDUCE_SUM","aggregation.groupByFields":"metric.label.type"
  });
  const res=await fetch(`https://monitoring.googleapis.com/v3/projects/seogu-bapsang/timeSeries?${q}`,{headers:{Authorization:`Bearer ${access_token}`}});
  if(!res.ok)throw new Error("monitoring "+res.status);
  const body=await res.json(),out={total:0};
  for(const ts of body.timeSeries||[]){
    const type=(ts.metric&&ts.metric.labels&&ts.metric.labels.type)||"OTHER";
    // 조회 구간 길이만큼씩 묶어 달라고 하면 바로 전 구간(전날치)이 한 점 더 딸려올 때가 있어, 끝 시각이 가장 늦은 점 하나만 씁니다.
    const last=(ts.points||[]).reduce((a,p)=>!a||Date.parse(p.interval.endTime)>Date.parse(a.interval.endTime)?p:a,null);
    const n=last?Number(last.value.int64Value||last.value.doubleValue||0):0;
    out[type]=(out[type]||0)+n;out.total+=n;
  }
  return out;
}
// 무료 한도(하루 5만 번)는 미국 태평양 시간 자정(한국 17시, 서머타임 땐 16시)에 다시 채워집니다.
function quotaDayStart(nowMs){
  const pt=new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date(nowMs));
  const g=t=>Number(pt.find(p=>p.type===t).value);
  const sinceMidnight=((g("hour")*60+g("minute"))*60+g("second"))*1000;
  return nowMs-sinceMidnight-(nowMs%1000);
}
function costOf(reads){const over=Math.max(0,reads-50000);return {over,krw:Math.round(over/1000*READ_PRICE_KRW_PER_1000*10)/10};}
const {runCheck}=require("./health-check.js");
exports.dailyRankReport=onSchedule({schedule:"30 13 * * 1-5",timeZone:"Asia/Seoul",retryCount:1,maxInstances:1},async()=>{
  const db=getFirestore(),now=Date.now();
  const date=new Date(now+9*3600e3).toISOString().slice(0,10);
  const report={date,createdAt:new Date(),by:"firebase"};
  try{Object.assign(report,await runCheck(db,{date,mask:true,nowMs:now}));}
  catch(e){report.text=`🩺 서구밥상 ${date} 점검 실패: ${String(e&&e.message||e).slice(0,200)}`;report.issues=-1;}
  try{
    const today0=quotaDayStart(now),prev0=quotaDayStart(today0-3600e3);
    const cur=await readOpsSince(today0,now),prev=await readOpsSince(prev0,today0);
    report.reads={current:{from:new Date(today0),to:new Date(now),...cur,...costOf(cur.total)},previous:{from:new Date(prev0),to:new Date(today0),...prev,...costOf(prev.total)}};
  }catch(e){report.readsError=String(e&&e.message||e).slice(0,200);}
  await db.collection("dailyReports").doc("health_"+date).set(report);
});
