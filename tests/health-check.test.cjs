const test=require('node:test');
const assert=require('node:assert/strict');
const {runCheck,maskName}=require('../functions/health-check.js');
const ts=ms=>({toMillis:()=>ms});
const D='2026-12-16',open=Date.parse(`${D}T10:00:00+09:00`);
function fakeDb(rows,slotCounts){
  const q=(filter)=>({where:(f,op,v)=>q(r=>filter(r)&&(op==='=='?r[f]===v:op==='>='?r[f]>=v:r[f]<v)),get:async()=>({docs:rows.filter(filter).map(r=>({id:r.id,data:()=>r}))})});
  return {collection:name=>name==='reservations'?q(()=>true):name==='adminAttempts'?{get:async()=>({docs:[]})}:{doc:id=>({get:async()=>name==='config'?{exists:true,data:()=>({versions:[{from:'2026-12-01',slots:[{time:'11:40',cap:10}]}]})}:{exists:id in slotCounts,data:()=>({count:slotCounts[id]})}})}};
}
test('이름 가리기',()=>{assert.equal(maskName('이정민'),'이*민');assert.equal(maskName('김철'),'김*');assert.equal(maskName('남궁민수'),'남**수');});
test('점검: 가짜 이름·장부 불일치·이름 가림',async()=>{
  const rows=[
    {id:'a',date:D,name:'이정민',dept:'기획실',emp:'1111',orgKey:'p',pid:'1111-00000001',time:'11:40',partySize:2,status:'reserved',callStatus:'called',calledAt:open+3600e3*2.4,createdAt:ts(open+800),client:{ua:'Mozilla iPhone Safari',clockOffsetMs:0}},
    {id:'b',date:D,name:'.',dept:'광주은행',emp:'2222',orgKey:'etc',pid:'2222-00000002',time:'11:40',partySize:3,status:'reserved',callStatus:'waiting',createdAt:ts(open+2000),client:{ua:'Mozilla Android Chrome',clockOffsetMs:140000}},
    {id:'c',date:D,name:'박서연',dept:'홍보실',emp:'3333',orgKey:'p',pid:'3333-00000003',time:'11:40',partySize:1,status:'checkedin',callStatus:'called',createdAt:ts(open+5000),client:{ua:'Mozilla iPhone Safari',clockOffsetMs:0}},
  ];
  const {text,issues}=await runCheck(fakeDb(rows,{[`${D}_1140`]:5}),{date:D,mask:true,nowMs:open+3600e3*3.5});
  assert.match(text,/이\*민\(기획실\)/);assert.doesNotMatch(text,/이정민/);
  assert.match(text,/"\."\(광주은행\)/);assert.match(text,/장부 5명 \/ 실제 예약 6명/);assert.match(text,/시계를 1분 이상/);
  assert.ok(issues>=3);
});
test('입장 처리가 하루 0건이면 호출 미처리 목록 대신 한 줄 요약',async()=>{
  const rows=[{id:'a',date:D,name:'이정민',dept:'기획실',emp:'1111',pid:'1111-00000001',time:'11:40',partySize:1,status:'reserved',callStatus:'called',calledAt:open+3600e3*2,createdAt:ts(open+800),client:{ua:'x Safari',clockOffsetMs:0}}];
  const {text}=await runCheck(fakeDb(rows,{[`${D}_1140`]:1}),{date:D,nowMs:open+3600e3*3.5});
  assert.match(text,/입장 처리는 0건/);assert.doesNotMatch(text,/이\*민/);
});
