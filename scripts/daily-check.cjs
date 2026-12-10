// 서구밥상 매일 점검 (읽기 전용 — 예약 데이터는 바꾸지 않음)
// GitHub Actions(daily-check.yml)가 평일 13:30에 실행하고, 결과는 dailyReports/check_<날짜>_<열쇠> 문서 하나에만 씁니다.
// 공개 저장소라 실행 기록(로그)에는 이름을 남기지 않고 건수만 찍습니다.
const path = require("node:path");
const crypto = require("node:crypto");
const admin = require(path.join(__dirname, "../functions/node_modules/firebase-admin"));
admin.initializeApp({ projectId: "seogu-bapsang" });
const db = admin.firestore();

const KEY = process.env.REPORT_KEY || "";
const kstNow = () => new Date(Date.now() + 9 * 3600e3);
const D = (process.argv[2] && /^\d{4}-\d{2}-\d{2}$/.test(process.argv[2])) ? process.argv[2] : kstNow().toISOString().slice(0, 10);
const WIDE = process.argv.includes("--all") || process.env.CHECK_ALL === "1"; // 최근 14일 전체를 부정 예약 기준으로 훑기
const DAYS_BACK = 14;
const BOT_UA = /headless|python|curl|wget|node|axios|okhttp|selenium|puppeteer|playwright|phantom|bot|spider|postman|insomnia|java\/|macro|autohotkey/i;
const openMs = date => Date.parse(`${date}T10:00:00+09:00`);
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(11, 23);
const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const personId = p => { if (!p) return ""; if (typeof p.pid === "string" && /^[0-9]{4}-[0-9a-f]{8}$/.test(p.pid)) return p.pid; const emp = String(p.emp || ""); if (!/^[0-9]{4}$/.test(emp)) return ""; const s = [p.orgKey, p.dept, p.name].map(v => String(v || "").normalize("NFC").replace(/\s+/g, "")).join("|"); let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 } return emp + "-" + h.toString(16).padStart(8, "0") };
const who = r => `${r.name}(${r.dept || "-"})`;
const party = r => Math.max(1, Number(r.partySize) || 1);
const active = r => r.status !== "cancelled" && r.status !== "noshow" && r.qrEligible !== false && !/late/i.test(String(r.status || ""));
const shortUA = ua => {
  if (!ua) return "(없음)";
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : "기타";
  const app = /KAKAOTALK/i.test(ua) ? "카톡" : /SamsungBrowser/.test(ua) ? "삼성인터넷" : /NAVER/.test(ua) ? "네이버" : /Edg\//.test(ua) ? "엣지" : /CriOS|Chrome/.test(ua) ? "크롬" : /Safari/.test(ua) ? "사파리" : "?";
  return `${os}/${app}`;
};

(async () => {
  const [todaySnap, recentSnap, cfgSnap, attemptsSnap] = await Promise.all([
    db.collection("reservations").where("date", "==", D).get(),
    db.collection("reservations").where("date", ">=", addDays(D, -DAYS_BACK)).where("date", "<", D).get(),
    db.collection("config").doc("slotSchedule").get(),
    db.collection("adminAttempts").get(),
  ]);
  const withMs = r => r.createdAt && typeof r.createdAt.toMillis === "function" ? { ...r, ms: r.createdAt.toMillis(), sec: (r.createdAt.toMillis() - openMs(r.date)) / 1000 } : { ...r, ms: NaN, sec: NaN };
  const today = todaySnap.docs.map(d => withMs({ id: d.id, ...d.data() }));
  const recent = recentSnap.docs.map(d => withMs({ id: d.id, ...d.data() }));
  const all = [...recent, ...today];

  const versions = (cfgSnap.exists && cfgSnap.data().versions || []).filter(v => v.from <= D).sort((a, b) => a.from < b.from ? -1 : 1);
  const slots = (versions.at(-1) || { slots: [] }).slots.map(s => ({ time: s.time, cap: Number(s.cap) || 0 }));
  const slotDocs = await Promise.all(slots.map(s => db.collection("slotCounts").doc(`${D}_${s.time.replace(":", "")}`).get()));

  const A = [], B = [];
  const section = (arr, title, lines) => { if (lines.length) arr.push(`○ ${title}`, ...lines.map(l => `  - ${l}`)); };

  // ── A. 부정 예약 의심 ──
  const SC = WIDE ? all : today, tag = r => WIDE ? r.date.slice(5) + " " : "";
  section(A, "예약 시간(10:00~11:00) 밖에 들어온 예약", SC.filter(r => Number.isFinite(r.sec) && (r.sec < 0 || r.sec >= 3600)).map(r => `${tag(r)}${kst(r.ms)} ${who(r)}`));
  section(A, "앱이 아닌 경로로 들어온 예약(기기 정보 없음)", SC.filter(r => !r.client).map(r => `${tag(r)}${Number.isFinite(r.ms) ? kst(r.ms) : "시간없음"} ${who(r)}`));
  section(A, "자동화 프로그램 흔적(브라우저 정보)", SC.filter(r => r.client && (!r.client.ua || BOT_UA.test(r.client.ua))).map(r => `${tag(r)}${kst(r.ms)} ${who(r)} ${String(r.client.ua || "(빈 값)").slice(0, 60)}`));
  section(A, "이름이 사람 이름이 아닌 예약(기호·한 글자 등)", SC.filter(r => !/^[가-힣]{2,5}$/.test(String(r.name || "").replace(/\s+/g, ""))).map(r => `${tag(r)}${kst(r.ms)} "${r.name}"(${r.dept || "-"}) ${r.time} ${party(r)}명 · 시계 ${r.client ? Math.round((r.client.clockOffsetMs || 0) / 1000) + "초" : "-"}`));
  section(A, "휴대폰 시계를 1분 이상 틀리게 맞춘 예약", SC.filter(r => r.client && Math.abs(Number(r.client.clockOffsetMs || 0)) >= 60000).map(r => `${tag(r)}${who(r)} ${(r.client.clockOffsetMs / 1000).toFixed(0)}초`));
  section(A, "사람 손으로는 어려운 속도(0.3초 안)", SC.filter(r => r.sec >= 0 && r.sec < 0.3).map(r => `${tag(r)}${who(r)} ${r.sec.toFixed(3)}초`));
  const byPerson = new Map();
  for (const r of all) { const k = personId(r); if (!k) continue; if (!byPerson.has(k)) byPerson.set(k, []); byPerson.get(k).push(r); }
  const mine = [...byPerson.values()].filter(v => WIDE || v.some(r => r.date === D));
  section(A, `최근 ${DAYS_BACK}일 중 1초 안 예약이 3번 이상`, mine.map(v => ({ v, n: v.filter(r => r.sec >= 0 && r.sec < 1).length })).filter(x => x.n >= 3).sort((a, b) => b.n - a.n).map(({ v, n }) => `${who(v[0])} ${n}/${v.length}회 · ${v.filter(r => r.sec >= 0).map(r => r.sec.toFixed(2)).sort((a, b) => a - b).slice(0, 4).join("·")}초`));
  section(A, `최근 ${DAYS_BACK}일 기기 3종 이상 사용`, mine.map(v => ({ v, set: new Set(v.filter(r => r.client && r.client.ua).map(r => shortUA(r.client.ua))) })).filter(x => x.set.size >= 3).map(({ v, set }) => `${who(v[0])} ${[...set].join(", ")}`));
  const ua = new Map();
  for (const r of today) if (r.client && r.client.ua && r.sec >= 0 && r.sec < 5) { const k = r.client.ua + "|" + r.client.clockOffsetMs; if (!ua.has(k)) ua.set(k, []); ua.get(k).push(r); }
  section(A, "같은 기기로 보이는 곳에서 5초 안에 여러 명 예약", [...ua.values()].filter(v => new Set(v.map(personId)).size >= 2).map(v => v.map(r => `${who(r)} ${r.sec.toFixed(2)}초`).join(" / ")));
  const dayAgo = Date.now() - 864e5;
  const att = attemptsSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => Number(d.windowStart || 0) > dayAgo || Number(d.lockUntil || 0) > dayAgo);
  const attLines = att.filter(d => d.id !== "all" && (Number(d.fails) > 0 || Number(d.lockUntil) > 0)).map(d => `접속지 1곳: 틀린 횟수 ${Number(d.fails) || 0}${Number(d.lockUntil) > dayAgo ? " · 잠금 걸림" : ""}`);
  section(A, "관리자 번호를 틀린 시도(최근 24시간)", attLines);

  // ── B. 앱 오류 ──
  const times = new Set(slots.map(s => s.time));
  section(B, "시간표에 없는 시간으로 잡힌 예약", today.filter(r => active(r) && !times.has(r.time)).map(r => `${who(r)} ${r.time}`));
  slots.forEach((s, i) => {
    const doc = slotDocs[i].exists ? slotDocs[i].data() : { count: 0 };
    const sum = today.filter(r => active(r) && r.time === s.time).reduce((n, r) => n + party(r), 0);
    const cnt = Number(doc.count) || 0;
    if (cnt !== sum) B.push(`○ ${s.time} 인원 장부 불일치: 장부 ${cnt}명 / 실제 예약 ${sum}명`);
    if (sum > s.cap) B.push(`○ ${s.time} 정원 초과: ${sum}명 / 정원 ${s.cap}명`);
  });
  const owners = new Map();
  for (const r of today.filter(active)) { const k = personId(r); if (!owners.has(k)) owners.set(k, []); owners.get(k).push(r); }
  section(B, "한 사람이 예약을 2개 이상 가짐", [...owners.values()].filter(v => v.length > 1).map(v => `${who(v[0])} ${v.map(r => r.time).join(", ")}`));
  const asMember = [];
  for (const r of today.filter(active)) for (const m of r.members || []) { const k = m.pid || ""; if (k && owners.has(k)) asMember.push(`${who(m)}: 본인 예약도 있고 ${who(r)} 일행에도 들어 있음`); }
  section(B, "본인 예약과 다른 사람 일행에 동시에 들어감", asMember);
  section(B, "예전 버전 앱으로 들어온 예약(새 버전으로 안 바뀐 폰)", today.filter(r => !r.pid).map(r => `${who(r)} ${r.time}`));
  const stuck = today.filter(r => r.status === "reserved" && r.callStatus === "called" && Number(r.calledAt) && Date.now() - Number(r.calledAt) > 30 * 60e3);
  section(B, "호출된 뒤 30분 넘게 입장·노쇼 처리 안 된 예약", stuck.map(r => `${who(r)} ${r.time}`));
  const afterLunch = D < kstNow().toISOString().slice(0, 10) || kstNow().toISOString().slice(11, 16) >= "13:00";
  const neverCalled = today.filter(r => r.status === "reserved" && r.callStatus !== "called");
  if (afterLunch && today.length && !today.some(r => r.callStatus === "called" || r.status === "checkedin")) B.push(`○ 오늘 호출·입장 처리가 한 번도 없었음 (대기 ${neverCalled.length}건이 그대로 남음 — 관리자 화면 사용 여부 확인 필요)`);
  else if (afterLunch) section(B, "점심이 끝났는데 한 번도 호출되지 않은 예약", neverCalled.map(r => `${who(r)} ${r.time}`));

  const st = s => today.filter(r => r.status === s).length;
  const head = [
    `🩺 서구밥상 ${D} 점검${WIDE ? ` (부정 예약은 최근 ${DAYS_BACK}일 전체)` : ""}`,
    `예약 ${today.length}건(${today.filter(active).reduce((n, r) => n + party(r), 0)}명) · 입장 ${st("checkedin")} · 노쇼 ${st("noshow")} · 취소 ${st("cancelled")}`,
  ];
  const body = [
    "【부정 예약 의심】", ...(A.length ? A : ["  없음"]),
    "【앱 오류】", ...(B.length ? B : ["  없음"]),
  ];
  const text = [...head, "", ...body].join("\n");
  const issues = A.filter(l => l.startsWith("○")).length + B.filter(l => l.startsWith("○")).length;
  if (KEY) {
    const id = `check_${D}${WIDE ? "_all" : ""}_` + crypto.createHmac("sha256", KEY).update("check_" + D + (WIDE ? "_all" : "")).digest("hex").slice(0, 32);
    await db.collection("dailyReports").doc(id).set({ date: D, text, issues, createdAt: admin.firestore.FieldValue.serverTimestamp() });
  }
  console.log(`점검 ${D}: 예약 ${today.length}건, 확인할 항목 ${issues}개${KEY ? " (보고서 저장)" : " (열쇠 없음: 저장 안 함)"}`);
  if (!KEY && process.env.SHOW_TEXT === "1") console.log(text);
  process.exit(0);
})().catch(e => { console.error("점검 실패:", e.code || "", String(e.message || e).slice(0, 200)); process.exit(1); });
