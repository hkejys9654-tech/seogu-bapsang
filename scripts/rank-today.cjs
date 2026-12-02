// 오늘 예약 속도 순위 (읽기 전용). 이름은 성만 남기고 가림: "행정재정국 이**"
// Cloud Shell: cd ~/sb && git pull -q && node scripts/rank-today.cjs [YYYY-MM-DD] [인원수]
const path = require("node:path");
const admin = require(path.join(__dirname, "../functions/node_modules/firebase-admin"));
admin.initializeApp({ projectId: "seogu-bapsang" });
const db = admin.firestore();
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const DAY = process.argv[2] || today, TOP = Number(process.argv[3] || 100);
const mask = n => { n = String(n || "").trim(); return n ? n[0] + "*".repeat(Math.max(1, n.length - 1)) : "?"; };
(async () => {
  const snap = await db.collection("reservations").where("date", "==", DAY).get();
  const open = Date.parse(`${DAY}T10:00:00+09:00`);
  const rows = snap.docs.map(d => d.data()).filter(r => r.createdAt && r.createdAt.toMillis)
    .map(r => ({ ...r, sec: (r.createdAt.toMillis() - open) / 1000 })).filter(r => r.sec >= 0).sort((a, b) => a.sec - b.sec);
  console.log(`\n🍚 서구밥상 ${DAY} 예약 속도 순위 (10:00:00 기준, 총 ${rows.length}건)\n`);
  rows.slice(0, TOP).forEach((r, i) => {
    const org = r.orgName || "기타", party = (r.partySize || 1) > 1 ? ` (${r.partySize}명)` : "";
    console.log(`${String(i + 1).padStart(3)}위  ${r.sec.toFixed(3)}초  ${org} ${mask(r.name)}${party}`);
  });
  process.exit(0);
})().catch(e => { console.error("실패:", e.message); process.exit(1); });
