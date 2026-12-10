const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const server=fs.readFileSync(path.join(__dirname,'../functions/index.js'),'utf8');
const appId=new Function(html.match(/function personId\(p\)\{.*\}/)[0]+';return personId')();
const serverId=new Function('const personId='+server.match(/const personId=(p=>\{.*\});/)[1]+';return personId')();
const base={emp:'7280',orgKey:'planning',dept:'기획실',name:'이정민'};
test('국·부서·이름·번호 중 하나라도 다르면 다른 사람',()=>{
  const me=appId(base);
  for(const change of [{name:'이정미'},{dept:'홍보실'},{orgKey:'welfare'},{emp:'7281'}])assert.notEqual(appId({...base,...change}),me,JSON.stringify(change));
});
test('네 가지가 같으면 띄어쓰기와 상관없이 같은 사람',()=>{
  assert.equal(appId({...base,name:' 이 정민 '}),appId(base));
  assert.match(appId(base),/^7280-[0-9a-f]{8}$/);
});
test('앱과 알림 서버가 같은 열쇠를 만든다',()=>{
  for(const p of [base,{...base,name:'이정미'},{emp:'7725',orgKey:'welfare',dept:'양성아동복지과',name:'박성호'}])assert.equal(serverId(p),appId(p));
});
test('저장된 pid가 있으면 그대로 쓰고, 번호가 없으면 빈 값',()=>{
  assert.equal(appId({pid:'1234-0000abcd',emp:'9999'}),'1234-0000abcd');
  assert.equal(appId({name:'x'}),'');
});
test('이름은 본인 실명(한글 2~5자)만 받는다',()=>{
  const nameError=new Function(html.match(/function cleanName\(v\)\{.*\}/)[0]+';'+html.match(/function nameError\(name\)\{.*\}/)[0]+';return nameError')();
  for(const ok of ['이정민','남궁민수',' 이 정민 '])assert.equal(nameError(ok),'',ok);
  for(const bad of ['.',',','ㅡ','ㅇㅇ','김**','모두이 주무관','김','abc'])assert.notEqual(nameError(bad),'',bad);
  assert.match(fs.readFileSync(path.join(__dirname,'../firestore.rules'),'utf8'),/name\.matches\('\^\[가-힣\]\{2,5\}\$'\)/);
});
