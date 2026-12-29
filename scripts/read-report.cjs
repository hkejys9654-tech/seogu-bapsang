// 실명 보고서 열기(운영자용): node scripts/read-report.cjs 2026-12-29 /경로/여는열쇠.pem [--all]
const fs = require("node:fs"), { execFileSync } = require("node:child_process"), { unseal } = require("../functions/seal.js");
const [date, key] = process.argv.slice(2), all = process.argv.includes("--all") ? "_all" : "";
const doc = JSON.parse(execFileSync("curl", ["-s", `https://firestore.googleapis.com/v1/projects/seogu-bapsang/databases/(default)/documents/dailyReports/health_${date}${all}`], { encoding: "utf8" }));
if (!doc.fields) { console.log("보고서 없음:", doc.error && doc.error.status); process.exit(1); }
const f = doc.fields, r = f.reads && f.reads.mapValue.fields, n = k => r && r[k] ? `${r[k].mapValue.fields.total.integerValue}회 ${r[k].mapValue.fields.krw.integerValue ?? r[k].mapValue.fields.krw.doubleValue}원` : "-";
try { if (!f.sealed) throw new Error("실명판 없음"); console.log(unseal(f.sealed.stringValue, fs.readFileSync(key, "utf8"))); }
catch (e) { console.log(`[실명판을 못 엶: ${e.message}]\n` + f.text.stringValue); }
console.log(`읽기 previous ${n("previous")} · current ${n("current")} · 저장 ${doc.updateTime}`);
