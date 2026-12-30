// 최근 3주 취소 현황(읽기 전용, 이름 없이 숫자만 출력)
const path = require("node:path");
const admin = require(path.join(__dirname, "../functions/node_modules/firebase-admin"));
admin.initializeApp({ projectId: "seogu-bapsang" });
const db = admin.firestore(), ms = v => v && typeof v.toMillis === "function" ? v.toMillis() : Number(v) || NaN;
(async () => {
  const from = new Date(Date.now() - 21 * 864e5 + 9 * 3600e3).toISOString().slice(0, 10);
  const days = {};
  for (const d of (await db.collection("reservations").where("date", ">=", from).get()).docs) { const r = d.data(); (days[r.date] ||= []).push(r); }
  for (const [date, rs] of Object.entries(days).sort()) {
    const c = rs.filter(r => r.status === "cancelled"), open = Date.parse(date + "T10:00:00+09:00"), b = { "10:10전": 0, "11시전": 0, "11:30전": 0, "12시전": 0, "이후": 0 }, slot = {};
    let after = 0, group = 0;
    for (const r of c) {
      const m = (ms(r.updatedAt) - open) / 6e4; b[m < 10 ? "10:10전" : m < 60 ? "11시전" : m < 90 ? "11:30전" : m < 120 ? "12시전" : "이후"]++;
      if (ms(r.updatedAt) >= Date.parse(`${date}T${r.time}:00+09:00`)) after++;
      if (Number(r.partySize) > 1) group++;
      slot[r.time] = (slot[r.time] || 0) + 1;
    }
    console.log("CANCEL", date, `${c.length}/${rs.length}`, JSON.stringify(b), "입장시각 지나서", after, "단체", group, JSON.stringify(slot));
  }
  process.exit(0);
})().catch(e => { console.error(String(e.message || e).slice(0, 200)); process.exit(1); });
