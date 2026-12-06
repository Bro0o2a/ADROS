// 🧪 Screen test. Run: cd tests && npm run smoke
//
// Opens the app in a phone-sized browser as a FILE (this-device-only mode), so it never signs in
// and never touches the family's real data in Firebase. Firebase is blocked on purpose.
// Then: loads the example week, opens every screen as a parent and as a kid, shows a checked
// worksheet, and does a pretend AI check (the AI server is faked, so it costs nothing).
// Any JavaScript error = the test fails.
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");   // (installed by package.json, or the one already on this computer)

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCREENS = ["home", "add", "mine", "extra", "diary", "points", "settings", "family", "school", "report", "kidswork", "me"];
const errors = [];
let step = "start";

// A worksheet and its check, the way the AI server sends them
const FAKE_CHECK = { score: 4, max_score: 5, overall_note: "Good work!", strong_points: ["Adding"], weak_points: ["Carrying"],
  coach_tip: "Practise carrying.", questions: [
    { number: 1, correct: true, points: 3, note: "Right", your_answer: "12", askTo: ["dad"], fixedBy: "dad" },
    { number: 2, correct: false, points: 1, note: "Almost", your_answer: "8", ask: true }] };
const FAKE_WS = { kid: "ex-kid1", subject: "Math", date: "2026-11-01", by: "dad", at: "test", title: "Adding practice", intro: "Add the numbers.",
  topics: ["Adding"], count: 2, answers: ["ans1"], check: FAKE_CHECK, questions: [
    { number: 1, kind: "short_answer", prompt: "7 + 5 = ?", answer: "12", points: 3, topic: "Adding", skill: "carrying", difficulty: 3 },
    { number: 2, kind: "multiple_choice", prompt: "4 + 5 = ?", options: ["8", "9", "10"], answer: "9", points: 2 }] };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on("pageerror", e => { if (!e.message.includes("TEST-BOOM")) errors.push(`[${step}] ${e.message}`); });
// (a website that can't be reached is the internet, not the app: not counted)
page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|TEST-BOOM/.test(m.text())) errors.push(`[${step}] console: ${m.text().slice(0, 300)}`); });
page.on("dialog", d => d.accept());   // (a "Replace everything?" box: yes)
// No real internet services: Firebase blocked; the AI server answers with the fake check
await page.route("**/*", route => {
  const url = route.request().url();
  if (url.startsWith("https://family-plan-ai.")) return route.fulfill({ status: 200, contentType: "application/json",
    headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ result: FAKE_CHECK }) });
  if (url.includes("gstatic.com/firebasejs") || url.includes("googleapis.com/") && !url.includes("fonts.")) return route.abort();
  return route.continue();
});

async function run(name, fn, arg) {
  step = name;
  try { return await page.evaluate(fn, arg); }
  catch (e) { errors.push(`[${name}] ${e.message.split("\n")[0]}`); return null; }
}

try {
  step = "open the app";
  await page.goto(pathToFileURL(join(ROOT, "index.html")).href, { waitUntil: "load" });
  await page.waitForTimeout(1500);

  // The example week (the parent is the first person)
  await run("example week", () => { me = DAD; go("settings"); document.getElementById("exampleBtn").click(); });
  await page.waitForTimeout(500);

  // ✅ The AI's answers are cleaned the same way the app does it (the v161 bug broke exactly this)
  const ok = await run("clean a worksheet + check", ws => {
    const w = cleanWorksheet(ws), c = cleanCheck(ws.check, 5);
    return !!(w && w.check && w.questions.length === 2 && c && c.questions.length === 2 && c.questions[0].askTo.length === 1);
  }, FAKE_WS);
  if (ok === false) errors.push("[clean a worksheet + check] the worksheet or its check came back empty");

  // 🔢 A "put in order" question whose items are only in its text gets lettered items (A, B, C …) for the answer sheet
  const ordered = await run("ordering items", () => {
    const w = cleanWorksheet({ title: "t", questions: [
      { number: 1, kind: "ordering", prompt: "Put these in order: egg; caterpillar; pupa; butterfly", options: [], answer: "egg; caterpillar; pupa; butterfly", points: 2 },
      { number: 2, kind: "ordering", prompt: "Put the steps in order.", options: [], answer: "x", points: 1 }] });
    const [a, b] = w.questions;
    return a.options.length === 4 && a.prompt === "Put these in order:" && b.kind === "short_answer" && b.answer_lines >= 2 ? "ok" : JSON.stringify([a, b]);
  });
  if (ordered !== "ok") errors.push("[ordering items] " + ordered);

  // ✍️ Choices that differ only in punctuation (where the speech marks go): the right letter is found, never a look-alike
  const punct = await run("punctuation choices", () => {
    const opts = ['"Let\'s play football, said Taha."', '"Let\'s play football," said Taha.', 'Let\'s play football, "said Taha."'];
    return optFind(opts, '“Let’s play football,” said Taha.') === 1 && optFind(opts, "Lets play football said Taha") === -1 ? "ok" : "wrong letter";
  });
  if (punct !== "ok") errors.push("[punctuation choices] " + punct);

  // ✅ An answer exactly like the key is always right (the AI once marked "1-B, 2-C, 3-A" wrong with the key "1-B, 2-C, 3-A")
  const sure = await run("answer same as key", () => {
    const w = { subject: "English", questions: [
      { number: 1, kind: "matching", options: [], left: ["a", "b", "c"], right: ["x", "y", "z"], answer: "1-B, 2-C, 3-A", points: 3 },
      { number: 2, kind: "multiple_choice", options: ["3", "4", "5"], answer: "4", points: 1 },
      { number: 3, kind: "multiple_choice", options: ["3", "4", "5"], answer: "4", points: 1 }] };
    const c = { score: 1, max_score: 5, questions: [
      { number: 1, correct: false, points: 0, your_answer: "1-B, 2-C, 3-A" },
      { number: 2, correct: false, points: 0, your_answer: "B" },
      { number: 3, correct: false, points: 0, your_answer: "C" }] };
    wsSureRight(w, c);
    return c.questions[0].correct && c.questions[1].correct && !c.questions[2].correct && c.score === 5 ? "ok" : JSON.stringify(c);
  });
  if (sure !== "ok") errors.push("[answer same as key] " + sure);

  // 🛡️ A new worksheet's guard: a choice question whose answer isn't a choice becomes a written question; good ones stay
  const guard = await run("new worksheet guard", () => {
    const w = wsGuard({ subject: "Maths", questions: [
      { number: 1, kind: "multiple_choice", options: ["3", "4", "5"], answer: "4", answer_lines: 0, points: 1 },
      { number: 2, kind: "multiple_choice", options: ["3", "4", "5"], answer: "7", answer_lines: 0, points: 1 },
      { number: 3, kind: "true_false", options: ["True", "False"], answer: "False", answer_lines: 0, points: 1 },
      { number: 4, kind: "matching", options: ["cat"], answer: "x", answer_lines: 0, points: 1 }] });
    const k = w.questions.map(q => q.kind).join();
    return k === "multiple_choice,short_answer,true_false,short_answer" && w.questions[1].answer_lines === 2 ? "ok" : k;
  });
  if (guard !== "ok") errors.push("[new worksheet guard] " + guard);

  // 🔤 "Put the letters in order to make a word" is a spelling question (the kid writes the word), never A B C D bits of instructions
  const unscr = await run("unscramble letters", () => {
    const w = cleanWorksheet({ questions: [{ number: 1, kind: "ordering", prompt: "Put the letters in the right order to make a word: H T G N E L", options: ["Rearrange the letters", "into one word", "then check it", "with a friend"], answer: "length", points: 1 },
      { number: 2, kind: "ordering", prompt: "Order the steps: Rearrange the letters, into one word, then check it", options: [], answer: "x", points: 1 }] });
    return w.questions.every(q => q.kind === "short_answer" && !q.options.length) ? "ok" : JSON.stringify(w.questions.map(q => [q.kind, q.options]));
  });
  if (unscr !== "ok") errors.push("[unscramble letters] " + unscr);

  // 🔑 Key words: a parent saves them for a kid's subject → new worksheets and the check get them; cleared → gone
  const words = await run("key words", () => {
    const kid = "ex-kid1", sub = (subjectList(schoolOf(kid), true)[0] || {}).name;
    if (!sub) return "no subject";
    const host = document.createElement("div"); host.innerHTML = wsWordsHtml(kid, sub); document.body.appendChild(host);
    const box = host.querySelector("textarea"), btn = host.querySelector("[data-wswords]");
    if (!box || !btn) { host.remove(); return "no key words box"; }
    box.value = "evaporation = water turns into a gas\n\n condensation = gas turns into water "; btn.click();
    const saved = wsWordsOf(kid, sub), inWs = wsKidNote(kid, sub, "practice").includes("evaporation = water turns into a gas; condensation"),
          inCheck = wsWordsCheck(kid, sub).includes("SAME thing");
    box.value = ""; btn.click(); host.remove();
    return saved === "evaporation = water turns into a gas\ncondensation = gas turns into water" && inWs && inCheck && !wsWordsOf(kid, sub) ? "ok" : JSON.stringify({ saved, inWs, inCheck });
  });
  if (words !== "ok") errors.push("[key words] " + words);

  // A checked worksheet in the School binder
  await run("add a checked worksheet", ws => { aiDocs.worksheets.testws = cleanWorksheet(ws); }, FAKE_WS);
  // 🟡 Part marks: a parent gives 2 of Q1's 3 points → kept after cleaning, score goes up by 2
  const part = await run("part marks", () => {
    const before = aiDocs.worksheets.testws.check.score;
    fixQuestion("testws", 1, "part:2");
    const c = aiDocs.worksheets.testws.check, q = cleanCheck(JSON.parse(JSON.stringify(c)), 5).questions[0];
    const ok = q.fixed === "part" && q.points === 2 && !q.correct && c.score === before - 3 + 2;
    fixQuestion("testws", 1, "right");
    return ok && aiDocs.worksheets.testws.check.score === before ? "ok" : JSON.stringify({ before, c });
  });
  if (part !== "ok") errors.push("[part marks] " + part);

  // 📚 v204 a parent fixes an answer of a session worksheet → the session's % and the week's score follow the new mark
  const fixSess = await run("session score after a parent fix", ws => {
    const kid = "ex-kid1", sub = (subjectList(schoolOf(kid), true)[0] || {}).name, key = `${todayYmd()}|testact|${kid}`;
    if (!sub) return "no subject";
    const w = { ...cleanWorksheet(ws), kid, subject: sub, session: key, at: "t1", check: cleanCheck(JSON.parse(JSON.stringify(ws.check)), 5) };
    aiDocs.worksheets.sesstest = w;
    learnAfterCheck(w, w.check, "sesstest"); saveWsMark(kid, "sesstest", w, w.check); sessionFromWs(w, "sesstest", w.check);
    const before = data.points.sessions[key].pct, scoreBefore = scoreOf(kid).overall;
    fixQuestion("sesstest", 2, "right");
    const after = data.points.sessions[key].pct, scoreAfter = scoreOf(kid).overall, c = aiDocs.worksheets.sesstest.check;
    delete aiDocs.worksheets.sesstest; delete data.points.sessions[key];
    const real = studySessions(kid).find(x => x.ended || x.done);
    let grows = true;
    if (real) { const old = data.points.sessions[real.key]; data.points.sessions[real.key] = { pct: 20 }; const lo = scoreOf(kid).base;
      data.points.sessions[real.key] = { pct: 100 }; grows = scoreOf(kid).base > lo; if (old) data.points.sessions[real.key] = old; else delete data.points.sessions[real.key]; }
    return before === 80 && after === 100 && c.score === 5 && scoreAfter >= scoreBefore && grows ? "ok" : JSON.stringify({ before, after, scoreBefore, scoreAfter, score: c.score });
  }, FAKE_WS);
  if (fixSess !== "ok") errors.push("[session score after a parent fix] " + fixSess);

  // ⚡ v232 an extra worksheet adds its mark × 2 (80 % → 1.6); session ones count through the session
  const wsPts = await run("worksheet points", () => {
    const kid = "ex-kid1", s = schoolFor(kid), fid = Object.keys(s.subjects || {})[0];
    if (!fid) return "no subject";
    const L = s.learn[fid] || (s.learn[fid] = { level: 5, skills: {}, history: [] }), keep = L.history, d = todayYmd(), fk = `${d}|wsx|${kid}`;
    L.history = [{ date: d, ws: "wss", pct: 100, level: 5 }, { date: d, ws: "wsx", pct: 80, level: 5 }];
    data.points.free[fk] = { make: 0, up: 1, bonus: 0, at: "t", sub: "x" };
    const a = scoreMarks(kid);
    L.history = Array.from({ length: 12 }, (_, i) => ({ date: d, ws: "m" + i, pct: 100, level: 5 }));
    const b = scoreMarks(kid);
    b.capped = (L.history.forEach(h => { data.points.free[`${d}|${h.ws}|${kid}`] = { make: 0, up: 1, bonus: 0, at: "t", sub: "x" }; }), scoreMarks(kid).extraPts);
    L.history.forEach(h => delete data.points.free[`${d}|${h.ws}|${kid}`]);
    L.history = keep; delete data.points.free[fk];
    return a.extraPts === 1.6 && a.count === 1 && a.extraCount === 1 && a.avg === 90 && b.extraPts === 0 && b.capped === 20 ? "ok" : JSON.stringify({ a, b });
  });
  if (wsPts !== "ok") errors.push("[worksheet points] " + wsPts);

  // 📸 v197 the answer photos stay on the worksheet after ✅ Check (before, they turned into a plain list and looked gone)
  const thumbs = await run("answer photos after the check", ws => {
    const s = schoolFor("ex-kid1");
    s.files.anstest = { subject: "Math", name: "Answers – test", kind: "image", size: 10, date: "2026-11-01", by: "ex-kid1", worksheet: "phototest" };
    const w = { ...cleanWorksheet(ws), kid: "ex-kid1", subject: "Math", answers: ["anstest"], check: cleanCheck(ws.check, 5) };
    const box = document.createElement("div"); box.appendChild(wsViewNode(w, "phototest", s, true));
    const img = box.querySelector(".ans-thumbs img[data-ansimg='anstest']"), del = box.querySelector("[data-wsfdel]");
    delete s.files.anstest;
    return img && !del ? "ok" : JSON.stringify({ img: !!img, del: !!del });
  }, FAKE_WS);
  if (thumbs !== "ok") errors.push("[answer photos after the check] " + thumbs);

  // 🩹 v198 an answer photo whose details are missing in School files (a later cloud change without them) is still on the worksheet
  const lost = await run("answer photo without its details", async ws => {
    const s = schoolFor("ex-kid1");
    delete s.files.anslost;
    const w = { ...cleanWorksheet(ws), kid: "ex-kid1", subject: "Math", answers: ["anslost"] };
    delete w.check;
    const box = document.createElement("div"); box.appendChild(wsViewNode(w, "losttest", s, true));
    const img = box.querySelector(".ans-thumbs img[data-ansimg='anslost']"), btn = box.querySelector("[data-wsact='check']");
    // (the photo itself is on this device: its details go back into School files)
    fileCache.anslost = "data:image/png;base64,iVBORw0KGgo="; aiDocs.worksheets.losttest = w;
    fillAnswerThumbs(box);
    await new Promise(r => setTimeout(r, 50));
    const mended = !!s.files.anslost && s.files.anslost.worksheet === "losttest";
    // (v199: the worksheet's own list lost it, but the file says it belongs to this worksheet: still shown)
    const w2 = { ...w, answers: [] }, box2 = document.createElement("div"); box2.appendChild(wsViewNode(w2, "losttest", s, true));
    if (!box2.querySelector(".ans-thumbs img[data-ansimg='anslost']")) return "not shown when the worksheet's list lost it";
    delete s.files.anslost; delete aiDocs.worksheets.losttest; delete fileCache.anslost;
    return img && btn && mended ? "ok" : JSON.stringify({ img: !!img, check: !!btn, mended });
  }, FAKE_WS);
  if (lost !== "ok") errors.push("[answer photo without its details] " + lost);

  // 🔑 v255 NO key words box on the paper any more (Broo2a: the words worked like hints), even when an old worksheet has key_words
  const kbox = await run("no key words box", () => {
    const w = cleanWorksheet({ title: "t", key_words: ["evaporation", "condensation"], questions: [{ number: 1, kind: "short_answer", prompt: "Why?", answer: "x", points: 1 }] });
    const on = document.createElement("div"); on.appendChild(wsSheetNode(w, false));
    return !on.querySelector(".ws-keybox") && !on.textContent.includes("Key words") ? "ok" : "box still on the paper";
  });
  if (kbox !== "ok") errors.push("[key words box] " + kbox);

  // 🛡️ v255 a choice question with NO right choice (only capitals / full stops differ) becomes "write it correctly"; good ones stay
  const choice = await run("broken choice question", () => {
    const mk = (options, answer) => wsGuard({ questions: [{ number: 1, kind: "multiple_choice", prompt: "Every sentence starts with a capital letter and ends with a full stop. Which one is written correctly?", options, answer, points: 1 }] }).questions[0];
    const bad = mk(["the cat sat on the mat.", "The cat sat on the mat"], "The cat sat on the mat.");
    const good = mk(["the cat sat on the mat.", "The cat sat on the mat", "The cat sat on the mat."], "The cat sat on the mat.");
    const two = mk(["30 cm", "40 cm"], "30 cm"), ok3 = mk(["30 cm", "40 cm", "50 cm"], "30cm");
    return bad.kind === "short_answer" && /Write it correctly/.test(bad.prompt) && !/Which one/.test(bad.prompt) && good.kind === "multiple_choice"
      && two.kind === "short_answer" && ok3.kind === "multiple_choice" ? "ok" : JSON.stringify({ bad, good, two, ok3 });
  });
  if (choice !== "ok") errors.push("[choice guard] " + choice);

  // 🕌 v255 Islamic studies: Arabic by default, English when picked (saved, kept by cleanData); Arabic language always Arabic
  const islam = await run("Islamic language choice", () => {
    const kid = "ex-kid1", subs = schoolFor(kid).subjects, id = Object.keys(subs)[0];
    if (!id) return "no subject";
    const f = { id }, was = subs[id].name; subs[id].name = "Islamic studies";
    const before = langBody(kid, "Islamic studies").lang, html = translateToggleHtml(kid, "Islamic studies");
    const host = document.createElement("div"); host.innerHTML = html; document.body.appendChild(host);
    const en = host.querySelector('[data-wslang][value="en"]');
    if (!en) { host.remove(); subs[id].name = was; return "no language choice"; }
    en.checked = true; en.dispatchEvent(new Event("change", { bubbles: true })); host.remove();
    const after = langBody(kid, "Islamic studies").lang, note = wsKidNote(kid, "Islamic studies", "practice").includes("ENGLISH");
    const arab = langBody(kid, "Arabic").lang, sci = isArabicWs({ subject: "Science" }), wsEn = isArabicWs({ subject: "Islamic studies", lang: "en" });
    const L = (schoolFor(kid).learn || {})[f.id]; if (L) delete L.lang;
    schoolFor(kid).subjects[id].name = was;
    return before === "ar" && after === "en" && note && arab === "ar" && !sci && !wsEn && translateToggleHtml(kid, "Arabic") === "" ? "ok" : JSON.stringify({ before, after, note, arab, sci, wsEn });
  });
  if (islam !== "ok") errors.push("[Islamic language] " + islam);

  // 🔢 v191 the checked total = the paper's total; the score = the questions' points (each at most its marks)
  const tot = await run("same total", () => {
    const w = { questions: [{ number: 1, points: 2 }, { number: 2, points: 3 }, { number: 3, points: 1 }] };
    const c = { score: 9, max_score: 10, questions: [{ number: 1, correct: true, points: 1 }, { number: 2, correct: false, points: 5 }, { number: 3, correct: false, points: 0 }] };
    wsSameTotal(w, c);
    return c.max_score === 6 && c.score === 5 && c.questions[0].points === 2 && c.questions[1].points === 3 ? "ok" : JSON.stringify(c);
  });
  if (tot !== "ok") errors.push("[same total] " + tot);

  // ⭐ v191 a Must-do activity: a missed past session lowers the ratio; switched off = no effect
  const mustAct = await run("must-do activity", () => {
    const kid = scoredUsers()[0].id, past = (planDays() || []).find(d => d.date < todayYmd() && !mustOffDay(d.date) && d.items.some(it => it.users.includes(kid) && !it.fixed));
    if (!past) return "ok";   // (the example week starts today: nothing past to test)
    const it = past.items.find(x => x.users.includes(kid) && !x.fixed), a = data.flexible.find(x => x.id === baseActId(it.actId));
    const before = mustMissed(kid).due; a.must = data.points.week; const on = mustMissed(kid); delete a.must;
    return on.due > before && cleanData(JSON.parse(JSON.stringify({ ...data, flexible: [{ ...a, must: "2026-01-01" }] }))).flexible[0].must === "2026-01-01" ? "ok" : JSON.stringify(on);
  });
  if (mustAct !== "ok") errors.push("[must-do activity] " + mustAct);

  // 🏖️ v231 + 🛌 v262 must-dos don't count on the family's REST days (only weekend days the parents ticked as rest days)
  const offDay = await run("must-dos off on the rest days", () => {
    const old = data.weekendDays, oldR = data.restDays;
    delete data.weekendDays; delete data.restDays;   // default: Sat + Sun weekend, but no rest day ticked → every day counts
    const a = !mustOffDay("2026-11-21") && !mustOffDay("2026-11-22") && !mustOffDay("2026-11-20");
    data.weekendDays = [4, 5]; data.restDays = [4, 6];  // a Fri + Sat family, Fri ticked as rest (Sun isn't a weekend day: ignored)
    const b = mustOffDay("2026-11-20") && !mustOffDay("2026-11-21") && !mustOffDay("2026-11-22");
    if (old) data.weekendDays = old; else delete data.weekendDays;
    if (oldR) data.restDays = oldR; else delete data.restDays;
    return a && b ? "ok" : "wrong days " + a + " " + b;
  });
  if (offDay !== "ok") errors.push("[must-dos off days] " + offDay);

  // 📖📋 v191 newsletter: the preview day is the Sunday before the week; the missing topics of a week are found
  const nlIdeas = await run("newsletter preview + missing topics", () => {
    const old = data.previewAt; data.previewAt = "6|09:00";
    const pv = previewDateFor("2026-11-16"); data.previewAt = ""; const off = previewDateFor("2026-11-16"); data.previewAt = old;
    if (pv !== "2026-11-15" || off !== "") return "preview day " + pv + " / off " + off;
    const kid = kidsList()[0].id, s = schoolFor(kid), sid = ensureFolder(s, "Science");
    addSchoolTopics(s, sid, ["Magnets"], "2026-11-09");
    const gaps = weekGaps(kid, { subjects: [{ subject: "Science", topics: ["Magnets"] }] });
    if (!gaps.length || !gaps[0].not.includes("Magnets")) return "gaps " + JSON.stringify(gaps);
    s.notes.t1 = { subject: "Science", text: "📋 Week 1: not practised yet: Magnets.", date: "2026-11-13", by: me, gap: true };
    const html = gapCardsHtml(); delete s.notes.t1;
    return /Magnets/.test(html) && /data-gapws/.test(html) ? "ok" : html;
  });
  if (nlIdeas !== "ok") errors.push("[newsletter ideas] " + nlIdeas);

  // 🤖 No parent OK yet: the AI helper asks first and sends nothing
  const asked = await run("AI asks for OK first", async () => {
    data.aiOk = null;
    const r = await callAi("check", { title: "test" }, "check|test");
    const shown = !document.getElementById("aiOkModal").hidden;
    // 🔐 Pretend a signed-in parent: no password keeps it off; a password checked by (pretend) Firebase turns it on
    const realCloud = { fb: cloud.fb, user: cloud.user };
    let checked = "";
    cloud.fb = { EmailAuthProvider: { credential: (e, p) => ({ e, p }) }, reauthenticateWithCredential: async (u, c) => { checked = c.p; } };
    cloud.user = { email: "mum@example.com" };
    askAiOk();
    const gateShown = !document.getElementById("aiGate").hidden;
    await $("aiOkYes").onclick();
    const stillOff = !data.aiOk && !document.getElementById("aiOkModal").hidden;
    document.getElementById("aiGateIn").value = "secret12";
    await $("aiOkYes").onclick();
    cloud.fb = realCloud.fb; cloud.user = realCloud.user;
    return r === null && shown && gateShown && stillOff && checked === "secret12" && !!data.aiOk && document.getElementById("aiOkModal").hidden;
  });
  if (asked === false) errors.push("[AI OK] the AI helper did not ask the parent first, or the OK was not saved");

  // 🚩 The Report button on a worksheet opens the report box
  const reported = await run("report an AI answer", () => {
    const b = document.createElement("button"); b.dataset.aireport = "worksheet|testws"; document.body.appendChild(b);
    b.click(); b.remove();
    const m = document.getElementById("aiReportModal"), open = !m.hidden;
    document.getElementById("arCancel").click();
    return open && m.hidden;
  });
  if (reported === false) errors.push("[report] the Report box did not open");

  // 🤖 Pretend AI check: the app asks the (fake) server and cleans its answer
  const checked = await run("pretend AI check", async () => {
    cloud.enabled = true; cloud.user = { getIdToken: async () => "test-token" }; cloud.db = {};
    const r = await callAi("check", { title: "test" }, "check|test");
    cloud.enabled = false; cloud.user = null; cloud.db = null;
    const c = r && cleanCheck(r, 5);
    return !!(c && c.score === 4 && c.max_score === 5);
  });
  if (checked === false) errors.push("[pretend AI check] the app did not understand the AI's answer");

  // ⚠️ App problems: a pretend error is written down and shows in Settings → Backup → App problems
  await run("make a pretend error", () => { setTimeout(() => { throw new Error("TEST-BOOM thrown"); }); console.error("Check:", new Error("TEST-BOOM caught")); });
  await page.waitForTimeout(300);
  const shown = await run("show app problems", async () => {
    me = DAD; go("settings"); render();
    const box = document.getElementById("errBox"); box.open = true;
    await drawAppErrors();
    const text = document.getElementById("errList").textContent;
    await clearAppErrors();
    return text.includes("TEST-BOOM thrown") && text.includes("TEST-BOOM caught") && appErrors.length === 0;
  });
  if (shown === false) errors.push("[app problems] the pretend errors were not listed in Settings");

  // 🗑️ Delete family account: with a pretend cloud, everything of this family goes, another family's data stays
  const deleted = await run("delete family account", async () => {
    const store = new Map(), path = a => a.join("/");
    const put = (p, v) => store.set(p, v);
    ["state/plan", "state/points", "state/photo-a", "files/f1", "worksheets/w1", "explanations/e1"].forEach(x => put("families/fam1/" + x, {}));
    put("families/fam1", { name: "Test" }); put("families/fam2/state/plan", {}); put("codes/KID111", { familyId: "fam1" }); put("codes/OTHER1", { familyId: "fam2" });
    put("members/fam1", { familyId: "fam1", role: "parent" }); put("members/kidA", { familyId: "fam1", role: "kid", code: "KID111" }); put("members/x", { familyId: "fam2" });
    let userGone = false;
    const ref = p => ({ path: p, id: p.split("/").pop() });
    const docs = (pre, f) => [...store.keys()].filter(k => k.startsWith(pre + "/") && k.split("/").length === pre.split("/").length + 1 && (!f || f(store.get(k))))
      .map(k => ({ id: k.split("/").pop(), ref: ref(k), data: () => store.get(k) }));
    const keep = { fb: cloud.fb, db: cloud.db, user: cloud.user, familyId: cloud.familyId };
    cloud.fb = {
      doc: (db, ...a) => ref(path(a)), collection: (db, ...a) => ({ col: path(a) }), where: (k, op, v) => ({ k, v }),
      query: (c, w) => ({ col: c.col, w }), getDocs: async q => { const list = docs(q.col, q.w && (d => d[q.w.k] === q.w.v)); return { forEach: f => list.forEach(f) }; },
      deleteDoc: async r => { store.delete(r.path); }, writeBatch: () => { const l = []; return { delete: r => l.push(r), commit: async () => l.forEach(r => store.delete(r.path)) }; },
      deleteUser: async () => { userGone = true; } };
    cloud.db = {}; cloud.user = { uid: "fam1", email: "p@x.com" }; cloud.familyId = "fam1";
    data.users.forEach(u => { if (u.id === "ex-kid1") u.code = "KID111"; });
    await deleteAccountNow();
    Object.assign(cloud, keep);
    const left = [...store.keys()].sort().join(",");
    return left === "codes/OTHER1,families/fam2/state/plan,members/x" && userGone ? "ok" : left + " · login gone " + userGone;
  });
  if (deleted !== "ok") errors.push("[delete family account] left: " + deleted);

  // 🆕 A new family starts with only its parent: no other family's kids, names or past stars
  const fresh = await run("new family", () => {
    const d = cleanData(freshFamilyData("Sam")), keep = data;
    data = d; const hall = hallWeeks().length, seeded = seedHall(); data = keep;
    const names = d.users.map(u => u.name).join(",");
    return names === "Sam" && hall <= 1 && !seeded && !/Mody|Bana|Jawad|Bro2a|Hani/.test(JSON.stringify(d)) ? "ok" : `${names} · ${hall} weeks · seeded ${seeded}`;
  });
  if (fresh !== "ok") errors.push("[new family] " + fresh);

  // Every screen, as the parent and as a kid
  for (const who of ["dad", "ex-kid1"]) {
    for (const s of SCREENS) {
      await run(`${who} → ${s}`, ([w, sc]) => { me = w; go(sc); render(); }, [who, s]);
      await page.waitForTimeout(150);
    }
  }
} finally {
  await browser.close();
}

if (!errors.length) { console.log(`✅ Screen test passed (${SCREENS.length} screens × parent + kid, AI OK, report box, pretend AI check, app problems list, delete account, new family)`); process.exit(0); }
for (const e of errors) console.error("❌ " + e);
console.error(`\n${errors.length} problem(s) found.`);
process.exit(1);
