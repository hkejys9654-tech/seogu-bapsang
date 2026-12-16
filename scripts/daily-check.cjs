// 서구밥상 점검을 지금 바로 한 번 돌리는 도구 (평소엔 파이어베이스가 평일 13:30에 자동 실행).
// GitHub Actions(daily-check.yml, push 때만)에서 실행되고, 결과는 이름을 가려 dailyReports/health_<날짜>[_all] 에 저장합니다.
const path = require("node:path");
const admin = require(path.join(__dirname, "../functions/node_modules/firebase-admin"));
const { runCheck } = require("../functions/health-check.js");
admin.initializeApp({ projectId: "seogu-bapsang" });
const db = admin.firestore();
const D = (process.argv[2] && /^\d{4}-\d{2}-\d{2}$/.test(process.argv[2])) ? process.argv[2] : new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const wide = process.argv.includes("--all") || process.env.CHECK_ALL === "1";
(async () => {
  const { text, issues } = await runCheck(db, { date: D, wide, mask: true });
  await db.collection("dailyReports").doc(`health_${D}${wide ? "_all" : ""}`).set({ date: D, text, issues, by: "github", createdAt: admin.firestore.FieldValue.serverTimestamp() });
  console.log(`점검 ${D}: 확인할 항목 ${issues}개 (저장함)`);
  process.exit(0);
})().catch(e => { console.error("점검 실패:", e.code || "", String(e.message || e).slice(0, 200)); process.exit(1); });
