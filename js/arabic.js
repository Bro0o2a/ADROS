// ===================================================================================
//  🇦🇪 ARABIC WITH ADROS (v323, Broo2a): ADROS is the kid's Arabic teacher
// ===================================================================================
//  The Arabic LANGUAGE subject (not Islamic studies / Quran) follows ADROS's own programme, the same for every school:
//  10 levels (8 + 2 bonus), 54 lessons, in lists/arabic-ladder.json (made beforehand, full harakat, checked once):
//    levels: [{ n, en, ar, lessons: [{ id "L4-2", en, ar, rule, examples[], remember, check: [{ q, o[], a }] }] }], baseline: [{ lv, q, o[], a }]
//  A kid: 🧪 starting test (2 questions a level; under 8: levels 1–4) → start level = the first level with a wrong answer
//         → each lesson: 📖 lesson page (🔊 on every part) → 3 quick questions → 📝 worksheet (AI, 15 questions) → upload → check
//         → 2 worksheets at 80 % or more = lesson passed, the next lesson opens; under 50 % 3 times = "stuck" card for parents.
//  Data: data.school[kid].learn[subject id].ar = { start (level 1–10), done: { lessonId: [pct …] (last 6) }, skip: [lessonId],
//        base: the starting test's worksheet id, hr: "easy" | "strict" | "ask" (missing harakat rule), seen: true (the parent saw the pop-up) }
//  A worksheet made here carries ar: the lesson id, or "base" (the starting test) → arAfterCheck (called by learnAfterCheck).
//  Buttons and labels in this part: English with the Arabic meaning under it (Broo2a).

const AR_FILE = "lists/arabic-ladder.json?v=1";
let arLadder = null, arLoading = false;
// The open lesson page / quick check: { kid, id, step: "read" | "check" | "done", qi, picked, right }
let arView = null;
const AR_PASS = 80, AR_LOW = 50;
// (the Islamic subjects have their own worksheets: only the Arabic LANGUAGE subject is taught here)
const arIsLang = name => /arab|عرب/i.test(String(name || "")) && !/islam|quran|qur'?an|tarbiya|إسلام|اسلام|دين|قرآن|تربية/i.test(String(name || ""));
const arLessons = () => arLadder ? arLadder.levels.flatMap(lv => lv.lessons.map(l => ({ ...l, lv: lv.n }))) : [];
const arLessonOf = id => arLessons().find(l => l.id === id) || null;
const arLevelOf = n => arLadder && arLadder.levels.find(lv => lv.n === n);
const arNum = n => String(n).replace(/\d/g, c => "٠١٢٣٤٥٦٧٨٩"[c]);
// English + its Arabic meaning under it
const arBi = (en, ar) => `${en}<span class="ar-tr" dir="rtl">${ar}</span>`;

async function arLoad() {
  if (arLadder || arLoading) return;
  arLoading = true;
  try { const r = await fetch(AR_FILE); if (r.ok) arLadder = await r.json(); } catch (e) {}
  arLoading = false;
  if (screen === "school") render();
}
// Read only (empty when there's none yet)
function arRead(kid, f) {
  const L = (schoolOf(kid).learn || {})[f.id];
  return (L && L.ar) || { done: {}, skip: [] };
}
// To change it (made the first time); writeData() after
function arFor(kid, f) {
  const L = learnFor(kid, f.name);
  if (!L) return null;
  if (!L.ar) L.ar = { done: {}, skip: [] };
  if (!L.ar.done) L.ar.done = {};
  if (!L.ar.skip) L.ar.skip = [];
  return L.ar;
}
const arPassed = (st, id) => (st.skip || []).includes(id) || ((st.done || {})[id] || []).filter(p => p >= AR_PASS).length >= 2;
const arLowCount = (st, id) => ((st.done || {})[id] || []).filter(p => p < AR_LOW).length;
// The lesson the kid is on: the first one from the start level that isn't passed (null = all done 🏆)
function arCurrent(st) {
  if (!st.start) return null;
  return arLessons().find(l => l.lv >= st.start && !arPassed(st, l.id)) || null;
}
const arKnown = (st, l) => !!st.start && l.lv < st.start;
const arMaster = st => !!st.start && arLessons().filter(l => l.lv <= 8).every(l => arKnown(st, l) || arPassed(st, l.id));

// ---------- 🔊 read out loud (the phone's own Arabic voice) ----------
function arSay(text) {
  if (!("speechSynthesis" in window)) { toast("🔊 This phone can't read out loud.", 3000); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(text || "").replace(/←/g, "،"));
  u.lang = "ar-SA"; u.rate = 0.8;
  const v = speechSynthesis.getVoices().find(x => /^ar/i.test(x.lang));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
const arSayBtn = (key, big) => `<button type="button" class="ar-say${big ? " big" : ""}" data-arsay="${key}" aria-label="Listen"><img class="ar-spk" src="icons/3d/c-speaker.png" alt="">${big ? ` ${arBi("Listen", "اسْتَمِعْ")}` : ""}</button>`;
// The text a 🔊 key stands for: "rule" | "rem" | "ex|2" | "q|1" | "title"
function arSayText(key) {
  const l = arView && arLessonOf(arView.id);
  if (!l) return "";
  const [k, i] = key.split("|");
  if (k === "title") return l.ar;
  if (k === "rule") return l.rule;
  if (k === "rem") return l.remember;
  if (k === "ex") return l.examples[Number(i)] || "";
  if (k === "q") { const q = l.check[Number(i)]; return q ? q.q + "، " + q.o.join("، ") : ""; }
  return "";
}

// ---------- 🎒 the Arabic subject page (instead of the usual subject page) ----------
function arPageHtml(kid, f) {
  arLoad();
  if (!arLadder) return `<div class="card ar-card"><p class="muted">📖 ${arBi("Loading the Arabic lessons…", "جَارٍ تَحْمِيلُ الدُّرُوسِ…")}</p></div>`;
  if (arView && arView.kid === kid) return arLessonHtml(kid, f);
  const st = arRead(kid, f), parent = isParentDevice(), name = kidNameOf(kid);
  let html = `<div class="ar-top"><b>${arBi("Arabic with ADROS", "الْعَرَبِيَّةُ مَعَ ADROS")}</b></div>`;
  // 📣 the first time a parent opens it: what this subject is
  if (parent && !st.seen) html += `<div class="card ar-card ar-pop"><h3>📖 Arabic is taught by ADROS</h3>
    <p>${safe(name)} will follow the ADROS Arabic programme, a step-by-step course in grammar and meaning with full harakat. No school materials are needed, so there's nothing to upload.</p>
    <p dir="rtl" class="ar-tr">سَيَتَعَلَّمُ ${safe(name)} الْعَرَبِيَّةَ مَعَ ADROS: بَرْنَامَجٌ مُتَدَرِّجٌ فِي النَّحْوِ وَالْمَعْنَى بِالْحَرَكَاتِ الْكَامِلَةِ. لَا حَاجَةَ لِرَفْعِ مِلَفَّاتِ الْمَدْرَسَةِ.</p>
    <button type="button" class="pill ar-big" data-arseen="${safe(f.id)}">${arBi("Got it", "فَهِمْتُ")}</button></div>`;
  // 🧪 no start yet: the starting test (or a parent picks the level)
  if (!st.start) {
    const base = st.base && aiDocs.worksheets[st.base];
    html += `<div class="card ar-card"><h3>🧪 ${arBi("First, a short starting test", "أَوَّلًا: اخْتِبَارٌ قَصِيرٌ لِتَحْدِيدِ الْمُسْتَوَى")}</h3>
      <p class="muted">${kidAge(userById(kid)) < 8 ? "8" : "20"} questions, easy to hard. It finds the level ${safe(name)} starts on. Tick "I don't know yet" instead of guessing.</p>
      ${base ? `<button type="button" class="pill ar-big" data-aropen="${st.base}">📝 ${arBi("Open the starting test", "افْتَحِ الِاخْتِبَارَ")}</button>
                <p class="muted small">${base.check ? "Checked. The start level is being set…" : "Print it or write in a notebook, then ⬆ upload the answers. The check sets the level."}</p>`
             : `<p class="muted">🧪 ${arBi("Making the starting test…", "جَارٍ إِعْدَادُ الِاخْتِبَارِ…")}</p>`}
    </div>`;
    if (!st.base && !arAuto[kid + f.id]) { arAuto[kid + f.id] = 1; setTimeout(() => arMakeBase(kid, f, true), 0); }   // (v329 ADROS makes it straight away: the level comes only from this test)
    return html + arLevelsHtml(st, null);
  }
  const cur = arCurrent(st);
  if (!cur) html += `<div class="card ar-card ar-master"><h3>🏆 ${arBi("Arabic Master!", "بَطَلُ الْعَرَبِيَّةِ!")}</h3><p>${safe(name)} finished every lesson. Keep-sharp worksheets keep it fresh.</p>
      <button type="button" class="pill ar-big" data-armake="keep|${safe(f.id)}">📝 ${arBi("Keep-sharp worksheet", "وَرَقَةُ مُرَاجَعَةٍ")}</button></div>`;
  else {
    const lv = arLevelOf(cur.lv), i = lv.lessons.findIndex(l => l.id === cur.id);
    html += `<div class="card ar-card ar-ladder"><div class="ar-lvl">${arBi(`Level ${cur.lv} · ${safe(lv.en)}`, `الْمُسْتَوَى ${arNum(cur.lv)}: ${lv.ar}`)}
        <small>${arBi(`Level ${cur.lv} of 10 · lesson ${i + 1} of ${lv.lessons.length}`, `الدَّرْسُ ${arNum(i + 1)} مِنْ ${arNum(lv.lessons.length)}`)}</small></div>
      <div class="ar-dots">${lv.lessons.map((l, k) => `<span class="ar-dot ${arPassed(st, l.id) ? "ok" : l.id === cur.id ? "now" : ""}">${arPassed(st, l.id) ? "✓" : l.id === cur.id ? k + 1 : "🔒"}</span>`).join("")}</div></div>
      ${st.base && !Object.keys(st.done || {}).length ? `<p class="ar-chose">🧪 ${arBi(`ADROS chose level ${cur.lv} from the starting test${cur.lv > 1 ? `: ${safe(name)} already knows the levels before it.` : `, so ${safe(name)} starts from the beginning.`}`, `اخْتَارَ ADROS الْمُسْتَوَى ${arNum(cur.lv)} مِنَ الِاخْتِبَارِ.`)}</p>` : ""}
      ${arMaster(st) ? `<p class="ar-note">🏆 ${arBi("Arabic Master! Levels 9 and 10 are bonus levels.", "بَطَلُ الْعَرَبِيَّةِ! الْمُسْتَوَيَانِ ٩ وَ١٠ إِضَافِيَّانِ.")}</p>` : ""}
      <div class="card ar-card"><p class="muted small">${arBi("Now", "الْآنَ")}</p><h3 class="ar-ttl" dir="rtl">${safe(cur.ar)}</h3><p class="muted">${safe(cur.en)}${arDoneLine(st, cur.id)}</p>
        <button type="button" class="pill ar-big" data-arles="${cur.id}">📖 ${arBi("Open the lesson", "افْتَحِ الدَّرْسَ")}</button>
        <button type="button" class="pill ar-sec" data-armake="${cur.id}|${safe(f.id)}">📝 ${arBi("Make my worksheet", "اصْنَعْ وَرَقَةَ عَمَلِي")}</button></div>`;
    // 😟 stuck: 3 worksheets under 50 % → the parent decides
    if (parent && arLowCount(st, cur.id) >= 3) html += `<div class="card ar-card ar-stuck"><h3>😟 ${safe(name)} is stuck on ${safe(cur.en)}</h3>
        <p class="muted">3 worksheets under ${AR_LOW}%. Explain the lesson together, or skip it for now.</p>
        <button type="button" class="pill" data-arskip="${cur.id}|${safe(f.id)}">⏭️ Skip it for now</button></div>`;
    html += arJumpHtml(kid, f, st, cur);
  }
  html += arHrCards(kid, f, parent);
  // 📝 the latest Arabic worksheets
  const ws = wsOf(kid, f.name).slice(0, 4);
  if (ws.length) html += `<div class="card ar-card"><h3>📝 ${arBi("My Arabic worksheets", "أَوْرَاقُ عَمَلِي")}</h3>${ws.map(w => {
      const id = w.id, pct = w.check && w.check.max_score ? Math.round(w.check.score / w.check.max_score * 100) : null;
      return `<button type="button" class="ar-ws" data-aropen="${id}"><span dir="rtl">${safe(w.title)}</span><b>${pct == null ? (w.answers && w.answers.length ? "⏳" : "To do") : w.check.hrWait && !w.check.hrDone ? "⏳ " + pct + "%" : pct + "%"}</b></button>`; }).join("")}</div>`;
  if (parent) html += `<div class="card ar-card"><h3>⚙️ ${arBi("Arabic settings", "إِعْدَادَاتُ الْعَرَبِيَّةِ")}</h3>
      <p class="muted small">Answers without harakat:</p>
      <div class="ar-seg">${[["easy", "🙂 Easy", "full marks, just a reminder"], ["strict", "📏 Strict", "always take marks off"], ["ask", "🤔 Ask me", "each time"]].map(([v, t, d]) =>
        `<button type="button" class="${(st.hr || "ask") === v ? "on" : ""}" data-arhr="${v}|${safe(f.id)}">${t}<small>${d}</small></button>`).join("")}</div>
      <p class="muted small">Arabic sessions a week:</p><div class="ar-start">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${n === arPerWeek(kid, f) ? "on" : ""}" data-arper="${n}|${safe(f.id)}">${n}</button>`).join("")}</div>
      ${arRetestHtml(st, f)}</div>`;
  return html + arLevelsHtml(st, cur);
}
const arDoneLine = (st, id) => { const d = (st.done || {})[id] || []; return d.length ? ` · ${d.map(p => p + "%").join(", ")}` : ""; };
const arAuto = {};   // (v329 starting tests already being made, so each is made once)
// All 10 levels (folded): each lesson ✓ passed / ⭐ known from the start test / ▶ now / 🔒
function arLevelsHtml(st, cur) {
  return `<details class="card ar-card ar-all"><summary>🪜 ${arBi("All 10 levels", "كُلُّ الْمُسْتَوَيَاتِ")}</summary>${arLadder.levels.map(lv =>
    `<div class="ar-lvrow"><b>${lv.n}. ${safe(lv.en)} <span dir="rtl">${safe(lv.ar)}</span></b><ul>${lv.lessons.map(l =>
      `<li dir="rtl">${arPassed(st, l.id) ? "✅" : arKnown(st, l) ? "⭐" : cur && cur.id === l.id ? "▶️" : "🔒"} ${safe(l.ar)}</li>`).join("")}</ul></div>`).join("")}</details>`;
}

// ---------- 📖 the lesson page and its 3 quick questions ----------
function arLessonHtml(kid, f) {
  const l = arLessonOf(arView.id);
  if (!l) { arView = null; return ""; }
  const back = `<button type="button" class="ar-back" data-arback="1">‹ ${arBi("Back", "رُجُوعٌ")}</button>`;
  if (arView.step === "read") return `${back}<div class="card ar-card ar-lesson">
      <div class="ar-lhead">${arSayBtn("title", true)}<h2 dir="rtl">${safe(l.ar)}</h2></div><p class="muted small">${safe(l.en)}</p>
      <div class="ar-rule" dir="rtl"><span class="ar-k">📖 The rule · الْقَاعِدَةُ</span>${arSayBtn("rule")}<p>${safe(l.rule)}</p></div>
      <div class="ar-ex" dir="rtl">${l.examples.map((e, i) => `<div>${arSayBtn("ex|" + i)}<span>${safe(e)}</span></div>`).join("")}</div>
      <div class="ar-rem" dir="rtl">💡 ${safe(l.remember)} ${arSayBtn("rem")}</div>
      ${isParentDevice() ? `<a class="ar-report" href="${arReportLink(l)}">🚩 ${arBi("Report a mistake in this lesson", "أَبْلِغْ عَنْ خَطَأٍ")}</a>` : ""}</div>
    <button type="button" class="pill ar-big" data-arstep="check">${arBi("Try 3 quick questions →", "جَرِّبْ ٣ أَسْئِلَةٍ سَرِيعَةٍ")}</button>`;
  if (arView.step === "check") {
    const q = l.check[arView.qi], got = arView.picked;
    return `${back}<div class="card ar-card ar-check"><p class="ar-qof">${arBi(`Question ${arView.qi + 1} of ${l.check.length}`, `السُّؤَالُ ${arNum(arView.qi + 1)} مِنْ ${arNum(l.check.length)}`)}</p>
      <div class="ar-prog">${l.check.map((x, k) => `<i class="${k < arView.qi || (k === arView.qi && got != null) ? "on" : ""}"></i>`).join("")}</div>
      <p class="ar-q" dir="rtl">${safe(q.q)} ${arSayBtn("q|" + arView.qi)}</p>
      <div class="ar-ans" dir="rtl">${q.o.map((o, k) => `<button type="button" class="${got == null ? "" : k === q.a ? "good" : k === got ? "bad" : ""}" data-arpick="${k}" ${got != null ? "disabled" : ""}>${safe(o)}${got != null && k === q.a ? " ✓" : ""}</button>`).join("")}</div>
      ${got == null ? "" : got === q.a ? `<p class="ar-well">🎉 ${arBi("Well done!", "أَحْسَنْتَ!")}</p>` : `<p class="ar-oops">💪 ${arBi("Not this time. The right answer is in green.", "لَيْسَ هَذِهِ الْمَرَّةَ. الْإِجَابَةُ الصَّحِيحَةُ بِالْأَخْضَرِ.")}</p>`}</div>
      ${got == null ? "" : `<button type="button" class="pill ar-big" data-arnext="1">${arView.qi + 1 < l.check.length ? arBi("Next question →", "السُّؤَالُ التَّالِي") : arBi("Finish →", "إِنْهَاءٌ")}</button>`}`;
  }
  // done: ready for the worksheet
  return `${back}<div class="card ar-card ar-check"><h3 dir="rtl">جَاهِزٌ لِوَرَقَةِ الْعَمَلِ!</h3><p class="ar-qof">${arView.right} / ${l.check.length} ✓</p>
      <p class="muted">${arBi("Now the worksheet for this lesson (15 questions): print it or open it, then upload your answers.", "الْآنَ وَرَقَةُ الْعَمَلِ لِهَذَا الدَّرْسِ: اطْبَعْهَا أَوِ افْتَحْهَا، ثُمَّ ارْفَعْ إِجَابَاتِكَ.")}</p></div>
    <button type="button" class="pill ar-big" data-armake="${l.id}|${safe(f.id)}">📝 ${arBi("Make my worksheet", "اصْنَعْ وَرَقَةَ عَمَلِي")}</button>
    ${arView.right < 2 ? `<button type="button" class="pill ar-sec" data-arstep="read">📖 ${arBi("Read the lesson again", "اقْرَأِ الدَّرْسَ مَرَّةً أُخْرَى")}</button>` : ""}`;
}

// ---------- 📝 worksheets ----------
// 🧪 The starting test: built here from the fixed questions (no AI), so every kid gets the same checked test
async function arMakeBase(kid, f, quiet) {
  if (!arLadder) return;
  const young = kidAge(userById(kid)) < 8, qs = arLadder.baseline.filter(q => !young || q.lv <= 4);
  const ws = cleanWorksheet({ title: "🧪 اخْتِبَارُ تَحْدِيدِ الْمُسْتَوَى", intro: "أَجِبْ عَنِ الْأَسْئِلَةِ. إِذَا لَمْ تَعْرِفِ الْإِجَابَةَ فَاكْتُبْ: لَا أَعْرِفُ بَعْدُ.",
    questions: qs.map((q, i) => ({ number: i + 1, kind: "multiple_choice", prompt: q.q, options: q.o, points: 1, answer: q.o[q.a], topic: `Level ${q.lv}`, difficulty: q.lv })),
    lang: "ar", purpose: "placement", part: "🧪 Starting test" });
  if (!ws) return;
  Object.assign(ws, { kid, subject: f.name, topics: ["Arabic starting test"], count: qs.length, date: todayYmd(), by: me, at: new Date().toISOString(), answers: [], ar: "base" });
  const id = newId();
  aiSave("worksheets", id, ws);
  const st = arFor(kid, f);
  st.base = id; st.baseAt = todayYmd();
  writeData();
  if (quiet) { render(); return; }
  toast("🧪 The starting test is ready. Print it, then ⬆ upload the answers.", 4000);
  openAiDoc("worksheet", id);
}
// 📝 A lesson's worksheet (AI): 10 on the lesson, 3 review, 2 meaning · easier after a low mark · full harakat
async function arMakeWorksheet(kid, f, lessonId) {
  if (!arLadder) return;
  const st = arRead(kid, f), keep = lessonId === "keep";
  const l = keep ? null : arLessonOf(lessonId);
  if (!keep && !l) return;
  const passed = arLessons().filter(x => arPassed(st, x.id) && (!l || x.id !== l.id));
  const review = passed.sort(() => Math.random() - 0.5).slice(0, keep ? 8 : 3).map(x => `"${x.ar}" (${x.en})`);
  const last = l && ((st.done || {})[l.id] || []).slice(-1)[0];
  const how = last == null ? "" : last < AR_LOW ? ` The child is finding this hard (last mark ${last}%): make it EASIER, short simple sentences, more examples inside the questions, no tricky words.`
            : last < AR_PASS ? ` Last mark ${last}%: give MORE questions of the kinds the child got wrong; keep the same difficulty.` : "";
  const hint = (keep ? `ADROS ARABIC PROGRAMME, keep-sharp review worksheet (not a school curriculum): mixed questions from these lessons: ${review.join("; ")}. 13 grammar questions + 2 on meaning or reading.`
    : `ADROS ARABIC PROGRAMME (its own grammar and meaning course, not the school curriculum). Level ${l.lv} lesson "${l.ar}" (${l.en}). The rule taught: ${l.rule} `
      + `Make: 10 questions on THIS lesson, ${review.length ? `3 review questions on: ${review.join("; ")}, ` : "3 more on this lesson, "}2 on meaning or reading (a word's meaning, or a 2–3 line story with a question). `
      + `Mix kinds: choose the answer, complete with a word, correct the mistake, put the right haraka on the last letter, reorder words into a sentence${l.lv >= 6 ? ", إعراب of one word" : ""}, write your own sentence.${how}`)
    + ` FULL HARAKAT (تشكيل كامل) on EVERY Arabic word: title, questions, options and answers, with no mistakes. Tell the child to write every answer with harakat. Everything in Arabic.`;
  toast("📝 Making your Arabic worksheet…", 2500);
  const id = await newWorksheet(kid, f.name, [keep ? "مُرَاجَعَةٌ" : l.ar], 15, "practice", "ar|" + lessonId, { part: keep ? "Keep sharp" : `L${l.lv} · ${l.en}`, ar: keep ? "keep" : l.id, hint });
  if (id) { arView = null; if (screen === "school") render(); }
}
// After a checked worksheet (from learnAfterCheck): the lesson's marks, or the start level from the starting test
function arAfterCheck(w, c, wsId) {
  if (!w || !w.ar || !arIsLang(w.subject)) return;
  const f = folderOf(schoolOf(w.kid), w.subject);
  if (!f) return;
  const st = arFor(w.kid, f), pct = c.max_score > 0 ? Math.round(c.score / c.max_score * 100) : 0;
  if (w.ar === "base") {
    if (st.start) return;   // (checked again: the start stays; a parent can change it)
    const lvOf = n => { const q = w.questions.find(x => x.number === n); return q ? Number(String(q.topic || "").replace(/\D/g, "")) || q.difficulty || 1 : 1; };
    const wrong = c.questions.filter(q => !(q.correct || q.points >= 1)).map(q => lvOf(q.number));
    const top = Math.max(...w.questions.map(q => lvOf(q.number)));
    st.start = wrong.length ? Math.min(...wrong) : Math.min(10, top + 1);
    if (typeof toast === "function") toast(`🧪 Starting test checked: ${kidNameOf(w.kid)} starts Arabic at level ${st.start}.`, 4500, "#16a34a");
    return;
  }
  if (w.ar === "keep") return;
  if (w.ar === "jump") {   // 🚀 the jump-ahead test: 80 %+ = the rest of that level is skipped
    if (!st.jump || st.jump.ws !== wsId || st.jump.done) return;
    st.jump.done = true;
    if (pct >= AR_PASS) { arLevelOf(st.jump.lv).lessons.forEach(l => { if (!arPassed(st, l.id) && !st.skip.includes(l.id)) st.skip.push(l.id); });
      toast(`🚀 Jump test passed (${pct}%)! ${kidNameOf(w.kid)} moves on to the next level.`, 4500, "#16a34a"); }
    else toast(`🚀 Jump test: ${pct}%. Keep going lesson by lesson, that's fine!`, 4500);
    return;
  }
  const d = st.done[w.ar] || [], seen = d.length && st.doneWs && st.doneWs[wsId] != null;
  if (!st.doneWs) st.doneWs = {};
  if (seen) d[st.doneWs[wsId]] = pct;   // (checked again: only its %)
  else { d.push(pct); st.doneWs[wsId] = d.length - 1; }
  st.done[w.ar] = d.slice(-6);
  // (keep the index list small: only this lesson's latest worksheets)
  Object.keys(st.doneWs).slice(0, -30).forEach(k => delete st.doneWs[k]);
  if (arPassed(st, w.ar)) { const next = arCurrent(st); toast(next ? `🎉 Lesson passed! Next: ${next.en}` : "🏆 Every lesson done: Arabic Master!", 4500, "#16a34a"); }
}

// ---------- 👆 taps (this part's own listener: only data-ar… buttons) ----------
document.addEventListener("click", e => {
  const b = e.target.closest("[data-arsay],[data-arles],[data-arstep],[data-arpick],[data-arnext],[data-arback],[data-armake],[data-arbase],[data-aropen],[data-arseen],[data-arhr],[data-arskip],[data-arper],[data-arjump],[data-arretest],[data-arhrfix]");
  if (!b || !data) return;
  const kid = schoolKid, s = schoolOf(kid), fidOf = v => String(v).split("|")[1], fOf = fid => s.subjects[fid] ? { id: fid, ...s.subjects[fid] } : null;
  const d = b.dataset;
  if (d.arsay) return arSay(arSayText(d.arsay));
  if (d.arles) { arView = { kid, id: d.arles, step: "read", qi: 0, picked: null, right: 0 }; render(); window.scrollTo(0, 0); return; }
  if (d.arstep && arView) { arView.step = d.arstep; arView.qi = 0; arView.picked = null; arView.right = 0; render(); return; }
  if (d.arpick && arView && arView.picked == null) {
    const l = arLessonOf(arView.id), k = Number(d.arpick);
    arView.picked = k; if (l && l.check[arView.qi].a === k) arView.right++;
    render(); return;
  }
  if (d.arnext && arView) { const l = arLessonOf(arView.id); if (arView.qi + 1 < l.check.length) { arView.qi++; arView.picked = null; } else arView.step = "done"; render(); return; }
  if (d.arback) { if (arView && arView.step !== "read") { arView.step = "read"; arView.picked = null; } else arView = null; render(); return; }
  if (d.aropen) { arView = null; openAiDoc("worksheet", d.aropen); return; }
  if (d.armake) { const f = fOf(fidOf(d.armake)); if (f) arMakeWorksheet(kid, f, d.armake.split("|")[0]); return; }
  if (d.arbase) { const f = fOf(d.arbase); if (f) arMakeBase(kid, f); return; }
  if (d.arjump) { const f = fOf(d.arjump); if (f) arMakeJump(kid, f); return; }
  if (!isParentDevice() && !d.arseen) return;   // (the rest: parents only)
  if (d.arseen) { const f = fOf(d.arseen); if (f) { arFor(kid, f).seen = true; writeData(); render(); } return; }
  if (d.arhr) { const f = fOf(fidOf(d.arhr)); if (f) { arFor(kid, f).hr = d.arhr.split("|")[0]; writeData(); render(); } return; }
  if (d.arhrfix) { const [how, id] = d.arhrfix.split("|"); arHrFix(id, how); return; }
  if (d.arretest) { const f = fOf(d.arretest); if (f) { const st = arFor(kid, f); delete st.start; delete st.base; delete st.baseAt; writeData(); render(); } return; }
  if (d.arper) { const f = fOf(fidOf(d.arper)); if (f) { arFor(kid, f).per = Number(d.arper.split("|")[0]); writeData(); toast(`📅 ${d.arper.split("|")[0]} Arabic sessions a week from the next ✨ Plan the study week.`, 3000); render(); } return; }
  if (d.arskip) { const f = fOf(fidOf(d.arskip)), id = d.arskip.split("|")[0]; if (f) { const st = arFor(kid, f); if (!st.skip.includes(id)) st.skip.push(id); writeData(); render(); } return; }
});

// 🇦🇪 v327 The pop-up the moment a parent adds Arabic (version A, agreed 22 Dec)
function arAddedPop() {
  qePop("📖 Arabic is taught by ADROS", "Your child will follow the ADROS Arabic programme, a step-by-step course in grammar and meaning with full harakat. No school materials are needed, so there's nothing to upload.",
    [[`Got it <span class="ar-tr" dir="rtl">فَهِمْتُ</span>`, null, "primary"]]);
}
// 📅 v328 Arabic sessions a week (agreed 22 Dec: 2 unless the parent changes it)
const arPerWeek = (kid, f) => (arRead(kid, f) || {}).per || 2;

// 🚀 v330 JUMP AHEAD (agreed 22 Dec): 2 lessons in this level passed with 90 %+ on the FIRST worksheet → a short test on the rest of the level
function arJumpReady(st, cur) {
  const lv = arLevelOf(cur.lv), left = lv.lessons.filter(l => !arPassed(st, l.id));
  if (left.length < 2) return false;   // (one lesson left: just do it)
  if (st.jump && st.jump.lv === cur.lv && st.jump.done) return false;   // (one try a level)
  return lv.lessons.filter(l => ((st.done || {})[l.id] || [])[0] >= 90 && arPassed(st, l.id)).length >= 2;
}
function arJumpHtml(kid, f, st, cur) {
  if (!arJumpReady(st, cur)) return "";
  const open = st.jump && st.jump.lv === cur.lv && aiDocs.worksheets[st.jump.ws];
  return `<div class="card ar-card ar-jump"><h3>🚀 ${arBi("Ready to jump ahead?", "هَلْ أَنْتَ مُسْتَعِدٌّ لِلْقَفْزِ؟")}</h3>
    <p class="muted">${safe(kidNameOf(kid))} got 90%+ first time, twice! A short test on the rest of level ${cur.lv}: ${AR_PASS}% or more skips to level ${Math.min(10, cur.lv + 1)}.</p>
    ${open ? `<button type="button" class="pill ar-big" data-aropen="${st.jump.ws}">📝 ${arBi("Open the jump test", "افْتَحِ اخْتِبَارَ الْقَفْزِ")}</button>`
           : `<button type="button" class="pill ar-big" data-arjump="${safe(f.id)}">🚀 ${arBi("Make the jump test", "اصْنَعِ اخْتِبَارَ الْقَفْزِ")}</button>`}</div>`;
}
// The jump test: the ready-made quick-check questions (harakat checked) of the lessons left in this level, 2 each
function arMakeJump(kid, f) {
  const st = arFor(kid, f), cur = arCurrent(st);
  if (!cur || !arJumpReady(st, cur)) return;
  const qs = arLevelOf(cur.lv).lessons.filter(l => !arPassed(st, l.id)).flatMap(l => l.check.slice(0, 2).map(q => ({ ...q, t: l.en })));
  const ws = cleanWorksheet({ title: `🚀 اخْتِبَارُ الْقَفْزِ: الْمُسْتَوَى ${arNum(cur.lv)}`, intro: "اخْتَرِ الْإِجَابَةَ الصَّحِيحَةَ.",
    questions: qs.map((q, i) => ({ number: i + 1, kind: "multiple_choice", prompt: q.q, options: q.o, points: 1, answer: q.o[q.a], topic: q.t, difficulty: cur.lv })),
    lang: "ar", part: "🚀 Jump test" });
  if (!ws) return;
  Object.assign(ws, { kid, subject: f.name, topics: [`Arabic level ${cur.lv} jump test`], count: qs.length, date: todayYmd(), by: me, at: new Date().toISOString(), answers: [], ar: "jump" });
  const id = newId();
  aiSave("worksheets", id, ws);
  st.jump = { lv: cur.lv, ws: id };
  writeData();
  toast("🚀 The jump test is ready. Print it, then ⬆ upload the answers.", 4000);
  openAiDoc("worksheet", id);
}
// 🧪 v330 Retest after a month (agreed 22 Dec): parents can redo the starting test 30 days after the last one
function arRetestHtml(st, f) {
  if (!st.start || !st.baseAt) return "";
  const days = Math.floor((Date.parse(todayYmd()) - Date.parse(st.baseAt)) / 86400000);
  return days >= 30 ? `<button type="button" class="pill ar-sec" data-arretest="${safe(f.id)}">🧪 ${arBi("Redo the starting test", "أَعِدِ اخْتِبَارَ تَحْدِيدِ الْمُسْتَوَى")}</button>`
    : `<p class="muted small">🧪 The starting test can be redone in ${30 - days} day${30 - days === 1 ? "" : "s"}.</p>`;
}
// 🚩 v330 Report a mistake (parents): an email to ADROS with the lesson's id and name
const arReportLink = l => `mailto:help@adrosapp.com?subject=${encodeURIComponent(`Arabic lesson ${l.id} mistake`)}&body=${encodeURIComponent(`Lesson ${l.id}: ${l.en} (${l.ar})\n\nThe mistake:\n`)}`;

// ---------- 🇦🇪 v331 MARKING (AI server part 2, agreed 22 Dec) ----------
// What the check sends: the course's marking rules (ar_course) + the family's harakat setting for this kid
function arCheckBody(w) {
  if (!w || !w.ar || w.ar === "base" || w.ar === "jump" || !arIsLang(w.subject)) return {};   // (the starting / jump tests are choice questions)
  const f = folderOf(schoolOf(w.kid), w.subject);
  return { ar_course: true, harakat: (f && arRead(w.kid, f).hr) || "ask" };
}
// After the check: "ask me" + answers without harakat → the mark waits for a parent
function arHrMark(w, c) {
  if (!arCheckBody(w).ar_course || arCheckBody(w).harakat !== "ask") return;
  if (c.questions.some(q => q.no_harakat)) c.hrWait = true;
}
const arHrList = w => ((w.check && w.check.questions) || []).filter(q => q.no_harakat);
// The cards: parents decide (Skip: full marks / Take marks off) · the kid gets the 😛 line
function arHrCards(kid, f, parent) {
  const wait = wsOf(kid, f.name).map(w => [w.id, w])
    .filter(([id, w]) => id && w.check && w.check.hrWait && !w.check.hrDone).slice(0, 3);
  if (!wait.length) return "";
  if (!parent) return `<div class="card ar-card ar-hrkid"><p>😛 ${arBi("You didn't use harakat, so ADROS will decide what to do with your words!", "لَمْ تَكْتُبِ الْحَرَكَاتِ!")}</p>
      <p class="muted small">Next time, write the harakat on every word ✍️</p></div>`;
  return wait.map(([id, w]) => { const n = arHrList(w).length;
    return `<div class="card ar-card ar-hrpar"><h3>✍️ ${safe(kidNameOf(kid))} wrote ${n} answer${n === 1 ? "" : "s"} without harakat</h3>
      <p class="muted"><span dir="rtl">${safe(w.title)}</span> · questions ${arHrList(w).map(q => q.number).join(", ")}. Give full marks, or take half a mark off each?</p>
      <div class="ar-hrbtns"><button type="button" class="pill ar-hrok" data-arhrfix="skip|${id}">✅ Skip: full marks</button>
      <button type="button" class="pill ar-hroff" data-arhrfix="off|${id}">➖ Take marks off</button></div></div>`; }).join("");
}
// The parent's answer: "skip" keeps the marks · "off" takes half of each of those questions' points
function arHrFix(wsId, how) {
  const w = aiDocs.worksheets[wsId];
  if (!w || !w.check || !w.check.hrWait || w.check.hrDone || !isParentDevice() || !["skip", "off"].includes(how)) return;
  const qs = w.check.questions.map(q => ({ ...q }));
  let score = w.check.score;
  if (how === "off") qs.filter(q => q.no_harakat).forEach(q => {
    const wq = w.questions.find(x => x.number === q.number), full = wq ? Number(wq.points) || 0 : 0, pts = Math.max(0, (q.points || 0) - full / 2);
    score -= (q.points || 0) - pts;
    Object.assign(q, { points: pts, correct: pts >= full && full > 0, ...(pts > 0 && pts < full ? { fixed: "part" } : pts <= 0 ? { fixed: "wrong" } : {}), fixedBy: me });
  });
  const c = { ...w.check, questions: qs, score: Math.max(0, score), hrDone: how };
  aiSave("worksheets", wsId, { ...w, check: c });
  if (how === "off") { learnAfterCheck(w, c, wsId); saveWsMark(w.kid, wsId, w, c); sessionFromWs(w, wsId, c); }
  toast(how === "off" ? `➖ Done. New mark: ${Math.round(c.score / c.max_score * 100)}%` : "✅ Full marks kept.", 3000);
  render();
}
