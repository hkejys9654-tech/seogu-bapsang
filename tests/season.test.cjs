const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const src=html.slice(html.indexOf('const SEASONS=['),html.indexOf('try{wearSkin('))+html.slice(html.indexOf('function seasonOf('),html.indexOf('function operationNotice(){'))+';this.SEASONS=SEASONS;';
const make=(date,minutes=700)=>{const cls=new Set(),attr={},meta={content:''};const c={OPEN_ALL_DAY_FOR_TEST:false,todayDate:()=>date,koreaClock:()=>({date,minutes}),pretty:d=>d+' (수)',esc:x=>String(x).replace(/</g,'&lt;'),st:{user:{name:'이정민'}},document:{documentElement:{classList:{toggle:(k,on)=>on?cls.add(k):cls.delete(k)},setAttribute:(k,v)=>{attr[k]=v},removeAttribute:k=>{delete attr[k]}},querySelector:()=>meta},Date};vm.createContext(c);vm.runInContext(src,c);return {c,cls,attr,meta}};
test('기념일 스킨은 정해진 날에만 켜지고 끝나면 원래 화면으로 돌아간다',()=>{
  for(const [d,id] of [['2026-12-22',null],['2026-12-23','xmas'],['2026-12-26','xmas'],['2026-12-27',null],['2026-12-28',null],['2026-12-29','newyear'],['2027-01-08','newyear'],['2027-01-09',null]]){
    const {c,cls,attr,meta}=make(d);assert.equal(c.seasonOf()&&c.seasonOf().id,id,d);c.applySeason();assert.equal(cls.has('skin'),!!id,d);assert.equal(attr['data-skin']||null,id,d);assert.equal(meta.content,id?'#fffbf6':'#5b9af0',d)}
});
test('스킨 일정은 겹치지 않고, 그림과 색 정의가 모두 있다',()=>{
  const list=[...make('2026-01-01').c.SEASONS].sort((a,b)=>a.from<b.from?-1:1);
  list.forEach((k,i)=>{assert.ok(k.from<=k.to,k.id);if(i)assert.ok(list[i-1].to<k.from,k.id);assert.ok(html.includes(`html[data-skin=${k.id}]{--hero:url(./assets/skins/${k.id}/hero.webp)`),k.id);assert.ok(fs.statSync(path.join(root,`assets/skins/${k.id}/hero.webp`)).size<120e3,k.id)});
  const names=id=>[...html.match(new RegExp(`html\\[data-skin=${id}\\]\\{([^}]*)\\}`))[1].matchAll(/--[a-z0-9]+(?=:)/g)].map(m=>m[0]).sort();
  for(const k of list)assert.deepEqual(names(k.id),names('xmas'),k.id);
});
test('눈은 크리스마스에만 내리고 9:58~10:02에는 멈춘다. 예약시간 안내는 늘 보인다',()=>{
  const x=make('2026-12-24',600).c,h=x.seasonHead(x.seasonOf(),'2026-12-24',{name:'<b>국'});assert.match(h,/10:00~11:00/);assert.match(h,/&lt;b/);assert.doesNotMatch(h,/xsn/);
  const y=make('2026-12-24',602).c;assert.match(y.seasonHead(y.seasonOf(),'2026-12-24',null),/xsn/);
  const n=make('2026-12-30',700).c;assert.doesNotMatch(n.seasonHead(n.seasonOf(),'2026-12-30',null),/xsn/);
});
