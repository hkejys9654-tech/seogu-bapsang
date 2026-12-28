const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),html=read('index.html'),server=read('functions/index.js'),rules=read('firestore.rules');
// 실제 서버 코드를 가짜 저장소로 실행
function boot(docs=[]){
  const saved=[],queries=[];
  const staff={where(f,op,v){const q=this.q?{...this.q}:{};q[op]=v;return Object.assign(Object.create(staff),{q})},limit(n){queries.push({...this.q,n});const q=this.q;return {get:async()=>({docs:docs.filter(d=>d.nameKey>=q['>=']&&d.nameKey<=q['<=']).slice(0,n).map(d=>({id:d.pid,data:()=>d}))})}},doc:id=>({set:async(v,o)=>saved.push({id,v,o})})};
  const ctx={exports:{},Map,Date,String,Math,getFirestore:()=>({collection:n=>{assert.equal(n,'staff');return staff}}),onRequest:(o,f)=>f};
  vm.createContext(ctx);vm.runInContext(server.match(/const personId=.*/)[0]+'\n'+server.slice(server.indexOf('const STAFF_PER_MIN='),server.indexOf('// 대표자와 함께 가는 직원(동행)에게 모두 알림')),ctx);
  const call=async(body,method='POST',ip='1.1.1.1')=>{let code=200,out;const res={status(c){code=c;return res},json(v){out=v;return res}};await ctx.exports.staffDirectory({method,body,headers:{'x-forwarded-for':ip}},res);return {code,out:JSON.parse(JSON.stringify(out))}};
  return {call,saved,queries};
}
const P=(name,emp,dept='주택과')=>({pid:emp+'-0000000a',emp,name,nameKey:name,orgKey:'city',orgName:'도시국',dept,updatedAt:1});
test('이름 두 글자 이상만 찾고, 한 번에 8명까지, 필요한 칸만 돌려준다',async()=>{
  const h=boot([...Array(12)].map((_,i)=>P('김민'+'가나다라마바사아자차카타'[i],String(1000+i))).concat(P('이정민','2000')));
  for(const q of ['','김','a','ㅇㅇ','김%','가나다라마바',null,{a:1}])assert.equal((await h.call({action:'search',q})).code,400,String(q));
  assert.equal(h.queries.length,0);
  const r=await h.call({action:'search',q:'김 민'});assert.equal(r.out.rows.length,8);assert.deepEqual(Object.keys(r.out.rows[0]).sort(),['dept','emp','name','orgKey','pid']);
  assert.deepEqual((await h.call({action:'search',q:'이정민'})).out.rows.map(x=>x.name),['이정민']);
});
test('등록은 서버가 열쇠를 직접 계산하고, 실명이 아니면 받지 않는다',async()=>{
  const h=boot();
  assert.equal((await h.call({action:'save',pid:'9999-ffffffff',emp:'7645',name:'강지승',orgKey:'welfare',dept:'양성아동복지과'})).code,200);
  assert.match(h.saved[0].id,/^7645-[0-9a-f]{8}$/);assert.equal(h.saved[0].v.pid,h.saved[0].id);assert.equal(h.saved[0].v.nameKey,'강지승');
  const app={};vm.createContext(app);vm.runInContext(html.slice(html.indexOf('function personId('),html.indexOf('\n',html.indexOf('function personId('))),app);
  assert.equal(app.personId({emp:'7645',name:'강지승',orgKey:'welfare',dept:'양성아동복지과'}),h.saved[0].id);
  for(const b of [{emp:'7645',name:'.',dept:'x'},{emp:'76',name:'강지승',dept:'x'},{emp:'7645',name:'강지승'}])assert.equal((await h.call({action:'save',...b})).code,400);
  assert.equal(h.saved.length,1);
});
test('한 곳에서 마구 두드리면 막고, 다른 곳과 미리 깨우기는 막지 않는다',async()=>{
  const h=boot([P('이정민','2000')]);let blocked=0;for(let i=0;i<310;i++)if((await h.call({action:'search',q:'이정민'})).code===429)blocked++;
  assert.equal(blocked,10);assert.equal((await h.call({action:'search',q:'이정민'},'POST','2.2.2.2')).code,200);assert.equal((await h.call({action:'ready'})).code,200);
  assert.equal((await h.call({},'GET')).code,405);assert.equal((await h.call({action:'dump'},'POST','3.3.3.3')).code,400);
});
test('앱은 명단을 직접 읽거나 쓰지 않고, 규칙은 명단과 목록 훑기를 막는다',()=>{
  assert.doesNotMatch(html,/collection\("staff"\)/);
  assert.match(rules,/match \/staff\/\{id\}\s+\{ allow read, write: if false; \}/);
  for(const c of ['companions','shares']){assert.match(rules,new RegExp(`match /${c}/\\{id\\}\\s+\\{ allow get, write: if true; \\}`));assert.doesNotMatch(html,new RegExp(`collection\\("${c}"\\)\\.(where|get|limit|orderBy|onSnapshot)`))}
});
