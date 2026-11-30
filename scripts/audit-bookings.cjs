// 서구밥상 예약 매크로 점검 (읽기 전용 — 데이터를 바꾸지 않음)
// Cloud Shell에서: cd ~/sb && git pull -q && node scripts/audit-bookings.cjs [시작일 YYYY-MM-DD]
const path = require("node:path");
const admin = require(path.join(__dirname, "../functions/node_modules/firebase-admin"));
admin.initializeApp({ projectId: "seogu-bapsang" });
const db = admin.firestore();

const FROM = process.argv[2] || "2026-11-20"; // 기기 정보 기록을 시작한 날
const BOT_UA = /headless|python|curl|wget|node|axios|okhttp|selenium|puppeteer|playwright|phantom|bot|spider|postman|insomnia|java\//i;

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(11, 23); // HH:MM:SS.mmm
const openMs = date => Date.parse(`${date}T10:00:00+09:00`);
const shortUA = ua => {
  if (!ua) return "(없음)";
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : "기타";
  const app = /KAKAOTALK/i.test(ua) ? "카톡" : /SamsungBrowser/.test(ua) ? "삼성인터넷" : /NAVER/.test(ua) ? "네이버" : /CriOS|Chrome/.test(ua) ? "크롬" : /Safari/.test(ua) ? "사파리" : "?";
  return `${os}/${app}`;
};

(async () => {
  const snap = await db.collection("reservations").where("date", ">=", FROM).get();
  const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .filter(r => r.createdAt && typeof r.createdAt.toMillis === "function")
    .map(r => ({ ...r, ms: r.createdAt.toMillis(), sec: (r.createdAt.toMillis() - openMs(r.date)) / 1000 }));
  const days = [...new Set(rows.map(r => r.date))].sort();
  const who = r => `${r.name}(${r.dept}·${r.emp})`;
  console.log(`\n■ 서구밥상 매크로 점검  ${FROM} ~ ${days.at(-1) || "-"}  · 예약 ${rows.length}건 · ${days.length}일`);

  // 1) 날짜별 가장 빠른 5명
  console.log("\n① 날짜별 가장 빠른 5명 (10:00:00 기준 몇 초 뒤)");
  for (const d of days) {
    const top = rows.filter(r => r.date === d && r.sec >= 0).sort((a, b) => a.ms - b.ms).slice(0, 5);
    console.log(`  ${d}  ` + top.map(r => `${r.name} ${r.sec.toFixed(2)}초`).join(" · "));
  }

  // 2) 매번 3초 안에 들어온 사람
  console.log("\n② 3초 안에 예약한 날이 2번 이상인 사람");
  const fast = new Map();
  for (const r of rows) if (r.sec >= 0 && r.sec < 3) { const k = r.emp; if (!fast.has(k)) fast.set(k, []); fast.get(k).push(r); }
  const repeat = [...fast.values()].filter(v => v.length >= 2).sort((a, b) => b.length - a.length);
  if (!repeat.length) console.log("  없음");
  for (const v of repeat) {
    const secs = v.map(r => r.sec).sort((a, b) => a - b);
    const total = rows.filter(r => r.emp === v[0].emp).length;
    console.log(`  ${who(v[0])}  ${v.length}/${total}일  가장 빠름 ${secs[0].toFixed(2)}초 · 기기 ${[...new Set(v.map(r => shortUA(r.client && r.client.ua)))].join(",")}`);
  }

  // 3) 앱이 아닌 경로(기기 정보 없음)
  console.log("\n③ 기기 정보가 비어 있는 예약 (앱 밖에서 넣었을 가능성)");
  const noClient = rows.filter(r => !r.client);
  if (!noClient.length) console.log("  없음");
  for (const r of noClient.slice(0, 15)) console.log(`  ${r.date} ${kst(r.ms)}  ${who(r)}`);
  if (noClient.length > 15) console.log(`  … 외 ${noClient.length - 15}건`);

  // 4) 자동화 프로그램 흔적
  console.log("\n④ 자동화 프로그램 흔적 (브라우저 정보)");
  const bots = rows.filter(r => r.client && (!r.client.ua || BOT_UA.test(r.client.ua)));
  if (!bots.length) console.log("  없음");
  for (const r of bots.slice(0, 15)) console.log(`  ${r.date} ${kst(r.ms)}  ${who(r)}  ${String(r.client.ua || "(빈 값)").slice(0, 80)}`);

  // 5) 예약 가능 시간 밖
  console.log("\n⑤ 10:00~11:00 밖에 들어온 예약");
  const out = rows.filter(r => r.sec < 0 || r.sec >= 3600);
  if (!out.length) console.log("  없음");
  for (const r of out.slice(0, 15)) console.log(`  ${r.date} ${kst(r.ms)}  ${who(r)}`);

  // 6) 한 사람이 기기를 3종 이상 사용
  console.log("\n⑥ 한 사람이 서로 다른 기기 3종 이상으로 예약");
  const devs = new Map();
  for (const r of rows) if (r.client && r.client.ua) { if (!devs.has(r.emp)) devs.set(r.emp, { r, set: new Set() }); devs.get(r.emp).set.add(shortUA(r.client.ua)); }
  const multi = [...devs.values()].filter(v => v.set.size >= 3);
  if (!multi.length) console.log("  없음");
  for (const v of multi) console.log(`  ${who(v.r)}  ${[...v.set].join(", ")}`);

  // 7) 휴대폰 시계가 크게 틀린 기기
  console.log("\n⑦ 휴대폰 시계가 5초 이상 틀린 예약 (참고)");
  const skew = rows.filter(r => r.client && Math.abs(Number(r.client.clockOffsetMs || 0)) >= 5000);
  console.log(skew.length ? "  " + skew.slice(0, 10).map(r => `${r.name} ${(r.client.clockOffsetMs / 1000).toFixed(0)}초`).join(" · ") : "  없음");
  if (process.argv.includes("--detail")) {
    console.log("\n【상세】 ② 사람별 날짜마다 몇 초");
    for (const v of repeat) {
      const mine = rows.filter(r => r.emp === v[0].emp).sort((a, b) => a.ms - b.ms);
      console.log(`  ${v[0].name}: ` + mine.map(r => `${r.date.slice(5)} ${r.sec.toFixed(2)}`).join(" / "));
    }
    const normal = rows.find(r => r.client);
    const base = new Set(Object.keys(normal || {}));
    console.log("\n【상세】 ③ 기기 정보 없는 예약 — 정상 예약과 다른 항목");
    for (const r of noClient) {
      const keys = new Set(Object.keys(r));
      const missing = [...base].filter(k => !keys.has(k) && !["client", "ms", "sec"].includes(k));
      const extra = [...keys].filter(k => !base.has(k) && !["ms", "sec"].includes(k));
      console.log(`  ${r.date.slice(5)} ${r.sec.toFixed(2)}초 ${r.name}  없음:[${missing.join(",")}] 추가:[${extra.join(",")}] 인원${r.partySize || 1}`);
    }
    const share = d => { const t = rows.filter(r => r.date === d); return `${d.slice(5)} 1초안 ${t.filter(r => r.sec >= 0 && r.sec < 1).length} · 3초안 ${t.filter(r => r.sec >= 0 && r.sec < 3).length} · 10초안 ${t.filter(r => r.sec >= 0 && r.sec < 10).length} / ${t.length}`; };
    console.log("\n【상세】 날짜별 몰림 정도");
    for (const d of days) console.log("  " + share(d));
  }
  console.log("\n(끝 — 읽기만 했고 데이터는 바꾸지 않았음)\n");
  process.exit(0);
})().catch(e => { console.error("점검 실패:", e.message); process.exit(1); });
