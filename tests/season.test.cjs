const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const src=html.slice(html.indexOf('const XMAS_FROM='),html.indexOf('function operationNotice(){'));
const make=(date,minutes)=>{const cls=new Set(),meta={content:''};const c={OPEN_ALL_DAY_FOR_TEST:false,todayDate:()=>date,koreaClock:()=>({date,minutes}),pretty:d=>d,esc:x=>String(x).replace(/</g,'&lt;'),st:{user:{name:'이정민'}},document:{documentElement:{classList:{toggle:(k,on)=>on?cls.add(k):cls.delete(k)}},querySelector:()=>meta},Date};vm.createContext(c);vm.runInContext(src,c);return {c,cls,meta}};
test('크리스마스 스킨은 12/23~12/26에만 켜지고 27일에 저절로 꺼진다',()=>{
  for(const [d,on] of [['2026-12-22',false],['2026-12-23',true],['2026-12-26',true],['2026-12-27',false],['2027-12-24',false]]){const {c,cls}=make(d,700);assert.equal(c.xmasOn(),on,d);c.applySeason();assert.equal(cls.has('xmas'),on,d)}
  assert.match(html,/d>="2026-12-23"&&d<="2026-12-26"/);
});
test('예약이 몰리는 9:58~10:02에는 눈이 멈추고 예약시간 안내는 그대로 보인다',()=>{
  for(const m of [598,600,601])assert.equal(make('2026-12-24',m).c.snowfall(),'');
  for(const m of [597,602])assert.match(make('2026-12-24',m).c.snowfall(),/xsn/);
  const h=make('2026-12-24',600).c.xmasHead('2026-12-24',{name:'<b>국'});assert.match(h,/10:00~11:00/);assert.match(h,/이정민님/);assert.match(h,/&lt;b/);
});
test('스킨 그림 파일이 있고 가볍다',()=>{for(const f of ['hero','hat'])assert.ok(fs.statSync(path.join(__dirname,`../assets/xmas/${f}.webp`)).size<120e3)});
