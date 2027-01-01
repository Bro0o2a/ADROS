// =====================================================================
//  📚 STUDY TOPICS (the 🎒 School study): each subject's topics from the school files, 🚦 their status from the worksheets,
//  ⬆️ Upload (📚 Add to curriculum · ⚡ Instant worksheet), 📚 Start session (sections) + ➕ More questions,
//  🔗 weaknesses per topic, 🌍 the official curriculum + 📏 benchmark (parents), 📊 the parents' summary.
//  The kid only sees ⬆️ Upload · 📚 Start session · ✏️ My worksheets · the topics with coloured dots; all the detail is for parents.
//  Data (in data.school[kid]): curr (topic id → { sub, title, note, added, files }), map (subject id → the official list),
//  bench (subject id → the benchmark), learn[subject].topics (topic key → { title, src, results, skills }: see LEARNING PROFILE).
// =====================================================================
// 🚦 ⚪ New (no worksheet) · 🟡 Practising (a worksheet but < 2 results, or 60–84 %) · 🔴 Needs work (2+ results, the last 3 average < 60 %)
//    · 🟢 Mastered (≥ 80 % twice in a row)
const ST = { new: ["⚪", "New"], practising: ["🟡", "Practising"], needs: ["🔴", "Needs work"], mastered: ["🟢", "Mastered"] };
const ST_FILTERS = [["all", "All"], ["new", "⚪ Not practised"], ["needs", "🔴 Needs work"], ["mastered", "🟢 Mastered"]];
const KIND_OF = { needs: "needs_work", new: "new", practising: "practising", mastered: "review" };
// "Fractions › Adding" → the big topic "Fractions" and the small "Adding" (also "Fractions > Adding")
const topicUnitOf = title => { const m = String(title || "").match(/^(.{2,40}?)\s*[›>]\s*(.+)$/); return m ? m[1].trim() : ""; };
const topicShort = title => { const m = String(title || "").match(/^(.{2,40}?)\s*[›>]\s*(.+)$/); return m ? m[2].trim() : String(title || ""); };
const lowerT = t => String(t || "").trim().toLowerCase();
const meanPct = list => list.length ? Math.round(list.reduce((n, x) => n + x, 0) / list.length) : null;   // (the average of some %)
const dayMon = d => { const x = fromYmd(String(d).slice(0, 10)); return `${x.getDate()} ${MONTHS[x.getMonth()]}`; };
let stSub = null, stPick = [], stFilter = "all", stOpen = null, stWs = false, stFiles = false, stMapPick = [], stCmp = false;   // (the subject page · 📊 Compare view)
// A subject's school topics, newest first: [{ id, sub, title, note, added, files }]
function topicsOf(s, sid) {
  return Object.entries(s.curr || {}).filter(([, t]) => t.sub === sid).map(([id, t]) => ({ id, ...t }))
    .sort((a, b) => (b.added || "").localeCompare(a.added || "") || a.title.localeCompare(b.title));
}
// Does a worksheet practise this topic? (its questions' topics; older ones: its part or topics)
function wsHasTopic(w, title) {
  const t = lowerT(title);
  if (w.questions.some(q => q.topic)) return w.questions.some(q => lowerT(q.topic) === t);
  return lowerT(w.part) === t || w.topics.some(x => lowerT(x) === t);
}
// The topic's % in a checked worksheet (only its own questions, when they're marked by topic)
function topicPctIn(w, title) {
  const qs = w.questions.filter(q => lowerT(q.topic) === lowerT(title));
  // (📊 v317 QA report: only a total for a worksheet of SEVERAL topics → no % per topic (never the same total made up for each); one topic → the total)
  if (!qs.length || !w.check.questions.length) return wsTopicTitles(w).length > 1 && !w.check.questions.length ? null : wsPct(w);
  const nums = new Set(qs.map(q => q.number)), max = qs.reduce((n, q) => n + (q.points || 1), 0);
  const got = w.check.questions.filter(q => nums.has(q.number)).reduce((n, q) => n + (q.points || 0), 0);
  return max ? Math.round(Math.min(1, got / max) * 100) : wsPct(w);
}
// A school topic's worksheets (newest first), results (oldest first: [{ date, ws, pct }]) and 🔗 its skills
// (⚡ instant and 🌍 extra worksheets only count when they're 🔗 linked to the topic: links = worksheet id → its own wording of the topic)
function topicInfo(kid, f, title, links) {
  const ln = links || {}, list = wsOf(kid, f.name).filter(w => hasOwn(ln, w.id) || (!w.src && wsHasTopic(w, title)));
  const L = (schoolOf(kid).learn || {})[f.id];
  // (the 🧠 profile's topic: under this title (school worksheets), and under each linked worksheet's own wording (any kind))
  const lts = [];
  [title, ...Object.values(ln)].forEach((t, i) => {
    const lt = L && L.topics ? L.topics[topicKey(t)] : null;
    if (lt && !lts.includes(lt) && (i > 0 || lt.src === "school")) lts.push(lt);
  });
  const fromWs = list.filter(w => w.check).map(w => ({ date: String(w.check.at || w.date).slice(0, 10), ws: w.id, pct: topicPctIn(w, ln[w.id] || title) })).filter(x => x.pct != null);
  const kept = lts.flatMap(lt => lt.results).filter((r, i, all) => !fromWs.some(x => x.ws === r.ws) && !aiDocs.worksheets[r.ws] && all.findIndex(y => y.ws === r.ws && y.date === r.date) === i);
  const results = [...fromWs, ...kept].sort((a, b) => a.date.localeCompare(b.date));
  return { list, results, skills: Object.assign({}, ...lts.map(lt => lt.skills || {}).reverse()) };
}
function topicStatus(info) {
  const r = info.results.map(x => x.pct), n = r.length;
  if (n >= 2 && r[n - 1] >= 80 && r[n - 2] >= 80) return "mastered";   // (v270 Broo2a: the last 2 marked results both 80 %+)
  if (n >= 2 && meanPct(r.slice(-3)) < 60) return "needs";
  return info.list.length || n ? "practising" : "new";
}
const statusDot = st => `<span class="st-dot" role="img" aria-label="${ST[st][1]}" title="${ST[st][1]}">${ST[st][0]}</span>`;
// 🔗 The topic's weak skills (mastery < 60, weakest first); older: the last check's 🎯 points
function topicWeak(info) {
  const sk = Object.entries(info.skills || {}).filter(([, v]) => v.mastery < 60).sort((a, b) => a[1].mastery - b[1].mastery).map(([n]) => n);
  if (sk.length) return sk.slice(0, 3);
  const last = (info.list || []).find(w => w.check);
  return last ? (last.check.weak_points || []).slice(0, 2) : [];
}
// Every school topic of a subject with its status (newest first)
const topicRows = (kid, s, f) => topicsOf(s, f.id).map(t => { const info = topicInfo(kid, f, t.title, t.links); return { ...t, info, st: topicStatus(info) }; });
// 🏫 v343 (Broo2a, 1 Jan 2027): a topic ADROS took from its own worksheet (src "ws") is PRACTICE, not a school topic:
// never "taught at school", never in the school topics list; shown apart as "Practised in ADROS worksheets". Its marks still count.
const isWsTopic = t => t.src === "ws";
// 🔤 v343 (Broo2a, 1 Jan 2027): ENGLISH IN 4 PARTS: Reading, Writing, Grammar, Spelling. There is no Spelling / Reading subject any more
// (mergeEnglishBits moves them into English). A topic's part comes from its official unit ("Reading comprehension", "Writing: grammar",
// "Capitals, punctuation, spelling" …), else from its own words. Speaking and listening goes with Reading.
const EN_PARTS = [["Reading", "📖"], ["Writing", "✍️"], ["Grammar", "🧩"], ["Spelling", "🔤"]];
const isEnglishF = f => !!f && /english|إنجليزي|انجليزي/i.test(f.name || "");
function enPartOfText(x) {
  const t = lowerT(x || "");
  if (/spell|phonic|homophone|homonym|word famil|\bsounds?\b|-\w+ words|\bwords? (with|ending|starting)/.test(t)) return "Spelling";
  if (/grammar|punctuat|vocab|word meaning|word relationship|using language|^language|convention|\b(nouns?|verbs?|adjectives?|adverbs?|adverbials?|pronouns?|tenses?|conjunctions?|prepositions?|clauses?|apostrophes?|commas?|inverted commas|determiners?|prefix(es)?|suffix(es)?|plurals?)\b/.test(t)) return "Grammar";
  if (/writ|composition|creating texts|author'?s craft|narrative|informative|opinion|argument|persuasive|\bletters?\b|\breport\b|instructions/.test(t)) return "Writing";
  if (/read|print concept|oral|comprehension|literature|fluency|fiction|\bstor(y|ies)\b|poe(m|try)|speak|listen|discussion|drama|\btalk|spoken|inference|characters?|setting|plot|texts?\b/.test(t)) return "Reading";
  return "";
}
function enPartOf(kid, f, t) {
  if (t.en) return t.en;   // (it came from the kid's own Spelling / Reading … subject)
  const hit = curMatchOf(kid, f.id, t.title), u = hit && hit.unit ? enPartOfText(hit.unit) : "";
  return u || enPartOfText(t.title) || "Other";
}
function enPartsHtml(kid, f, list, inner) {
  const parts = [...EN_PARTS, ["Other", "📎"]].map(([name, icon]) => ({ name, icon, list: list.filter(t => enPartOf(kid, f, t) === name) })).filter(p => p.list.length);
  return parts.map(p => `<section class="en-part"><h3 class="en-part-h">${p.icon} ${p.name === "Other" ? "Other English" : p.name}<small>${p.list.length} ${p.list.length === 1 ? "topic" : "topics"}</small></h3>
    <div class="st-units">${inner(p.list)}</div></section>`).join("");
}
// 🔤 v343 (Broo2a): ENGLISH WORKSHEETS. Study sessions are MIXED (Reading text + questions, Grammar, one short Writing task; more
// questions on the weakest part), unless a parent picked a FOCUS on the English page (f.enFocus): then every question is that part.
const EN_PART_WHAT = { Reading: "a short text at the child's level with questions on it: understanding, finding facts, inference, words in the text",
  Writing: "short writing tasks: sentences, paragraphs, openings, describing, planning, using good words",
  Grammar: "grammar and punctuation: word classes, sentences, tenses, conjunctions, punctuation" };
function enFocusOf(s, sid) { const f = s.subjects[sid]; return f && isEnglishF(f) && EN_PART_WHAT[f.enFocus] ? f.enFocus : ""; }
function enWsNote(kid, subject) {
  const s = schoolOf(kid), sid = folderIdFor(s, subject), f = sid ? { id: sid, ...s.subjects[sid] } : null;
  if (!isEnglishF(f)) return "";
  const focus = enFocusOf(s, sid);
  if (focus) return ` ENGLISH FOCUS (the parents chose it): EVERY question is about ${focus} only (${EN_PART_WHAT[focus]}). No other English parts.`;
  const avg = part => { const r = topicRows(kid, s, f).filter(t => enPartOf(kid, f, t) === part).flatMap(t => t.info.results.slice(-3).map(x => x.pct)); return r.length ? meanPct(r) : 101; };
  const weak = ["Reading", "Grammar", "Writing"].sort((a, b) => avg(a) - avg(b))[0];
  return ` ENGLISH MIX: three parts in this order: Reading (a short text at the child's level + questions on it), Grammar, and ONE short Writing task (a few sentences). Give the most questions to ${weak}. No spelling-list questions.`;
}
function enPartOfWs(kid, subject) { const s = schoolOf(kid), sid = folderIdFor(s, subject); return sid && isEnglishF(s.subjects[sid]) ? enFocusOf(s, sid) || "Mixed" : ""; }
const EN_PART_LINE = { Mixed: "Today you practise ALL parts: Reading, Grammar and Writing", Reading: "Today you practise Reading only", Writing: "Today you practise Writing only",
  Grammar: "Today you practise Grammar only", Spelling: "Today you practise your Spelling words" };
function enFocusHtml(s, f) {
  const on = enFocusOf(s, f.id);
  return `<div class="en-focus"><b>Practise:</b><div class="chips">${[["", "Mixed"], ["Reading", "Reading"], ["Writing", "Writing"], ["Grammar", "Grammar"]].map(([k, label]) =>
    `<button class="chip ${on === k ? "on" : ""}" data-enfocus="${safe(f.id)}|${k}" aria-pressed="${on === k}">${label}</button>`).join("")}</div>
    <small>${on ? `Every English worksheet is only ${on} until you choose Mixed again.` : "Each worksheet mixes Reading, Grammar and a short Writing task, with more on the weakest part."}</small></div>`;
}
// 🔤 v343 A kid's own Spelling / Reading / Writing / Grammar / Phonics subject → into English (topics, files, work cards, homework,
// the worksheets on this phone); the old subject is hidden (a parent can show it again). Parent phone only, from autoMatchSoon.
const EN_BITS_RE = /^(spellings?|spelling words|reading|writing|grammar|phonics|handwriting)$/i;
const BIT_PART = name => /spell|phonic/i.test(name) ? "Spelling" : /read/i.test(name) ? "Reading" : /grammar/i.test(name) ? "Grammar" : /writ/i.test(name) ? "Writing" : "";
function mergeEnglishBits() {
  let changed = false;
  for (const kid of Object.keys(data.school || {})) {
    const s = schoolOf(kid), en = subjectList(s).find(isEnglishF);
    if (!en) continue;
    subjectList(s).filter(x => EN_BITS_RE.test(String(x.name || "").trim())).forEach(b => {
      Object.entries(s.curr).forEach(([id, t]) => {
        if (t.sub !== b.id) return;
        const nid = topicIdOf(en.id, t.title), old = s.curr[nid];
        if (old) { old.files = [...new Set([...(old.files || []), ...(t.files || [])])].slice(0, 30); if ((t.added || "") > (old.added || "")) old.added = t.added; }
        else s.curr[nid] = { ...t, sub: en.id, ...(BIT_PART(b.name) ? { en: BIT_PART(b.name) } : {}) };
        delete s.curr[id];
      });
      [...Object.values(s.files || {}), ...Object.values(s.work || {}), ...Object.values(s.tasks || {})].forEach(x => { if (x && sameSubject(x.subject, b.name)) x.subject = en.name; });
      wsOf(kid, b.name).forEach(({ id, ...w }) => aiSave("worksheets", id, { ...w, subject: en.name }));
      s.subjects[b.id].hidden = true;
      changed = true;
    });
  }
  return changed;
}
// 🔀 v343 (Broo2a, point 6): a topic in the WRONG SUBJECT ("Place value with Base 10" under English, from a worksheet made on the wrong
// page) moves by itself to the subject it plainly belongs to, with its worksheet links. Only clear cases: its last part (after ›) has a
// plain word of that subject and (for English) no English word; the kid has that subject. Parent phone only, from autoMatchSoon.
const SUBJ_CLUES = [
  { to: /^(math|maths|mathematics)$/i, re: /\b(place value|digits?|base 10|partition(ing)?|adding|addition|add \d|subtract(ing|ion)?|multipl(y|ication|ying)|divid(e|ing)|division|fractions?|decimals?|numbers? (line|bonds?)|number facts|times tables?|column method|hundreds|tens and ones|equal groups|arrays?|perimeter|right angles?|2-?d shapes?|3-?d shapes?|pictograms?|bar charts?|tally|money|pounds and pence|o'clock|telling the time|measur(e|ing) (length|mass|capacity)|grams|kilograms|millilitres|centimetres)\b/i },
  { to: /^(science)$/i, from: /english|math|spelling/i, re: /\b(rocks?|soils?|fossils?|magnets?|magnetic|forces?|friction|skeletons?|muscles?|nutrition|photosynthesis|plants? (grow|need|parts)|pollination|germinat\w*|shadows?|light sources?|reflect(ion|s)?|states of matter|evaporation|condensation|circuits?|electricity|habitats?|food chains?)\b/i },
  { to: /^(computing|ict|computer science)$/i, re: /\b(computers?|networks?|servers?|switches|routers?|coding|algorithms?|programs?|programming|scratch|internet|e-?safety|online safety)\b/i },
];
function wrongSubjectOf(s, fromSid, t) {
  const from = s.subjects[fromSid], tail = String(t.title || "").split("›").pop();
  if (!from || t.other) return null;
  const c = SUBJ_CLUES.find(c => !c.to.test(from.name.trim()) && (!c.from || c.from.test(from.name)) && c.re.test(tail));
  if (!c || (isEnglishF(from) && enPartOfText(tail))) return null;
  const to = subjectList(s).find(x => c.to.test(x.name.trim()));
  return to && to.id !== fromSid ? to : null;
}
function moveWrongSubjects() {
  let changed = false;
  for (const kid of Object.keys(data.school || {})) {
    const s = schoolOf(kid);
    Object.entries(s.curr || {}).forEach(([id, t]) => {
      const to = s.subjects[t.sub] && wrongSubjectOf(s, t.sub, t);
      if (!to) return;
      const fromName = s.subjects[t.sub].name, nid = topicIdOf(to.id, t.title);
      if (!s.curr[nid]) s.curr[nid] = { ...t, sub: to.id };
      else s.curr[nid].links = { ...(s.curr[nid].links || {}), ...(t.links || {}) };
      delete s.curr[nid].code; delete s.curr[nid].sure; delete s.curr[nid].mby;   // (matched again on the right list)
      delete s.curr[id];
      // its worksheets: when ALL their topics are in the right subject now, the worksheet moves too (so its marks show there)
      Object.keys(t.links || {}).forEach(wid => { const w = aiDocs.worksheets[wid];
        if (w && sameSubject(w.subject, fromName) && wsTopicTitles(w).every(x => { const tail = String(x).split("›").pop(); return SUBJ_CLUES.some(c => c.to.test(to.name.trim()) && c.re.test(tail)); }))
          aiSave("worksheets", wid, { ...w, subject: to.name }); });
      changed = true;
    });
  }
  return changed;
}
// 🔤 v343 (Broo2a): the school's SPELLING WORDS → ONE spelling worksheet on those words, made at upload, and that's it
// (spelling topics are never picked again by the study sessions: sessionSections leaves them out)
async function makeSpellingWs(kid, sid, titles, items) {
  const s = schoolOf(kid), f = s.subjects[sid];
  if (!f) return;
  let files = null;
  try { files = items.some(x => /^data:image\//.test(x.url || "")) ? await aiFilesFor(items) : null; } catch (e) { files = null; }
  const hint = `SPELLING: make ONE spelling worksheet on the school's spelling words (${titles.join("; ")}).`
    + (files ? " The attached file has the words: use exactly those words (every word at least once), in spelling questions: fill the missing letters, pick the right spelling, unscramble, use the word in a sentence." : " Use the words and spelling rule of these topics.");
  const id = await newWorksheet(kid, f.name, titles.slice(0, 4), 10, pickMode(kid, f.name), "spell|" + sid, { part: "Spelling", enPart: "Spelling", hint, ...(files ? { instant: true, files } : {}) }, false);
  if (id) toast("🔤 Spelling worksheet ready, on this week's words!", 4500);
}
// 📝 v343 (Broo2a): a test / revision / "look back" with NO real topic named ("Revise what we learned in the past two weeks",
// "End of Unit assessment") is an "Other school item", never counted. A test that names its topic ("Fossils test") still counts.
const REVIEW_RE = /\b(assessments?|tests?|quiz(zes)?|exams?|revis(e|ing|ion)|review(ing)?|recap|looking back|look back|check-?in|end[- ]of[- ](the )?(unit|term|topic)|unit check|assessment)\b/i;
const REVIEW_FILL = new Set(["assessment", "assessments", "test", "tests", "quiz", "quizzes", "exam", "exams", "revise", "revising", "revision", "review", "reviewing", "recap",
  "looking", "look", "back", "check", "checkin", "in", "end", "of", "the", "unit", "term", "topic", "topics", "what", "we", "learned", "learnt", "learning", "from", "past", "last",
  "two", "2", "three", "3", "week", "weeks", "finishing", "finish", "complete", "completing", "start", "starting", "our", "part", "parts", "and", "a", "an", "on", "for", "to",
  "this", "that", "your", "you", "have", "has", "show", "so", "far", "lessons", "lesson", "work", "all", "about", "it", "at", "over", "weve", "ve", "s", "everything"]);
const isReviewOnly = title => REVIEW_RE.test(String(title || "")) && !lowerT(title).replace(/[^a-z0-9\s-]/g, " ").split(/[\s-]+/).filter(w => w && !REVIEW_FILL.has(w)).length;

// ---------- 📚 The topics card: ☐ tick · 🚦 dot · the title (parents: date · worksheets · last score; tap → its history) ----------
// 📌 v161 LEFT BEHIND: the class moved on to another unit, but these school topics never got a worksheet.
// The unit = "Big topic ›" in its name, or the official topic it matches. The class's unit now = the unit of the newest topic.
// (a topic with no unit: left behind when it's 14+ days older than the newest topic)
function leftBehind(kid, s, f, all) {
  const m = mapOf(s, f.id), unitOf = t => topicUnitOf(t.title) || (m && m.list.length ? (((x => x && (x.unit || x.title))(curMatchOf(kid, f.id, t.title))) || "") : "");
  const newest = [...all].sort((a, b) => (b.added || "").localeCompare(a.added || ""))[0];
  if (!newest) return { unit: "", list: [] };
  const nowUnit = unitOf(newest), nowDate = newest.added || todayYmd();
  const old = t => { if (!t.added) return false; const d = (fromYmd(nowDate) - fromYmd(t.added)) / 864e5; return d >= 14; };
  const list = all.filter(t => !t.info.list.length && t.id !== newest.id && (nowUnit && unitOf(t) ? lowerT(unitOf(t)) !== lowerT(nowUnit) : old(t)));
  return { unit: nowUnit, list };
}
function leftBehindHtml(kid, s, f, all) {
  const lb = leftBehind(kid, s, f, all);
  if (!lb.list.length) return "";
  const ids = lb.list.slice(0, 4).map(t => t.id).join(",");
  return `<div class="card st-left"><h3>📌 Left behind <span class="wsg-n">${lb.list.length}</span></h3>
    <p class="hint">${lb.unit ? `The class is on <b>${safe(lb.unit)}</b> now, but` : "These are older, and"} these topics never had a worksheet:</p>
    <ul>${lb.list.map(t => `<li>${statusDot(t.st)} <b>${safe(t.title)}</b>${t.added ? ` <small>added ${dayMon(t.added)}</small>` : ""}</li>`).join("")}</ul>
    <div class="btnrow"><button class="primary" data-stleft="${safe(ids)}" data-aiwait="stmake">✏️ Practise ${lb.list.length > 4 ? "4 of them" : lb.list.length === 1 ? "it" : "them"}</button></div></div>`;
}
function topicsCardHtml(s, f, parent) {
  const every = topicRows(schoolKid, s, f), all = every.filter(t => !isWsTopic(t)), practice = every.filter(isWsTopic);   // (🏫 v343 school topics · worksheet practice apart)
  stPick = stPick.filter(id => every.some(t => t.id === id));
  const shown = parent && stFilter !== "all" ? all.filter(t => t.st === stFilter) : all;
  const count = k => all.filter(t => t.st === k).length;
  const rowHtml = t => {
    const on = stPick.includes(t.id), n = t.info.list.length, last = t.info.results[t.info.results.length - 1];
    const meta = [t.added ? `Added ${dayMon(t.added)}` : "", t.from ? `from “${t.from}”` : "", t.src === "ws" ? "" : parent && topicOffCurr(s, f.id, t.title) ? "⚠️ not in the curriculum" : "", n ? `${n} ${n === 1 ? "worksheet" : "worksheets"}` : "", last ? `last ${last.pct}%` : ""].filter(Boolean).join(" · ");
    return `<li class="st-topic ${on ? "on" : ""}"><label class="st-tick"><input type="checkbox" data-sttick="${safe(t.id)}" ${on ? "checked" : ""} aria-label="Pick ${safe(t.title)}"></label>
      ${statusDot(t.st)}${parent ? `<button class="st-name" data-sthist="${safe(t.id)}" aria-expanded="${stOpen === t.id}"><b>${safe(topicShort(t.title))}</b>${meta ? `<small>${safe(meta)}</small>` : ""}</button>`
        : `<span class="st-name"><b>${safe(topicShort(t.title))}</b></span>`}
      ${parent && stOpen === t.id ? topicHistoryHtml(t) : ""}</li>`;
  }, rows = shown.map(rowHtml).join("");
  // 🌍 v154: with the official list, the topics go under its BIG unit titles (each unit folds open); the rest under "Other topics"
  const m = mapOf(s, f.id);
  const unitsFor = shown => { const units = [];
  let unitsHtml = "";
  // 📚 v157 no official list: the topics named "Big topic › small topic" go under their big topic (each folds open)
  if (!(m && m.list.length) && shown.some(t => topicUnitOf(t.title))) {
    const groups = [];
    shown.forEach(t => { const u = topicUnitOf(t.title) || ""; let g = groups.find(x => lowerT(x.unit) === lowerT(u)); if (!g) groups.push(g = { unit: u, list: [] }); g.list.push(t); });
    groups.sort((a, b) => (!a.unit) - (!b.unit) || a.unit.localeCompare(b.unit));
    unitsHtml = groups.map(g => { const res = g.list.filter(t => t.info.results.length), avg = res.length ? meanPct(res.map(t => meanPct(t.info.results.slice(-3).map(x => x.pct)))) : null;
      const st = res.length ? (g.list.some(t => t.st === "needs") ? "needs" : g.list.every(t => t.st === "mastered") ? "mastered" : "practising") : "new";
      return `<details class="st-unit ${g.unit ? "" : "other"}" ${g.list.some(t => stPick.includes(t.id) || stOpen === t.id) || groups.length === 1 ? "open" : ""}><summary>${statusDot(st)}
        <span class="st-unit-t"><b>${safe(g.unit || "Other topics")}</b><small>${g.list.length} ${g.list.length === 1 ? "topic" : "topics"}${avg != null ? ` · ${avg}%` : ""}</small></span></summary>
        <ul class="st-list">${g.list.map(rowHtml).join("")}</ul></details>`; }).join("");
  }
  if (m && m.list.length && shown.length) {
    const unitsOf = m.units || m.list;   // (📖 v273 an official list: its topics go under their units)
    shown.forEach(t => { const hit = curMatchOf(schoolKid, f.id, t.title) || null, u = hit && m.units ? m.units.find(x => x.title === hit.unit) || null : hit;
      let g = units.find(x => x.unit === u); if (!g) units.push(g = { unit: u, list: [] }); g.list.push(t); });
    const at = g => g.unit ? unitsOf.indexOf(g.unit) : 999;   // (in the curriculum's order; "Other topics" last)
    units.sort((a, b) => at(a) - at(b));
    unitsHtml = units.map(g => { const res = g.list.filter(t => t.info.results.length), avg = res.length ? meanPct(res.map(t => meanPct(t.info.results.slice(-3).map(x => x.pct)))) : null;
      const st = res.length ? (g.list.some(t => t.st === "needs") ? "needs" : g.list.every(t => t.st === "mastered") ? "mastered" : "practising") : "new";
      return `<details class="st-unit ${g.unit ? "" : "other"}" ${g.list.some(t => stPick.includes(t.id) || stOpen === t.id) ? "open" : ""}><summary>${statusDot(st)}
        <span class="st-unit-t"><b>${safe(g.unit ? g.unit.title : "Other topics")}</b><small>${g.list.length} ${g.list.length === 1 ? "topic" : "topics"}${avg != null ? ` · ${avg}%` : ""}${
          g.unit ? g.unit.term ? ` · ${safe(g.unit.term)}` : "" : ` · not in ${mapOf(s, f.id) && mapOf(s, f.id).official ? "the official curriculum" : "this year's topics"}`}</small></span></summary>
        <ul class="st-list">${g.list.map(rowHtml).join("")}</ul></details>`; }).join("");
  }
  return unitsHtml; };
  // 🔤 v343 (Broo2a): English in 4 parts (Reading, Writing, Grammar, Spelling), each with its units inside
  const unitsHtml = isEnglishF(f) && shown.length ? enPartsHtml(schoolKid, f, shown, list => unitsFor(list) || `<ul class="st-list">${list.map(rowHtml).join("")}</ul>`) : unitsFor(shown);
  const cmpBtn = `<div class="btnrow st-cmp-row"><button class="pill ${stCmp ? "on" : ""}" data-stcmp aria-pressed="${stCmp}">📊 ${stCmp ? "Back to my topics" : mapOf(s, f.id) && mapOf(s, f.id).official ? "Compare with the official curriculum" : "Compare with this year's topics"}</button></div>`;
  if (stCmp) return cmpBtn + compareHtml(schoolKid, s, f, parent);
  return `${cmpBtn}${parent && isEnglishF(f) ? enFocusHtml(s, f) : ""}${parent ? offCurrHtml(schoolKid, s, f, all) : ""}${leftBehindHtml(schoolKid, s, f, all)}<div class="card bd-card st-card"><h2>📚 ${parent ? "Topics" : "My topics"}</h2>
    ${parent && all.length ? `<div class="chips st-filters">${ST_FILTERS.map(([k, label]) => `<button class="chip ${stFilter === k ? "on" : ""}" data-stfilter="${k}" aria-pressed="${stFilter === k}">${label}${k === "all" ? "" : ` (${count(k)})`}</button>`).join("")}</div>` : ""}
    ${parent && all.length && !(m && m.list.length) && !unitsHtml ? `<p class="hint st-nounits">📖 Tip: open 📖 This year's topics and get the official list: then these are grouped into big units.</p>` : ""}
    ${all.length ? `${unitsHtml ? `<div class="st-units">${unitsHtml}</div>` : `<ul class="st-list">${rows || `<li class="sc-empty">No topics here.</li>`}</ul>`}
      <p class="st-legend">⚪ New · 🟡 Practising · 🔴 Needs work · 🟢 Mastered</p>
      <div class="btnrow"><button class="primary st-make ${stPick.length ? "" : "off"}" data-stmake data-aiwait="stmake" aria-disabled="${!stPick.length}">✏️ Make a worksheet${stPick.length ? ` (${stPick.length})` : ""}</button>${
        parent && stPick.length ? `<button class="danger-text" data-stdelpick>🗑 Delete (${stPick.length})</button>` : ""}</div>`
      : `<p class="sc-empty">📂 No topics yet. Tap ⬆️ Upload topic and add a school file (a photo or PDF).</p>`}</div>${practice.length ? `<details class="card bd-card st-card st-practice"><summary><h2>⚡ Practised in ADROS worksheets <span class="wsg-n">${practice.length}</span></h2></summary>
    <p class="hint">Topics from ADROS worksheets, not from school. Their marks still count.</p><ul class="st-list">${practice.map(rowHtml).join("")}</ul></details>` : ""}`;
}
// ---------- 📊 v192 COMPARE: the official curriculum, unit by unit (its small topics = parts), against what the school
// taught (the school topics from newsletters and files) and what the kid practised (worksheets) · tick → ✏️ Make a worksheet ----------
// (an older official list without parts: each unit is one row; parents can get it again with the small topics)
// A school topic = this small topic? Same title, or most of their words match, NOT counting the unit's own words
// ("Adding fractions" ≠ "Equivalent fractions" in the unit "Fractions": only "fractions" is shared)
function partSame(a, b, unit) {
  if (sameTopicTitle(a, b)) return true;
  if (isPlacementTitle(a) || isPlacementTitle(b)) return false;
  const U = new Set(topicWords(unit || "").map(curRoot).map(curStem)), w = t => [...new Set(topicWords(t).map(curRoot).filter(x => x.length > 2).map(curStem))].filter(x => !U.has(x));
  const A = w(a), B = new Set(w(b));
  if (!A.length || !B.size) return false;
  const both = A.filter(x => B.has(x)).length;
  return both >= 1 && both / Math.max(A.length, B.size) >= 0.6;
}
function compareRows(kid, s, f) {
  const m = mapOf(s, f.id), rows = topicRows(kid, s, f), used = new Set();
  // 🧭 v282 an official list: each school topic counts for ITS official topic (code, a parent's pick, else word matching) = the same as everywhere else
  const hitOf = m.official ? new Map(rows.map(r => [r.id, officialHit(s, m, r)])) : null;
  const units = (m.units || m.list).map(u => {
    const parts = (u.parts && u.parts.length ? u.parts : [u.title]).map(p => {
      const mine = rows.filter(r => hitOf ? (h => !!h && h.title === p && h.unit === u.title)(hitOf.get(r.id)) : partSame(r.title, p, u.parts && u.parts.length ? u.title : "")); mine.forEach(r => used.add(r.id));
      const school = mine.filter(r => !isWsTopic(r));   // (🏫 v343 only real school topics say "taught")
      const direct = topicInfo(kid, f, p), ws = new Map();
      [...mine.map(r => r.info), direct].forEach(i => i.list.forEach(w => ws.set(w.id, w)));
      const res = new Map(); [...mine.flatMap(r => r.info.results), ...direct.results].forEach(r => res.set(r.ws + "|" + r.date, r));
      const results = [...res.values()].sort((a, b) => a.date.localeCompare(b.date));
      const st = topicStatus({ list: [...ws.values()], results });
      return { title: p, taught: school.length > 0, when: school.map(r => r.added).filter(Boolean).sort()[0] || "", n: ws.size, st, results };
    });
    return { title: u.title, term: u.term, now: u.now, parts };
  });
  // (a school topic named like the whole unit: the unit has started, its untaught small topics show 🟡)
  units.forEach(u => { const hit = rows.filter(r => !used.has(r.id) && !isWsTopic(r) && !(hitOf && hitOf.get(r.id) === null && r.sure) && sameTopicTitle(r.title, u.title)); if (!hit.length) return; hit.forEach(r => used.add(r.id)); u.parts.forEach(p => { if (!p.taught) p.unitTaught = true; }); });
  return { units, extra: rows.filter(r => !used.has(r.id) && !isWsTopic(r)) };
}
// 🎨 v321 (Broo2a, 16 Dec): ONE simple page for kids AND parents (the old unit table is gone), 3 parts:
// 1 school topics with no marked worksheet yet (Practise) · 2 school topics practised (the mark) · 3 your school vs the curriculum (✅ / ➖)
let cmpAll = false;   // (part 3: all the curriculum topics showing, else the first 8)
function compareHtml(kid, s, f, parent) {
  const m = mapOf(s, f.id), u = userById(kid), who = safe(kidNameOf(kid));
  const every = topicRows(kid, s, f), rows = every.filter(t => !isWsTopic(t) && !t.other && !isReviewOnly(t.title)), pctOf = t => meanPct(t.info.results.slice(-3).map(x => x.pct));
  const practice = every.filter(t => isWsTopic(t) && t.info.results.length).sort((a, b) => pctOf(b) - pctOf(a));
  const todo = rows.filter(t => !t.info.results.length), done = rows.filter(t => t.info.results.length).sort((a, b) => pctOf(b) - pctOf(a));
  const say = !rows.length ? (parent ? `No school topics for ${who} yet.` : "No school topics yet.")
    : `${parent ? `${who} practised` : "You practised"} ${done.length} school ${done.length === 1 ? "topic" : "topics"}!${todo.length ? `<br>${todo.length} ${todo.length === 1 ? "is" : "are"} waiting ${parent ? "" : "for you "}👇` : " 🎉"}`;
  const pic = charPic(u, todo.length ? "point" : "proud") || charPic(u);
  const hero = `<div class="tc1-say">${pic ? `<img src="${pic}" alt="">` : letterFace(u)}<p>${say}</p></div>`;
  const sec = (cls, title, n, sub, body) => `<div class="tc1-sec ${cls}"><h3>${title}<span class="tc1-n">${n}</span></h3>${sub ? `<p class="tc1-sub">${sub}</p>` : ""}${body}</div>`;
  const row = (t, right) => `<div class="tc1-row"><b>${safe(topicShort(t.title))}</b>${right}</div>`;
  const part1 = todo.length ? sec("todo", parent ? `${who} didn't practise these yet` : "You didn't practise these yet", todo.length,
      `${parent ? `${who}'s` : "Your"} school gave these. Try a worksheet!`,
      todo.map(t => row(t, `<button class="tc1-go" data-stleft="${safe(t.id)}" data-aiwait="stmake">Practise</button>`)).join("")) : "";
  const pcl = p => p >= 80 ? "g" : p >= 60 ? "o" : "r";
  const part2 = done.length ? sec("done", parent ? `${who} practised these` : "You practised these", done.length, "The mark on each school topic",
      done.map(t => { const p = pctOf(t); return row(t, `<span class="tc1-pct ${pcl(p)}">${p}%</span>`); }).join("")) : "";
  const part2b = practice.length ? sec("done ws", "Practised in ADROS worksheets", practice.length, "Extra practice from ADROS worksheets (not from school)",
      practice.map(t => { const p = pctOf(t); return row(t, `<span class="tc1-pct ${pcl(p)}">${p}%</span>`); }).join("")) : "";
  // Part 3: the curriculum (official list, or this year's list the AI made: 🤖 v319 never call that one "official")
  let part3;
  if (!m || !m.list.length) part3 = sec("cmp", "Your school vs the curriculum", "", "",
      `<p class="tc1-sub">First we need this year's ${safe(f.name)} topics for ${who}'s year.</p>${parent ? `<button class="tc1-big" data-stmapload="${safe(f.id)}" data-aiwait="map|${safe(f.id)}">${mapErr[kid + "|" + f.id] ? "🔁 Try again" : "📖 Get this year's topics"}</button>${mapErrHtml(kid, f.id)}`
        : `<p class="tc1-sub">🙋 Ask Mum or Dad to get them.</p>`}`);
  else {
    const off = !!m.official, cur = curriculumOf(kid), all = compareRows(kid, s, f).units.flatMap(x => x.parts);
    const inS = all.filter(p => p.taught).length, pc = all.length ? Math.round(inS / all.length * 100) : 0, shown = cmpAll ? all : all.slice(0, 8);
    const name = off && cur ? cur : "this year's topics";
    const noParts = !off && m.list.every(x => !(x.parts && x.parts.length));
    part3 = sec("cmp", `${parent ? `${who}'s school` : "Your school"} vs ${safe(name)}`, `${inS} of ${all.length}`, "",
      `${off ? `<span class="tc1-cur">${safe([cur, gradeOf(kid), f.name].filter(Boolean).join(" · "))}</span>` : `<span class="cv9-aitag">🤖 Made by AI</span>`}
      <p class="tc1-sub">${parent ? `${who}'s school` : "Your school"} gave ${inS} of the ${all.length} ${off ? "official topics" : "topics"} so far</p>
      <div class="tc1-bar" role="img" aria-label="${pc}% in school"><i style="width:${Math.max(pc, inS ? 3 : 0)}%"></i></div>
      ${shown.map(p => row(p, p.taught ? `<span class="tc1-tag in">✅ ${parent ? "In school" : "In your school"}</span>`
        : `<span class="tc1-r"><span class="tc1-tag out">➖ Not yet</span><button class="tc1-go" data-cmppr="${safe(f.id)}|${safe(encodeURIComponent(p.title))}" data-aiwait="cmppr|${safe(p.title)}">Practise</button></span>`)).join("")}
      ${all.length > 8 ? `<button class="tc1-more" data-cmpall>${cmpAll ? "Show less ‹" : `Show all ${all.length} ›`}</button>` : ""}
      ${noParts && parent ? `<p class="tc1-sub">This list only has the big units. <button class="linkbtn" data-stmapload="${safe(f.id)}" data-aiwait="map|${safe(f.id)}">🔄 Get the small topics of each unit</button></p>` : ""}
      ${off && parent ? matchOldHtml(kid, f) : ""}`);
  }
  return `<div class="tc1">${hero}${part1}${part2}${part2b}${part3}</div>`;
}
// ✏️ v321 Practise a curriculum topic the school hasn't given yet: it starts easy, with a one-line explanation first
async function cmpPractise(kid, sid, title) {
  const f = schoolOf(kid).subjects[sid];
  if (!f) return;
  const id = await newWorksheet(kid, f.name, [title], 10, pickMode(kid, f.name), "cmppr|" + title,
    { part: title, hint: `Not taught at school yet: ${title}. Start very easy, explain the idea in one line before the first question, then step up slowly.` }, true);
  if (id) toast("✨ Your worksheet is ready! 🖨️ Print or 📄 PDF.", 3500);
}
// 👨‍👩‍👧 A topic's history: each worksheet, its date, score and 🎯 weak points
function topicHistoryHtml(t) {
  const list = t.info.list;
  return `<div class="st-hist">${list.length ? `<ul>${list.map(w => { const pct = w.check ? topicPctIn(w, t.title) : null, weak = w.check ? w.check.weak_points || [] : [];
      return `<li><button class="linkbtn" data-aiopen="worksheet|${safe(w.id)}">📝 ${safe(w.title)}</button>
        <small>${dayMon(w.date)} · ${pct != null ? `${pct}%` : safe(w.status)}</small>${weak.length ? `<small class="st-weak">🎯 ${safe(weak.join(", "))}</small>` : ""}</li>`; }).join("")}</ul>`
    : `<p class="hint">No worksheets on this topic yet.</p>`}${t.note ? `<p class="hint">${safe(t.note)}</p>` : ""}${t.sum ? `<p class="hint st-sum">📄 <b>From the school file:</b> ${safe(t.sum)}</p>` : ""}${
      stuckSkipped(schoolKid, t.sub, t.title) ? `<p class="hint">⏭ Skipped for now (not in sessions). <button class="linkbtn" data-stuckback="${safe(schoolKid)}|${safe(t.sub)}|${safe(encodeURIComponent(t.title))}">↩ Bring it back</button></p>` : ""}${t.files.length ? `<p class="hint">📂 ${t.files.length} school ${t.files.length === 1 ? "file" : "files"}</p>` : ""}
    <div class="btnrow"><button class="danger-text" data-stdel="${safe(t.id)}">🗑 Delete this topic</button></div></div>`;
}
// ⚠️ v205: is a school topic NOT in the kid's official curriculum? (no official list yet: we can't tell → false)
// It matches a unit's title (curSame) or one of its small topics (partSame)
function topicOffCurr(s, sid, title) {
  const m = mapOf(s, sid);
  if (!m || !m.list.length) return false;
  if (m.official) { const row = topicsOf(s, sid).find(x => x.title === title), fix = codeFixOf(s, title);   // (📖 v274 by code)
    if (fix != null || (row && (row.other || row.code || row.sure === "clear"))) return false;
    if (row && row.sure) return true; }
  return !m.list.some(u => curLoose(title, u.title) || (u.full && curLoose(title, u.full)) || (u.parts || []).some(p => curLoose(title, p) || partSame(title, p, u.title)));
}
// ⚠️ The parents' warning on 📚 Topics: the uploaded topics that are not in the curriculum (☑ Tick them → 🗑 Delete)
function offCurrHtml(kid, s, f, all) {
  const off = all.filter(t => t.src !== "ws" && topicOffCurr(s, f.id, t.title));
  if (!off.length) return "";
  return `<div class="card st-off" role="status"><h3>⚠️ Not in ${safe(kidNameOf(kid))}'s curriculum <span class="wsg-n">${off.length}</span></h3>
    <p class="hint">These uploaded topics are not in the official ${safe(f.name)} curriculum${gradeOf(kid) ? ` for ${safe(gradeOf(kid))}` : ""}. Wrong file, or the wrong kid? You can delete them.</p>
    <ul>${off.map(t => `<li><b>${safe(t.title)}</b>${t.added ? ` <small>added ${dayMon(t.added)}</small>` : ""}</li>`).join("")}</ul>
    <div class="btnrow"><button class="pill" data-stoffpick="${safe(off.map(t => t.id).join(","))}">☑ Tick them</button></div></div>`;
}
// 🗑 v205: a parent deletes school topics (uploaded by mistake). Their worksheets stay; a worksheet doesn't bring the topic back.
async function deleteTopics(ids) {
  if (!isParentId(me)) return;
  const s = schoolFor(schoolKid), list = ids.filter(id => s.curr[id]);
  if (!list.length) return;
  const names = list.map(id => s.curr[id].title);
  if (!await askSure(list.length === 1 ? `Delete the topic “${names[0]}”?\n\nIts worksheets stay.` : `Delete these ${list.length} topics?\n\n${names.join("\n")}\n\nTheir worksheets stay.`)) return;
  list.forEach(id => { delete s.curr[id]; });
  s.currGone = [...new Set([...(s.currGone || []), ...list])].slice(-300);
  stPick = stPick.filter(id => !list.includes(id));
  if (list.includes(stOpen)) stOpen = null;
  writeData();
  render();
  toast(`🗑️ ${list.length === 1 ? "Topic deleted" : `${list.length} topics deleted`}`);
}
// ✏️ Make a worksheet on the ticked topics (one section a topic; focus = their weak skills)
async function makeFromTopics() {
  const s = schoolOf(schoolKid), f = s.subjects[schoolSubject] && { id: schoolSubject, ...s.subjects[schoolSubject] };
  if (!f) return;
  if (!stPick.length) return toast("📌 Select at least one topic first.", 2500);
  const items = topicRows(schoolKid, s, f).filter(t => stPick.includes(t.id));
  const sections = items.length > 1 ? items.map(t => ({ topic: t.title, minutes: Math.max(5, Math.round(30 / items.length)), focus: topicWeak(t.info), kind: KIND_OF[t.st] })) : [];
  const focus = [...new Set(items.flatMap(t => topicWeak(t.info)))].slice(0, 3);
  const id = await newWorksheet(schoolKid, f.name, items.map(t => t.title), 10, pickMode(schoolKid, f.name), "stmake",
                                { part: items[0].title, ...(focus.length ? { focus } : {}), ...(sections.length ? { sections } : {}) }, true);
  if (id) { stPick = []; toast("✨ Your worksheet is ready! 🖨️ Print or 📄 PDF.", 3500); }
}

// ---------- 📚 Study sessions: the sections (📚 Start session, ➕ More questions) ----------
// The worksheets made for a session, oldest first
const sessionWsIds = key => Object.entries(aiDocs.worksheets).filter(([, w]) => w.session === key)
  .sort((a, b) => String(a[1].at || "").localeCompare(String(b[1].at || ""))).map(([id]) => id);
// The session's sections for `minutes`: 🔴 needs work ≈ 50 % (weakest first, their weak skills as focus) → ⚪ never practised ≈ 25 %
// (newest first) → 🟡 practising ≈ 20 % → 🟢 a quick review ≈ 7 % (only every 3rd session of the subject). Empty groups share their time.
// All 🟢: the newest topics + a small 🚀 challenge. Only 1 topic: the whole session on it, mixed difficulty.
function sessionSections(kid, s, f, minutes) {
  const every = topicRows(kid, s, f), noSpell = isEnglishF(f) ? every.filter(t => enPartOf(kid, f, t) !== "Spelling") : every;   // (🔤 v343 spelling: one worksheet at upload only)
  const focus = enFocusOf(s, f.id), inFocus = focus ? noSpell.filter(t => enPartOf(kid, f, t) === focus) : [];
  if (focus && !inFocus.length) return [{ topic: focus, minutes, focus: [], kind: "practising" }];   // (no school topic in that part yet)
  const all = focus ? inFocus : noSpell.length ? noSpell : every, kept = all.filter(t => !stuckSkipped(kid, f.id, t.title)), rows = kept.length ? kept : all;   // (⏭ not the skipped ones)
  const avg = t => { const r = t.info.results.slice(-3).map(x => x.pct); return r.length ? meanPct(r) : 100; };
  if (rows.length === 1) return [{ topic: rows[0].title, minutes, focus: topicWeak(rows[0].info), kind: rows[0].st === "needs" ? "needs_work" : "practising" }];
  // (📚 v179: never-practised topics one after the other in the school's order: the oldest first, then their place in the file)
  const byOrder = (a, b) => (a.added || "").localeCompare(b.added || "") || (a.ord ?? 999) - (b.ord ?? 999);
  const g = { needs: rows.filter(t => t.st === "needs").sort((a, b) => avg(a) - avg(b)), new: rows.filter(t => t.st === "new").sort(byOrder),
              practising: rows.filter(t => t.st === "practising").sort((a, b) => avg(a) - avg(b)), mastered: rows.filter(t => t.st === "mastered") };
  if (!g.needs.length && !g.new.length && !g.practising.length) {   // all 🟢
    const a = g.mastered[0], b = g.mastered[1] || a, main = Math.max(5, Math.round(minutes * 0.75));
    return [{ topic: a.title, minutes: main, focus: [], kind: "practising" }, { topic: b.title, minutes: Math.max(5, minutes - main), focus: [], kind: "challenge" }];
  }
  // 🏫 v191 (Broo2a) study follows school: this week's newsletter topics come first (not 🟢 yet), then last week's 🔴 ones;
  //   a test on this subject in the next 3 days: its topics first. They take about half the session (a test: most of it).
  const today = todayYmd(), wk = s.week && s.week.start <= today && today <= s.week.end ? s.week.start : mondayOf(new Date());
  const test = testsAhead(kid, 3).find(t => t.f.id === f.id), tTopics = test ? testTopics(s, f, test.date) : [];
  const schoolNow = rows.filter(t => (test ? tTopics.some(x => sameTopicTitle(x, t.title)) : t.added === wk && t.st !== "mastered") || (!test && t.added === addDaysYmd(wk, -7) && t.st === "needs"));
  if (schoolNow.length) {
    const share = test ? 0.7 : 0.5, gm = Math.round(minutes * share), n = Math.max(1, Math.min(3, schoolNow.length, Math.floor(gm / 5)));
    const first = schoolNow.sort((a, b) => (b.added || "").localeCompare(a.added || "") || avg(a) - avg(b)).slice(0, n)
      .map(t => ({ topic: t.title, minutes: Math.max(5, Math.round(gm / n)), focus: t.st === "needs" ? topicWeak(t.info) : [], kind: test ? "review" : t.st === "needs" ? "needs_work" : "practising" }));
    Object.keys(g).forEach(k => { g[k] = g[k].filter(t => !first.some(x => x.topic === t.title)); });
    minutes = Math.max(5, minutes - gm);
    if (!g.needs.length && !g.new.length && !g.practising.length && !g.mastered.length) return first;
    return [...first, ...restSections(kid, f, g, minutes)].slice(0, 6);
  }
  return restSections(kid, f, g, minutes);
}
function restSections(kid, f, g, minutes) {
  if (!g.needs.length && !g.new.length && !g.practising.length) {
    const a = g.mastered[0]; if (!a) return [];
    return [{ topic: a.title, minutes, focus: [], kind: "practising" }];
  }
  const review = wsOf(kid, f.name).filter(w => w.session).length % 3 === 2;   // (every 3rd session of this subject)
  const plan = [["needs", 0.5, 2], ["new", 0.25, 2], ["practising", 0.2, 2], ...(review ? [["mastered", 0.07, 1]] : [])].filter(([k]) => g[k].length);
  const total = plan.reduce((n, p) => n + p[1], 0), out = [];
  plan.forEach(([k, w, most]) => {
    const gm = Math.round(minutes * w / total), n = Math.max(1, Math.min(most, g[k].length, Math.floor(gm / 5)));
    g[k].slice(0, n).forEach(t => out.push({ topic: t.title, minutes: Math.max(5, Math.round(gm / n)), focus: k === "needs" ? topicWeak(t.info) : [], kind: KIND_OF[k] }));
  });
  return out.slice(0, 6);
}
// 📚 Start session (calendar or 📚 STUDY; no upload): a worksheet that fills the session (or the minutes left), in sections
async function startSession(key) {
  const x = sessionByKey(key);
  if (!x) return toast("This session isn't in this week's plan any more.", 3000);
  if (kidLockedOut(x.person)) return lockedToast(x.person);
  if (sessionNotYet(x)) return sessionNotYetToast(x);   // ⏰ only once its time has come
  if (x.needsPick) return askSessionSubject(x);   // 📚 several subjects and none picked yet: "Which subject today?" first
  const s = schoolOf(x.person), sid = x.subjectId && s.subjects[x.subjectId] ? x.subjectId : folderIdFor(s, x.subject);
  if (!sid) return toast(`📘 Pick a subject for “${x.act.name}” in ✏️ Add activities first.`, 4000);
  const f = { id: sid, ...s.subjects[sid] };
  openSchool(x.person);
  goSchool("subject", sid, "");
  const made = sessionWsIds(key);
  if (made.length) return openAiDoc("worksheet", made[made.length - 1]);   // (made already: open it)
  if (!topicsOf(s, sid).length) {
    if (await askSure(`📂 Upload a file for ${f.name} first, so I know what you're learning.\n\nUpload now?`)) openUpload(sid);
    return;
  }
  const now = dubaiMinutes(), live = x.date === todayYmd() && x.start <= now && now < x.end, minutes = Math.max(5, live ? x.end - now : x.minutes);
  const sections = sessionSections(x.person, s, f, minutes);
  await newWorksheet(x.person, f.name, [...new Set(sections.map(y => y.topic))], 10, pickMode(x.person, f.name), "session|" + key,
                     { session: key, minutes, sections, part: sections[0].topic }, true);
}
// ➕ More questions (the session hasn't ended; after the answers are uploaded or 🙋 I'm done): the minutes left, nothing repeated
async function moreQuestions(key) {
  const x = sessionByKey(key);
  if (!x || x.ended) return toast("⏰ This session has ended. Well done! 🌟", 3000);
  const s = schoolOf(x.person), sid = x.subjectId && s.subjects[x.subjectId] ? x.subjectId : folderIdFor(s, x.subject);
  if (!sid) return;
  const f = { id: sid, ...s.subjects[sid] }, now = dubaiMinutes(), minutes = Math.max(5, x.date === todayYmd() && x.start <= now ? x.end - now : x.minutes);
  const ids = sessionWsIds(key), avoid = ids.flatMap(id => aiDocs.worksheets[id].questions.map(q => q.prompt)).slice(-80);
  const sections = topicsOf(s, sid).length ? sessionSections(x.person, s, f, minutes) : [];
  const last = aiDocs.worksheets[ids[ids.length - 1]] || {};
  await newWorksheet(x.person, f.name, sections.length ? [...new Set(sections.map(y => y.topic))] : last.topics || [f.name], 10, pickMode(x.person, f.name),
                     "more|" + key, { session: key, minutes, avoid, ...(sections.length ? { sections, part: sections[0].topic } : { part: last.part || f.name }) }, true);
}
// 🙋 I'm done (then ➕ More questions shows while the session lasts)
function sessionDone(wsId) {
  const w = aiDocs.worksheets[wsId];
  if (!w || (isKidDevice() && w.kid !== kidDeviceId())) return;
  aiSave("worksheets", wsId, { ...w, done: true });
  render();
}

// ---------- ⬆️ Upload: 📚 Add to curriculum (kept in 📂 Files → 🤖 its topics, ticked) · ⚡ Instant worksheet (the file isn't kept) ----------
// From a subject: both; from the School home: 📚 for all the kid's subjects (a newsletter, a school review …)
let aw = null;   // { kid, sid ("" = all subjects), kind: "curr" | "instant" | null, items: [{ id (kept file) or null, name, kind, url, size }], result, err }
function openUpload(sid) {
  if (!schoolKid || !exists(me)) return;
  const s = schoolOf(schoolKid), home = !sid || !s.subjects[sid];
  aw = { kid: schoolKid, sid: home ? "" : sid, kind: home ? "curr" : null, items: [], result: null, err: aiReady() ? "" : `🔌 ${AI_OFF}.` };
  $("aiWorkModal").hidden = false;
  drawUpload();
}
const img3d = (n, cls) => h("img", { class: "i3d" + (cls ? " " + cls : ""), src: `icons/3d/${n}.png`, alt: "" });   // (🎨 v274 a clay picture as a node)
function closeWork() { $("aiWorkModal").hidden = true; aw = null; }   // (📚 files kept already stay in 📂 Files)
function drawUpload() {
  if (!aw) return;
  const s = schoolOf(aw.kid), f = aw.sid && s.subjects[aw.sid], body = [];
  // 🎨 v274 (Broo2a): the School design: clay pictures, Fredoka headings, white rounded cards, one big green button
  $("aiWorkModal").classList.add("aw9");
  $("awTitle").replaceChildren(img3d(f ? subjectIcon3d(f.name) : "t-upload", "aw9-ic"), h("span", { class: "aw9-t" }, h("b", null, "Upload topic"),
    h("small", null, [f && f.name, kidNameOf(aw.kid)].filter(Boolean).join(" · "))));
  if (!aw.kind) body.push(h("p", { class: "aw9-hint" }, "What is this file for?"),
    h("div", { class: "aw9-kinds" },
      h("button", { type: "button", class: "aw9-kind", data: { awkind: "curr" } }, img3d("k-topics"), h("b", null, "Add to my topics"), h("small", null, "Kept in Files. Its topics are matched to the official list.")),
      h("button", { type: "button", class: "aw9-kind", data: { awkind: "instant" } }, img3d("t-worksheets"), h("b", null, "Instant worksheet"), h("small", null, "A worksheet on it now. The file isn't kept."))),
    h("button", { type: "button", class: "aw9-close", data: { awclose: "" } }, "Close"));
  else if (aw.result) body.push(...curriculumReviewNodes(s));
  else {
    const total = aw.items.reduce((n, x) => n + bytesOf(x.url), 0);
    body.push(h("p", { class: "aw9-hint" }, aw.kind === "instant" ? "Add a photo or PDF of what you're learning. I make a worksheet only about it."
        : f ? `Add the school file (photo, PDF, PowerPoint or Word). I find its ${f.name} topics and match them to the official list.`
        : "Add a newsletter, a school review or school work. I find the topics for every subject, and the school dates."),
      h("button", { type: "button", class: "aw9-drop", data: { awpick: "" } }, img3d("c-plus"), h("b", null, aw.items.length ? "Add more" : "Add photos or PDF"),
        h("small", null, aw.items.length ? `${aw.items.length} ${aw.items.length === 1 ? "file" : "files"} · ${sizeText(total)}` : "Photo, PDF, PowerPoint or Word")),
      aw.items.length ? h("ul", { class: "aw9-files" }, aw.items.map((x, i) => h("li", null, h("span", { class: "aw9-fe" }, FILE_EMOJI[x.kind]),
        h("span", { class: "aw9-fn" }, h("b", null, x.name), h("small", null, sizeText(x.size) + (aw.kind === "instant" ? " · not kept" : x.id ? " · kept in Files" : " · too big to keep: only read now"))),
        h("button", { type: "button", class: "aw9-x", "aria-label": "Remove " + x.name, data: { awdel: i } }, "✕")))) : null,
      h("div", { class: "err" }, aw.err),
      aw.kind === "instant"
        ? h("button", { type: "button", class: "aw9-go", data: { awgo: "", aiwait: "instant" } }, img3d("t-worksheets"), "Make my worksheet")
        : h("button", { type: "button", class: "aw9-go", data: { awgo: "", aiwait: "curriculum" } }, img3d("k-topics"), "Find the topics"),
      h("button", { type: "button", class: "aw9-close", data: { awclose: "" } }, "Close"));
  }
  $("awBody").replaceChildren(...body.filter(Boolean));
  showAiWait();
}
// 📷 v343 (Broo2a, point 7): a file's fingerprint (its contents), and the day the SAME file was already kept for this kid
// (older files have no fingerprint: the same name AND size counts as the same photo, e.g. IMG_3863.jpg uploaded twice)
const fileFp = url => hash36(url) + "-" + String(url || "").length.toString(36);
function sameFileIn(s, r, fp) {
  const hit = Object.values(s.files || {}).find(x => x.kind !== "link" && (x.fp ? x.fp === fp : x.name === r.name && x.size === r.size && !/^(image|photo|file)\b/i.test(r.name)));
  return hit ? hit.date || "now" : "";
}
// The chosen files: 📚 kept in 📂 Files (the subject's, or the kid's from the School home); ⚡ only read, never kept
async function addUploadFiles(files) {
  const box = aw;
  if (!box || !box.kind) return;
  const s = schoolFor(box.kid), f = box.sid && s.subjects[box.sid], problems = [];
  box.err = "⏳ Getting the files ready…";
  drawUpload();
  let kept = 0;
  const twice = [];   // (📷 v343 Broo2a point 7: the same photo uploaded again is skipped)
  for (const file of files) {
    const { r, keep, problem } = await readForAi(file);
    if (problem) problems.push(problem);
    if (!r) continue;
    const fp = fileFp(r.url), old = box.items.some(x => x.fp === fp) ? "now" : sameFileIn(s, r, fp);
    if (old) { twice.push(`${r.name}${old === "now" ? "" : ` (${dayMon(old)})`}`); continue; }
    let id = null;
    if (keep && box.kind === "curr") {
      id = newId();
      s.files[id] = { subject: f ? f.name : "", name: r.name, kind: r.kind, size: r.size, date: todayYmd(), by: me, fp };
      storeFileData(id, box.kid, r.url);
      kept++;
    }
    box.items.push({ id, name: r.name, kind: r.kind, url: r.url, size: r.size, fp });
  }
  if (twice.length) problems.push(`📷 Already uploaded, skipped: ${twice.slice(0, 4).join(", ")}${twice.length > 4 ? ` and ${twice.length - 4} more` : ""}.`);
  if (kept) { writeData(); render(); }
  if (aw !== box) return;
  const total = box.items.reduce((n, x) => n + bytesOf(x.url), 0);
  box.err = problems.length ? problems.join(" ") : total > AI_MAX ? tooBigText(total) : "";
  drawUpload();
}
function removeUploadFile(i) {
  const x = aw && aw.items[i];
  if (!x) return;
  const s = schoolFor(aw.kid), f = x.id && s.files[x.id];
  if (f && canChange(f)) { deleteFileData(x.id); delete s.files[x.id]; writeData(); render(); }
  aw.items.splice(i, 1);
  aw.err = "";
  drawUpload();
}
async function uploadFilesForAi(box) {
  const total = box.items.reduce((n, x) => n + bytesOf(x.url), 0);
  box.err = !box.items.length ? "Add the photos or PDF first (📷 Add photos or PDF)." : total > AI_MAX ? tooBigText(total) : "";
  if (box.err) { drawUpload(); return null; }
  try { return await aiFilesFor(box.items); } catch (err) { box.err = aiFileError(err); drawUpload(); return null; }
}
// 📚 🤖 /curriculum: the topics of this subject (or of all the kid's subjects), matched to the ones we have, and the school dates
async function findCurriculum() {
  const box = aw;
  if (!box) return;
  const s = schoolOf(box.kid), subs = box.sid ? [{ id: box.sid, ...s.subjects[box.sid] }] : subjectList(s);
  if (!subs.length) { box.err = "Add the subjects first (👤 Profile → ⚙️ Settings)."; return drawUpload(); }
  const files = await uploadFilesForAi(box);
  if (!files) return;
  const r = await callAi("curriculum", { files, ...kidInfo(box.kid), today: todayYmd(),
    subjects: subs.map(x => { const m = mapOf(s, x.id);   // (📖 v274 + the kid's official list: the AI picks ONE code from it)
      return { id: x.id, name: `${x.name} (${TOPIC_NAME_RULE})`, existing: topicsOf(s, x.id).map(t => t.title).slice(0, 80),
        ...(m && m.official ? { official: m.list.map(t => [t.code, t.unit, t.title, t.full.slice(0, 200)]) } : {}) }; }), ...(box.sid ? { only: box.sid } : {}) }, "curriculum");
  if (!r || aw !== box) return;
  box.result = cleanCurriculum(s, subs, r);
  box.err = "";
  drawUpload();
}
// → { groups: [{ sid, topics: [{ title, note, same (the existing topic's id, or ""), on }] }], events: [{ date, time, title, on }] }
// (only the kid's own subjects; a topic the AI says is the same as one we have: greyed and unticked)
function cleanCurriculum(s, subs, r) {
  const groups = [];
  aiObjs(r.subjects, 20).forEach(x => {
    const sid = subs.some(y => y.id === x.subjectId) ? x.subjectId : "";
    if (!sid) return;
    const have = topicsOf(s, sid), m = mapOf(s, sid);
    // (an older AI server gives no codes: then the old word matching, so nothing is wrongly "not in the list")
    const official = !!(m && m.official) && aiObjs(x.topics, 30).some(t => typeof t.sure === "string");
    let g = groups.find(y => y.sid === sid);
    if (!g) groups.push(g = { sid, topics: [] });
    aiObjs(x.topics, 30).forEach(t => {
      const title = aiTxt(t.title, 80), sameAs = aiTxt(t.same_as, 80);
      if (!title || g.topics.some(y => lowerT(y.title) === lowerT(title))) return;
      const hit = (sameAs && have.find(y => lowerT(y.title) === lowerT(sameAs))) || have.find(y => lowerT(y.title) === lowerT(title));
      // 📖 v274 the official code: only one from the kid's list; a parent's earlier fix for the same words wins; "other" = not a learning topic
      const fix = official ? codeFixOf(s, title) : null, other = official && t.kind === "other" && fix == null;
      let code = official && !other && m.list.some(x => x.code === t.code) ? aiTxt(t.code, 24) : "", sure = code ? (t.sure === "clear" ? "clear" : "probable") : "none";
      if (fix != null) { code = fix === "-" ? "" : fix; sure = "clear"; }
      const off = official ? !other && !code && fix == null : !hit && topicOffCurr(s, sid, title);
      // (🎨 v274 Broo2a: "close" matches → the parent picks Add to the official topic or Worksheet only; not in the list → red, unticked)
      g.topics.push({ title, note: aiTxt(t.note, 200), sum: aiTxt(t.summary, 1200), same: hit ? hit.id : "", on: !hit && !(official && off), ...(!hit && official && sure === "probable" ? { pick: "add" } : {}),
        ...(official ? { code, sure, ...(other ? { other: true } : {}), offName: code ? (m.list.find(x => x.code === code) || {}).title || "" : "" } : {}),
        ...(!hit && off ? { off: true } : {}) });   // (⚠️ v205: not in the kid's official curriculum)   // (📄 v179: what the file teaches on it)
    });
  });
  const events = aiObjs(r.events, 30).map(e => ({ date: isYmd(e.date) ? e.date : "", time: hmOf(e.time), title: aiTxt(e.title, 80), on: true })).filter(e => e.date && e.title)
    .map(e => ({ ...e, all: WHOLE_SCHOOL.test(e.title) }));
  // 📖 v274 MOST of the file isn't in the kid's list (another kid's file? the wrong year?): nothing is ticked until the parent says so
  const fresh = groups.flatMap(g => g.topics.filter(t => !t.same && !t.other)), offs = fresh.filter(t => t.off);
  const mostlyOff = offs.length >= 3 && offs.length * 2 >= fresh.length && groups.some(g => (mapOf(s, g.sid) || {}).official);
  if (mostlyOff) offs.forEach(t => { t.on = false; });
  // 🔔 v274 (Broo2a): reminders ("Bring the trip form on Thursday") are not topics: they go to the home screens
  const remind = [];
  groups.forEach(g => { g.topics = g.topics.filter(t => { if (!t.other || t.same) return true;
    if (!remind.some(x => lowerT(x.text) === lowerT(t.title))) remind.push({ text: t.title, on: true }); return false; }); });
  return { groups: groups.filter(g => g.topics.length), events, mostlyOff, from: aiTxt(r.file_title, 60), remind };   // (📖 v274 the file's own title: "from Unit 3 test")
}
// One screen grouped by subject: ☑ each topic (greyed "Already in Math as …", unticked) · 📅 the school dates · ✅ Add
function curriculumReviewNodes(s) {
  const res = aw.result, out = [];
  if (!res.groups.length && !res.events.length) out.push(h("p", { class: "sc-empty" }, "🤖 I couldn't find any topics for these subjects in this file."));
  else if (res.groups.length) { const all = res.groups.flatMap(g => g.topics.filter(t => !t.same)), n = fn => all.filter(fn).length;
    const ok = n(t => t.sure === "clear" && t.code), close = n(t => t.sure === "probable"), red = n(t => t.off), oth = (res.remind || []).length;
    const u = userById(aw.kid), pic = charPic(u, res.mostlyOff || red ? "think" : "jump");
    const say = res.mostlyOff ? "Take a look at these topics first!" : close || red ? "Pick how each topic goes!" : oth && !ok ? "I found a reminder for you!" : "All matched. Tap Add!";
    out.push(h("p", { class: "aw9-hint" }, res.from ? `Found inside “${res.from}”. Ticked = add it. Untick = don't add it. Then tap Add.` : "Ticked = add it. Untick = don't add it. Then tap Add."),
      h("div", { class: "bm7-say aw9-say" }, pic ? h("span", { class: "bm7-pic" }, h("img", { src: pic, alt: "" })) : h("span", { class: "sh7-emo" }, letterOf(u)), h("p", null, say))); }
  // ⚠️ v205: topics that are not in the kid's official curriculum (a file of another kid or another year?)
  const offN = res.groups.reduce((n, g) => n + g.topics.filter(t => t.off).length, 0);
  const sibs0 = eventSiblings(aw.kid);
  const mostBox = res.mostlyOff ? h("div", { class: "aw-off-box cc8-most", role: "alert" },
    h("p", null, h("i", { class: "aw9-bang", "aria-hidden": "true" }, "!"), `Most of these topics are not in ${kidNameOf(aw.kid)}'s official list${gradeOf(aw.kid) ? ` (${gradeOf(aw.kid)})` : ""}. Nothing from them is ticked yet.`),
    h("div", { class: "cc8-most-btns" }, ...sibs0.map((k, i) => h("button", { type: "button", class: "aw9-mb c" + (i % 2), data: { awsib: k } }, `Is it ${kidNameOf(k)}'s?`)),
      h("button", { type: "button", class: "aw9-mb c2", data: { awfixset: "" } }, "Fix School settings"),
      h("button", { type: "button", class: "aw9-mb c3", data: { awkeepoff: "" } }, "Save anyway"))) : null;
  if (mostBox) {}
  else if (offN && !res.groups.some(g => (mapOf(s, g.sid) || {}).official)) out.push(h("p", { class: "aw-off-box", role: "alert" }, `⚠️ ${offN} ${offN === 1 ? "topic is" : "topics are"} not in ${kidNameOf(aw.kid)}'s official curriculum${
    gradeOf(aw.kid) ? ` (${gradeOf(aw.kid)})` : ""}. Is this the right kid's file? Untick ${offN === 1 ? "it" : "them"} if ${offN === 1 ? "it's" : "they're"} wrong.`));
  res.groups.forEach((g, gi) => {
    const f = s.subjects[g.sid];
    out.push(h("h3", { class: "aw9-sub" }, img3d(subjectIcon3d(f.name)), f.name),
      h("ul", { class: "list aw-topics aw9-topics" }, g.topics.map((t, ti) => { const old = t.same && s.curr[t.same];
        const st = old ? "same" : t.other ? "oth" : t.off ? "no" : t.sure === "probable" ? "cl" : t.offName ? "ok" : "";
        return h("li", { class: `aw9-row ${st ? "aw9-" + st : ""}${old ? " aw-same" : ""}` }, h("label", { class: "checkline" },
          h("input", { type: "checkbox", checked: t.on || !!old || (t.sure === "probable" && !!t.pick), ...(old ? { disabled: true } : {}), data: { awt: gi + "|" + ti } }),
          h("span", null, h("b", null, t.title), old ? h("small", null, `✅ Already added${lowerT(old.title) === lowerT(t.title) ? "" : ` as “${old.title}”`}`)
            : t.other ? h("small", { class: "aw-other" }, "📦 Other school item (not counted)")
            : t.off ? h("small", { class: "aw-off" + (res.mostlyOff && !t.on ? " aw-offpill" : "") }, t.on ? "Will be kept as an other item: not counted in the official match"
              : res.mostlyOff ? `Not in ${kidNameOf(aw.kid)}'s ${f.name} curriculum` : `Not in ${kidNameOf(aw.kid)}'s ${gradeOf(aw.kid) || "year"} ${f.name} list. Tick to keep it as an other item.`)
            : t.sure === "probable" ? h("span", { class: "aw-close" }, h("small", { class: "aw-maybe" }, `Close to: ${t.offName}`),
              h("span", { class: "aw-choose" }, h("button", { type: "button", class: "aw-ch" + (t.pick === "add" ? " on" : ""), "aria-pressed": String(t.pick === "add"), data: { awchoose: `${gi}|${ti}|add` } }, (t.pick === "add" ? "✓ " : "") + "Add to official"),
                h("button", { type: "button", class: "aw-ch" + (t.pick === "ws" ? " on" : ""), "aria-pressed": String(t.pick === "ws"), data: { awchoose: `${gi}|${ti}|ws` } }, (t.pick === "ws" ? "✓ " : "") + "Worksheet only")),
              // 🐞 v307 (Broo2a: "the yellow button does nothing"): the yellow one is the CHOICE (already picked); saying what happens next
              t.pick ? h("small", { class: "aw-chsay" }, t.pick === "add" ? `Will count as “${t.offName}” when you tap ✓ Add below` : "Only for worksheets. Not counted in the official list") : null)
            : t.offName ? h("small", { class: "aw-code" }, `= ${t.offName} ✓`)
            : t.note ? h("small", null, t.note) : null))); })));
  });
  if (mostBox) out.push(mostBox);   // (🎨 v274 Broo2a: the topics first, then the "right kid?" box)
  const sibs = eventSiblings(aw.kid), sibNames = sibs.map(kidNameOf).join(" & ");
  if (res.events.length && sibs.length) out.push(noSchoolNote());
  // 🎟 v274 (Broo2a's design): reminders = event tickets ("THIS THU" · EVENT · OMAR · the text · bell). Tap a ticket = keep it or not.
  if ((res.remind || []).length) out.push(h("h3", { class: "aw9-sub aw9-evh" }, "Events", h("span", { class: "aw9-evchip" }, "from the school file")),
    h("p", { class: "aw9-evnote" }, `There ${res.remind.length === 1 ? "is a reminder" : `are ${res.remind.length} reminders`} in this file. ADROS will add ${res.remind.length === 1 ? "it" : "them"} to ${kidNameOf(aw.kid)}'s home screen and yours.`),
    ...res.remind.map((x, i) => { const d = remDayWord(x.text);
      return h("label", { class: "aw9-tk" + (x.on ? "" : " off") }, h("input", { type: "checkbox", checked: x.on, data: { awr: i }, class: "aw9-tkbox", "aria-label": "Add " + x.text }),
        h("span", { class: "aw9-tkd" }, h("small", null, d[0]), h("b", null, d[1])),
        h("span", { class: "aw9-tkm" }, h("small", null, `Event · ${kidNameOf(aw.kid)}`), h("b", null, x.text), h("em", null, x.on ? "On the home screens until it's done" : "Not added (tap to add)")),
        h("span", { class: "aw9-tkb" }, img3d("c-bell"))); }));
  if (res.events.length) out.push(h("h3", { class: "aw9-sub" }, img3d("c-calendar"), "Add to calendar"),
    h("ul", { class: "list aw9-topics" }, res.events.map((e, i) => h("li", null, h("label", { class: "checkline" }, h("input", { type: "checkbox", checked: e.on, data: { awe: i } }),
      h("span", null, h("b", null, `📌 ${shortDate(e.date)}${e.time ? " · " + clock(toMin(e.time), true) : ""}`), " " + e.title)),
      sibs.length ? h("label", { class: "checkline aw-all" }, h("input", { type: "checkbox", checked: !!e.all, data: { awall: i } }),
        h("small", null, `👨‍👩‍👧 Also for ${sibNames}`)) : null))));
  out.push(aw.err ? h("p", { class: "aw9-err", role: "alert" }, h("i", { class: "aw9-bang", "aria-hidden": "true" }, "!"), String(aw.err).replace(/^[^\p{L}\p{N}]+/u, "")) : h("div", { class: "err" }),
    h("div", { class: "aw9-end" + (res.mostlyOff ? " row" : "") }, res.groups.length || res.events.length ? h("button", { type: "button", class: "aw9-go", data: { awadd: "" } }, "✓ Add") : null,
      h("button", { type: "button", class: "aw9-close", data: { awclose: "" } }, "Close")));
  return out;
}
// 🎟 the ticket's day from the reminder's words: "on Thursday" → THIS THU, "tomorrow" → TMRW, else TO DO
function remDayWord(t) {
  const w = String(t || "").toLowerCase(), D = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].findIndex(d => w.includes(d) || new RegExp(`\\b${d.slice(0, 3)}\\b`).test(w));
  if (D >= 0) return [/next/.test(w) ? "Next" : "This", ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][D]];
  if (/tomorrow/.test(w)) return ["", "TMRW"];
  if (/today|tonight/.test(w)) return ["", "TODAY"];
  return ["To", "DO"];
}
// ✅ Add: the ticked topics go into their OWN subjects; an unticked "already there" one gets the file and moves to the top (today);
// the ticked 📅 dates go on the calendar (no doubles)
function addCurriculum() {
  const box = aw;
  if (!box || !box.result) return;
  const s = schoolFor(box.kid), files = box.items.map(x => x.id).filter(id => id && s.files[id]), today = todayYmd();
  // 📄 v179: each topic keeps the file's SUMMARY (sum: what the class learned, new first) and its place in the file (ord), so the
  //    worksheets follow what was taught, topic after topic in the school's order
  const addSum = (x, t) => { if (t.sum && !(x.sum || "").includes(t.sum)) x.sum = [t.sum, x.sum].filter(Boolean).join(" ").slice(0, 1200); };
  const touch = (x, t) => { x.added = today; x.files = [...new Set([...x.files, ...files])].slice(0, 30); addSum(x, t); };
  let added = 0, linked = 0, dates = 0, off = 0;
  const wsOnly = [];   // (🎨 v274 "Worksheet only": not added, a worksheet on it)
  box.result.groups.forEach(g => g.topics.forEach((t, i) => {
    if (t.pick === "ws") { let w = wsOnly.find(x => x.sid === g.sid); if (!w) wsOnly.push(w = { sid: g.sid, titles: [] }); w.titles.push(t.title); return; }
    if (t.on && t.pick === "add") { t.sure = "clear"; setCodeFix(s, t.title, t.code); }   // (the parent said: it IS that official topic)
    if (t.on && t.off && t.sure === "none") { t.sure = "clear"; t.code = ""; }   // (the parent kept it: an other item, not counted)
    if (t.on) {
      const id = topicIdOf(g.sid, t.title);
      if (s.currGone) s.currGone = s.currGone.filter(x => x !== id);   // (added again on purpose)
      if (t.off && t.sure === undefined) off++;
      if (s.curr[id]) { touch(s.curr[id], t); linked++; }   // (the very same title)
      else { s.curr[id] = { sub: g.sid, title: t.title, note: t.note, added: today, files: files.slice(0, 30), by: me, ord: i, ...(t.sum ? { sum: t.sum } : {}), ...(box.result.from ? { from: box.result.from } : {}) }; added++; }
      codeOnto(s.curr[id], t);
    } else if (t.same && s.curr[t.same]) { touch(s.curr[t.same], t); codeOnto(s.curr[t.same], t); linked++; }
  }));
  // 📝 v343 (Broo2a, 1 Jan 2027): a TEST or REVISION from school (a topic like "Revise the last 2 weeks", or a file called "… test")
  // → the next worksheet = a revision of what the class learned in the last 3 weeks, in the school test's own question style
  const fromTest = REVIEW_RE.test(box.result.from || ""), items = box.items.slice();
  const spell = box.result.groups.map(g => ({ sid: g.sid, f: s.subjects[g.sid] })).filter(x => isEnglishF(x.f)).map(x => ({ sid: x.sid,
    titles: box.result.groups.filter(g => g.sid === x.sid).flatMap(g => g.topics.filter(t => t.on && !isReviewOnly(t.title) && enPartOf(box.kid, x.f, { title: t.title }) === "Spelling").map(t => t.title)) })).filter(x => x.titles.length);
  const review = box.result.groups.filter(g => g.topics.some(t => t.on && (fromTest || isReviewOnly(t.title)))).map(g => g.sid);
  const sibs = eventSiblings(box.kid);
  box.result.events.filter(e => e.on).forEach(e => { if (putSchoolDate([box.kid, ...(e.all ? sibs : [])], e)) dates++; });
  // 🔔 v274 the ticked reminders → the kid's home + the parents' Needs you
  const rems = (box.result.remind || []).filter(x => x.on && !Object.values(s.remind || {}).some(y => lowerT(y.text) === lowerT(x.text)));
  if (rems.length) { s.remind = s.remind || {}; rems.forEach(x => { s.remind[newId()] = { text: x.text, date: "", added: today, by: me }; }); }
  writeData();
  closeWork();
  render();
  toast(`📚 ${added} new ${added === 1 ? "topic" : "topics"}${linked ? ` · ${linked} already there (moved to the top)` : ""}${dates ? ` · 📅 ${dates} school ${dates === 1 ? "date" : "dates"}` : ""}${
    rems.length ? ` · 🔔 ${rems.length} ${rems.length === 1 ? "reminder" : "reminders"} on the home screen` : ""}${
    off ? ` · ⚠️ ${off} not in ${kidNameOf(box.kid)}'s curriculum: check them in 📚 Topics` : ""}`, off ? 6000 : 4000);
  wsOnly.forEach(async w => { const f = s.subjects[w.sid];
    if (f && await newWorksheet(box.kid, f.name, w.titles.slice(0, 4), 10, pickMode(box.kid, f.name), "awws", { part: w.titles[0] }, false))
      toast(`✏️ ${f.name} worksheet ready: ${w.titles.slice(0, 4).join(", ")} (not added to the topics)`, 4500); });
  review.forEach(sid => makeRevisionWs(box.kid, sid, items));
  spell.forEach(x => makeSpellingWs(box.kid, x.sid, x.titles, items));
}
async function makeRevisionWs(kid, sid, items) {
  const s = schoolOf(kid), f = s.subjects[sid];
  if (!f) return;
  const since = addDaysYmd(todayYmd(), -21);
  const topics = topicsOf(s, sid).filter(t => !isWsTopic(t) && !t.other && !isReviewOnly(t.title) && t.added && t.added >= since).map(t => t.title).slice(0, 8);
  let files = null;
  try { files = items.some(x => /^data:image\//.test(x.url || "")) ? await aiFilesFor(items) : null; } catch (e) { files = null; }
  const hint = `REVISION: the school just gave a test or a revision. Make a revision worksheet on what the class learned in the last 3 weeks${topics.length ? `: ${topics.join("; ")}` : ""}.`
    + (files ? " The attached file is the school's own test or revision: write the questions in the SAME question style and kinds (for example fill the gaps, label, true/false), but NEW questions: never copy its questions or answers." : "");
  const id = await newWorksheet(kid, f.name, topics.length ? topics : [f.name], 10, pickMode(kid, f.name), "revision|" + sid, { part: "Revision", hint, ...(files ? { instant: true, files } : {}) }, false);
  if (id) toast(`📝 ${f.name} revision worksheet ready${files ? ", in the school's test style" : ""}!`, 4500);
}
// ---------- 📚 Every topic a kid practises in ANY worksheet is in that subject's 📚 My topics too ----------
// (⚡ instant, 📚 study session, ➕ more questions, 🔁 practice, 🚀 challenge …) Each of its topics (the questions' topics, else its part,
// else its topics, else its title) goes in like 📚 Add to curriculum: newest on top, its "Added" date, the tag "⚡ from a worksheet".
// No doubles: the same topic (even worded a little differently, see sameTopicTitle) isn't added again, the existing one is used.
// 🔗 The worksheet is linked to each topic (links), so its check moves the topic's 🚦 dot and its weak skills show there.
// (⚡ the instant FILE is still not kept: only the topics. No subject, or a subject that's gone: skipped.)
const TOPIC_STOP = new Set(["the", "a", "an", "of", "and", "to", "in", "on", "for", "with", "using", "intro", "introduction", "basics", "&"]);
// A topic's words, plain: lower case, no accents or punctuation, no little words, simple plurals made singular
function topicWords(t) {
  return lowerT(t).normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/)
    .filter(w => w && !TOPIC_STOP.has(w))
    .map(w => w.length > 4 && w.endsWith("ies") ? w.slice(0, -3) + "y" : w.length > 4 && /(s|x|z|ch|sh)es$/.test(w) ? w.slice(0, -2)
      : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
}
// The same topic? The same words in any order ("Fractions: adding" = "Adding fractions"), or nearly (¾ of the words in common)
function sameTopicTitle(a, b) {
  if (lowerT(a) === lowerT(b)) return true;
  const A = new Set(topicWords(a)), B = new Set(topicWords(b));
  if (!A.size || !B.size) return false;
  const both = [...A].filter(w => B.has(w)).length;
  return both / new Set([...A, ...B]).size >= 0.75;
}
// The topics a worksheet practises, as it words them (no doubles)
function wsTopicTitles(w) {
  const q = (w.questions || []).map(x => String(x.topic || "").trim()).filter(Boolean);
  const list = q.length ? q : w.part ? [w.part] : (w.topics || []).length ? w.topics : [w.title];
  return [...new Map(list.map(t => String(t || "").trim().slice(0, 80)).filter(Boolean).map(t => [lowerT(t), t])).values()];
}
// One worksheet → its topics in its kid's subject. → true when the school data changed (the caller saves it)
function topicsFromWorksheet(id, w) {
  if (!w || !okId(id) || !exists(w.kid) || isParentId(w.kid) || (isKidDevice() && w.kid !== kidDeviceId())) return false;
  const s = data.school[w.kid], f = s && folderOf(s, w.subject);
  if (!f) return false;   // (no subject, or one that's gone)
  if (!s.curr) s.curr = {};
  if (Object.values(s.curr).some(t => t.links && hasOwn(t.links, id))) return false;   // (done already)
  const have = topicsOf(s, f.id), added = isYmd(w.date) ? w.date : todayYmd();
  wsTopicTitles(w).forEach(title => {
    const hit = have.find(t => lowerT(t.title) === lowerT(title)) || have.find(t => sameTopicTitle(t.title, title));
    if (hit) { const x = s.curr[hit.id]; x.links = { ...(x.links || {}), [id]: title }; return; }   // (the existing topic is used)
    const tid = topicIdOf(f.id, title);
    if ((s.currGone || []).includes(tid)) return;   // (🗑 a parent deleted it: it stays deleted)
    s.curr[tid] = { sub: f.id, title, note: "", added, files: [], src: "ws", links: { [id]: title }, ...(exists(w.by) ? { by: w.by } : {}) };
    have.unshift({ id: tid, ...s.curr[tid] });
  });
  return true;
}
// Every worksheet we have (the ones the kids already did, and ones made on another phone): once each, no doubles
function topicsFromAllWorksheets() {
  if ((cloud.enabled && !cloud.ready) || hasDraft()) return;
  let changed = false;
  Object.entries(aiDocs.worksheets).forEach(([id, w]) => { if (topicsFromWorksheet(id, w)) changed = true; });
  if (changed) { writeData("auto"); if (screen === "school") render(); }
}
// ---------- 😟 v179 STUCK ON A TOPIC (Broo2a): the last 5 worksheets with that topic were ALL under 60 % ----------
// → 🔔 Needs you (parents): "Does he need more explaining, or skip this topic?" · 🤖 Ask AI for help (the same mistake + advice)
//   · ⏭ Skip this topic (out of 📚 sessions and 🎯 weak points; ↩ Bring it back in the topic's history)
//   · ✅ I explained it → a new 🎯 worksheet on those weak points (then it only alerts again after 5 more fails).
// Data: data.school[kid].learn[subject id].stuck[topic key] = { skip?, done? (its results count then), help?, at }
const STUCK_N = 5, STUCK_PCT = 60;
const stuckRecOf = (kid, fid, title) => { const L = (schoolOf(kid).learn || {})[fid]; return (L && L.stuck && L.stuck[topicKey(title)]) || null; };
const stuckSkipped = (kid, fid, title) => { const r = stuckRecOf(kid, fid, title); return !!(r && r.skip); };
function stuckRecFor(kid, fid, title) {
  const f = schoolOf(kid).subjects[fid], L = f && learnFor(kid, f.name);
  if (!L) return null;
  if (!L.stuck) L.stuck = {};
  return L.stuck[topicKey(title)] || (L.stuck[topicKey(title)] = { at: new Date().toISOString() });
}
function isStuck(kid, fid, t) {
  const rec = stuckRecOf(kid, fid, t.title);
  if (rec && rec.skip) return false;
  const last = t.info.results.slice(rec && rec.done ? rec.done : 0).slice(-STUCK_N);
  return last.length >= STUCK_N && last.every(x => x.pct < STUCK_PCT);
}
// Every stuck topic of every kid (parents only) → [{ kid, f, t, rec }]
function stuckList() {
  if (!isParentDevice() || !feat("coach")) return [];
  const out = [];
  kidsList().forEach(k => { const s = schoolOf(k.id);
    subjectList(s).forEach(f0 => { const f = { id: f0.id, ...f0 };
      topicRows(k.id, s, f).filter(t => isStuck(k.id, f.id, t)).forEach(t => out.push({ kid: k.id, f, t, rec: stuckRecOf(k.id, f.id, t.title) })); }); });
  return out;
}
const stuckId = x => `${safe(x.kid)}|${safe(x.f.id)}|${safe(encodeURIComponent(x.t.title))}`;
function stuckCardHtml(x) {
  const name = kidNameOf(x.kid), last = x.t.info.results.slice(-STUCK_N).map(r => r.pct + "%").join(", "), hp = x.rec && x.rec.help, id = stuckId(x);
  return `<div class="card stuck-card"><p>😟 <b>${safe(name)}</b> is stuck on <b>${safe(x.t.title)}</b> in ${safe(x.f.name)}: the last ${STUCK_N} worksheets were ${safe(last)}.</p>
    <p>Does ${safe(name)} need more explaining, or should we skip this topic for now?</p>
    ${hp ? `<div class="stuck-help"><p><b>🔁 The same mistake:</b> ${safe(hp.mistake)}</p>${hp.why ? `<p><b>🤔 Why:</b> ${safe(hp.why)}</p>` : ""}
      ${hp.explain_steps.length ? `<p><b>🧑‍🏫 How to explain it:</b></p><ol>${hp.explain_steps.map(t => `<li>${safe(t)}</li>`).join("")}</ol>` : ""}
      ${hp.home_tips.length ? `<p><b>🏠 At home:</b></p><ul>${hp.home_tips.map(t => `<li>${safe(t)}</li>`).join("")}</ul>` : ""}</div>` : ""}
    <div class="btnrow">${hp ? "" : `<button class="primary" data-stuckai="${id}" data-aiwait="stuck|${safe(x.kid)}|${safe(x.t.title)}">🤖 Ask AI for help</button>`}
      <button ${hp ? `class="primary"` : ""} data-stuckfix="${id}" data-aiwait="stuckfix|${safe(x.kid)}|${safe(x.t.title)}">✅ I explained it: make a new worksheet</button>
      <button data-stuckskip="${id}">⏭ Skip this topic</button></div></div>`;
}
// The kid's wrong answers on the topic, from its last checked worksheets
function stuckWrong(t) {
  const out = [], title = lowerT(t.title);
  t.info.list.filter(w => w.check).slice(0, STUCK_N + 2).forEach(w => {
    const mine = (w.questions || []).some(q => q.topic) ? new Set(w.questions.filter(q => lowerT(q.topic) === title || sameTopicTitle(q.topic || "", t.title)).map(q => q.number)) : null;
    w.check.questions.filter(q => q.fixed === "wrong" || (!q.correct && q.fixed !== "right")).forEach(q => {
      if (mine && mine.size && !mine.has(q.number)) return;
      const wq = w.questions.find(y => y.number === q.number) || {};
      out.push({ question: String(wq.prompt || "").slice(0, 300), child: q.your_answer || "", right: String(wq.answer || "").slice(0, 200), note: q.explanation || q.note || "" });
    });
  });
  return out.slice(0, 30);
}
function stuckFind(ds) {
  const [kid, fid, enc] = String(ds).split("|"), title = decodeURIComponent(enc || ""), s = schoolOf(kid), f0 = s.subjects[fid];
  if (!f0) return null;
  const f = { id: fid, ...f0 }, t = topicRows(kid, s, f).find(y => y.title === title);
  return t ? { kid, f, t } : null;
}
async function stuckAskAi(ds) {
  const x = stuckFind(ds);
  if (!x) return;
  const L = learnRead(x.kid, x.f.name), r = await callAi("stuck", { ...kidInfo(x.kid), subject: x.f.name, topic: x.t.title, ...(x.t.sum ? { summary: x.t.sum } : {}),
    results: x.t.info.results.slice(-STUCK_N).map(y => y.pct), weak: topicWeak(x.t.info), wrong: stuckWrong(x.t), ...(L ? { level: levelNow(L) } : {}) }, "stuck|" + x.kid + "|" + x.t.title);
  if (!r) return;
  const strs = (y, n) => aiArr(y, n).map(t => aiTxt(t, 300)).filter(Boolean);
  const rec = stuckRecFor(x.kid, x.f.id, x.t.title);
  if (!rec) return;
  rec.help = { mistake: aiTxt(r.mistake, 600) || "No clear pattern yet.", why: aiTxt(r.why, 600), explain_steps: strs(r.explain_steps, 6), home_tips: strs(r.home_tips, 4),
               focus: strs(r.focus, 3).map(t => t.slice(0, 60)), at: new Date().toISOString() };
  writeData();
  render();
}
async function stuckFix(ds) {
  const x = stuckFind(ds);
  if (!x) return;
  const hp = (stuckRecOf(x.kid, x.f.id, x.t.title) || {}).help, focus = hp && hp.focus.length ? hp.focus : topicWeak(x.t.info);
  const id = await newWorksheet(x.kid, x.f.name, [x.t.title], WS_COUNT, "weak_points", "stuckfix|" + x.kid + "|" + x.t.title,
    { title: `🎯 ${x.f.name}: ${topicShort(x.t.title)} again`, part: x.t.title, ...(focus.length ? { focus } : {}),
      sections: [{ topic: x.t.title, minutes: 25, focus, kind: "needs_work" }],
      ...(hp ? { hint: `The parents just explained this topic again. The child kept making this mistake: ${hp.mistake} Include questions that check exactly this, from very easy up to the child's level.` } : {}) }, false);
  if (!id) return;
  const rec = stuckRecFor(x.kid, x.f.id, x.t.title);
  rec.done = x.t.info.results.length;   // (alerts again only after 5 more fails)
  writeData();
  render();
  toast(`✅ A new worksheet on ${x.t.title} is ready in ${kidNameOf(x.kid)}'s 🎒 School › Worksheets.`, 4500);
}
function stuckSkip(ds, on) {
  const [kid, fid, enc] = String(ds).split("|"), rec = stuckRecFor(kid, fid, decodeURIComponent(enc || ""));
  if (!rec) return;
  if (on) rec.skip = true; else { delete rec.skip; rec.done = 0; }
  writeData();
  render();
  toast(on ? "⏭ Skipped for now: it's out of the study sessions. Bring it back from the topic's history any time." : "↩ It's back in the study sessions.", 4000);
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-stuckai], [data-stuckfix], [data-stuckskip], [data-stuckback]");
  if (!b || !isParentDevice()) return;
  const ds = b.dataset;
  if (ds.stuckai) return stuckAskAi(ds.stuckai);
  if (ds.stuckfix) return stuckFix(ds.stuckfix);
  if (ds.stuckskip) return stuckSkip(ds.stuckskip, true);
  if (ds.stuckback) return stuckSkip(ds.stuckback, false);
});
// ⚡ Instant worksheet: only about the file (nothing about the file is kept; its results go to the 🧠 profile under the topic found)
// During a 📚 study session now: 🤖 finds the file's subject first. The same subject → the minutes left, it's the session's result.
// Another subject → "Continue anyway?" Yes → it still counts for the session, "🔁 swapped to …", and the parents are told.
async function instantWorksheet() {
  const box = aw;
  if (!box) return;
  const files = await uploadFilesForAi(box);
  if (!files) return;
  const kid = box.kid, s = schoolOf(kid), page = s.subjects[box.sid], now = dubaiMinutes();
  const sess = sessionsIn(kid, [todayYmd()]).find(x => x.start <= now && now < x.end);
  const extra = { src: "instant", instant: true, files };
  let subject = page ? page.name : "";
  if (sess) {
    const r = await callAi("analyze", { files, ...kidInfo(kid) }, "instant");
    if (!r || aw !== box) return;
    const found = aiTxt(r.subject, 30), fid = folderIdFor(s, found), name = fid ? s.subjects[fid].name : found;
    const same = !found || (fid && fid === sess.subjectId) || sameSubject(name, sess.subject);
    if (!same && !await askSure(`⚠️ This looks like ${name}, but now is your ${sess.subject} time. Continue anyway?`)) return closeWork();
    subject = same ? sess.subject : name;
    Object.assign(extra, { session: sess.key, minutes: Math.max(5, sess.end - now), ...(same ? {} : { swap: name }) });
    if (!same) addNews([newsItem("school", `🔁 ${kidNameOf(kid)} swapped ${sess.subject} with ${name} (${clock(sess.start, true)}–${clock(sess.end, true)})`, "", kid)]);
  }
  const id = await newWorksheet(kid, subject, [], 10, "practice", "instant", extra, true);
  if (aw === box) closeWork();
  if (id) toast("⚡ Your worksheet is ready!", 3000);
}
$("aiWorkModal").addEventListener("click", e => {
  if (e.target === $("aiWorkModal")) return closeWork();
  const b = e.target.closest("button");
  if (!b || !aw) return;
  const ds = b.dataset;
  if ("awclose" in ds) return closeWork();
  if (ds.awkind) { aw.kind = ds.awkind; return drawUpload(); }
  if (ds.awchoose && aw.result) { const [g, t, k] = ds.awchoose.split("|"), x = aw.result.groups[Number(g)].topics[Number(t)];
    if (x.pick === k) return toast(k === "add" ? "✓ Already picked. Tap ✓ Add at the bottom to save." : "✓ Already picked: worksheet only.", 2500);
    x.pick = k; x.on = k === "add"; return drawUpload(); }
  if ("awpick" in ds) { aiPick = "work"; $("aiFile").value = ""; return $("aiFile").click(); }
  if (ds.awdel !== undefined) return removeUploadFile(Number(ds.awdel));
  if ("awgo" in ds) return aw.kind === "instant" ? instantWorksheet() : findCurriculum();
  if ("awadd" in ds) return addCurriculum();
  // 📖 v274 most of the file isn't in the kid's list: another kid's file (read again for them) · fix the school settings · save anyway
  if (ds.awsib && aw.result) { aw.kid = ds.awsib; aw.sid = ""; aw.result = null; drawUpload(); return findCurriculum(); }
  if ("awfixset" in ds) { const k = aw.kid; closeWork(); return openSchoolSet(k); }
  if ("awkeepoff" in ds && aw.result) { aw.result.groups.forEach(g => g.topics.forEach(t => { if (t.off && !t.same) t.on = true; })); aw.result.mostlyOff = false; return drawUpload(); }
});
$("aiWorkModal").addEventListener("change", e => {
  const ds = e.target.dataset || {};
  if (!aw || !aw.result) return;
  if (ds.awt) { const [g, t] = ds.awt.split("|").map(Number), x = aw.result.groups[g].topics[t]; x.on = e.target.checked; if (x.sure === "probable" && !x.same) { x.pick = x.on ? (x.pick || "add") : ""; return drawUpload(); } if (x.off) return drawUpload(); }
  if (ds.awe) aw.result.events[Number(ds.awe)].on = e.target.checked;
  if (ds.awr) { aw.result.remind[Number(ds.awr)].on = e.target.checked; return drawUpload(); }
  if (ds.awall) aw.result.events[Number(ds.awall)].all = e.target.checked;
});
// 👨‍👩‍👧 The kid's brothers and sisters at the same school (or with no school set yet): a school date can go on their calendars too
function eventSiblings(kid) {
  const mine = (userById(kid) || {}).school || "";
  return kidsList().filter(k => k.id !== kid && (!mine || !k.school || k.school === mine)).map(k => k.id);
}
// ⚠️ v218: kids with no school set are counted as the same school: say so, so the parent can fix it in 🏫 School settings
function noSchoolNote() {
  const none = kidsList().filter(k => !k.school);
  return none.length ? h("p", { class: "aw-off-box", role: "note" }, `⚠️ ${none.map(k => k.name).join(" and ")} ${none.length === 1 ? "has" : "have"} no school set. Add it in 🏫 School settings, so "Also for" only shows kids at the same school.`) : null;
}
// 📌 Put one school date on these kids' calendars (no doubles: the same date, time and title alike is skipped). True = put somewhere
function putSchoolDate(kids, e) {
  let put = false;
  kids.forEach(k => {
    const ev = schoolFor(k).events;
    if (Object.values(ev).some(x => x.date === e.date && (x.time || "") === (e.time || "") && sameEventTitle(x.title, e.title))) return;
    ev[newId()] = { date: e.date, time: e.time, title: e.title, note: e.note || "", by: me };
    put = true;
  });
  return put;
}
// A date for the whole school (a holiday, Eid, National Day, parents' evening …): ticked "Also for …" from the start
const WHOLE_SCHOOL = /\b(eid|holiday|break|closed|closure|national|union|flag|celebrat|conference|parents?|open day|sports? day|day off|no school|half term|term (starts|ends|begins)|school (starts|ends|closes|day)|ramadan|diwali|christmas|survey|uniform|photo)/i;

// ---------- 🌍 The official curriculum (parents only, never mixed with the school topics): the 🤖 /topics list for the kid's school
// system and year, 📊 Benchmark (🤖 /benchmark: covered · not yet · ahead), 🌍 extra practice (its results: the 🧠 profile only) ----------
// (v162: "IGCSE" only from Year 10 up; younger kids on the British / IGCSE track get "British")
const mapLabel = kid => { const c = curriculumOf(kid) || "", y = parseInt(String(gradeOf(kid) || "").replace(/\D+/g, " ").trim(), 10);
  if (c && !/igcse|british/i.test(c)) return curriculumShort(c);
  return y >= 10 ? "IGCSE" : "British"; };
// 📖 v273 THE OFFICIAL LISTS (Broo2a's 7 checked files: British, Cambridge, American, IB, CBSE, UAE MOE, SABIS) ship with the app in
// lists/<file>.json: { years: { "Year 5": { math: [[unit, [[code, short name, full official text], …]], …] } } }. Only the kid's file is
// downloaded, and the kid's own years + subjects are kept on the phone (works offline). Kid data keeps nothing of it: the CODE is the key.
// With an official list the AI never makes the year's topics (no 📖 Get / 🔄 Again); without one (Arabic, French, other curricula …) it still does.
const OL_KEY = "adros-official-lists", OL_FILES = { british: 1, cambridge: 1, american: 1, ib: 1, cbse: 1, moe: 1, sabis: 1 };
const olSaved = (() => { try { return JSON.parse(localStorage.getItem(OL_KEY)) || {}; } catch (e) { return {}; } })();
const olFiles = {}, olAsked = {};
// The kid's list file (or "" = no official list for this curriculum)
function olFileOf(kid) {
  const c = (userById(kid) || {}).curriculum || "";
  return c === UK || c === IGCSE ? "british" : c === CAMBRIDGE ? "cambridge" : c === US ? "american" : c === IB ? "ib" : c === CBSE ? "cbse" : c === MOE ? "moe" : c === SABIS ? "sabis" : "";
}
// The kid's year in the file's words (an older "Year 5" / "Grade 5" still finds Cambridge "Stage 5", CBSE "Class 5" …)
function olYearOf(file, year) {
  const y = String(year || "").trim(), n = parseInt(y.replace(/\D+/g, " ").trim(), 10), fs = (y.match(/FS ?[12]/i) || [""])[0].replace(" ", "").toUpperCase();
  if (/reception/i.test(y)) return file === "ib" ? "PYP FS2" : "FS2";
  if (fs) return file === "ib" ? "PYP " + fs : fs;
  if (/^kg/i.test(y)) return file === "sabis" ? (/1/.test(y) ? "KG1" : "KG2") : "KG";
  if (!n) return "";
  if (file === "british") return "Year " + n;
  if (file === "cambridge") return "Stage " + n;
  if (file === "cbse") return "Class " + n;
  if (file === "ib") return /myp/i.test(y) ? "MYP " + n : /pyp/i.test(y) ? "PYP " + n : n <= 6 ? "PYP " + n : "MYP " + (n - 6);
  return "Grade " + n;
}
// A school subject → the lists' subject ("Math" · "Maths" · "Mathematics" → math …)
function olSubjectOf(name, file) {
  const t = String(name || "").toLowerCase();
  if (/math/.test(t)) return "math";
  if (/english|phonics|literacy|reading/.test(t)) return "english";
  if (/scien/.test(t)) return "science";
  if (/evs|environment/.test(t)) return "evs";
  if (file === "ib" && /inquiry|uoi|individual|social|humanit/.test(t)) return "uoi";
  return "";
}
// The official list for a kid's subject: { units, list } (list = every small topic, in order, with its unit), null = none,
// undefined = still coming (it's downloaded, then the page draws again)
function officialOf(kid, sid) {
  const f = schoolOf(kid).subjects[sid], file = olFileOf(kid);
  if (!f || !file || !OL_FILES[file]) return null;
  const year = olYearOf(file, gradeOf(kid)), subj = olSubjectOf(f.name, file), key = `${file}|${year}|${subj}`;
  if (!year || !subj) return null;
  if (!olFiles[file]) olLoad(file);   // (the saved copy meanwhile; a newer list replaces it)
  const units = olFiles[file] ? olUnitsOf(file, year, subj) : olSaved[key];
  if (units === undefined) return undefined;
  if (!units || !units.length) return null;
  if (olFiles[file] && JSON.stringify(olSaved[key]) !== JSON.stringify(units)) olKeep(key, units);
  return olMapOf(units, key);
}
// 🇬🇧 v343 (Broo2a, 1 Jan 2027): England publishes some subjects as ONE block of years, so a kid's school topics are often
// in the list of the other year(s) of the block. British only: ENGLISH Years 3+4, 5+6, 7+8+9 and SCIENCE Years 7+8+9
// = the years' lists together (same-named parts joined, a topic already there once is not added again). Math stays per year.
const OL_BLOCKS = { english: [["Year 3", "Year 4"], ["Year 5", "Year 6"], ["Year 7", "Year 8", "Year 9"]], science: [["Year 7", "Year 8", "Year 9"]] };
function olUnitsOf(file, year, subj) {
  const Y = olFiles[file].years || {}, mine = (Y[year] || {})[subj] || null;
  const block = file === "british" && (OL_BLOCKS[subj] || []).find(b => b.includes(year));
  if (!block || !mine) return mine;
  const out = [];
  block.forEach(y => ((Y[y] || {})[subj] || []).forEach(([u, ts]) => {
    const unit = out.find(x => x[0] === u) || (out.push([u, []]), out[out.length - 1]);
    ts.forEach(t => { if (!out.some(x => x[1].some(z => lowerT(z[1]) === lowerT(t[1])))) unit[1].push(t); });
  }));
  return out;
}
const olMaps = {};
function olMapOf(units, key) {
  if (olMaps[key] && olMaps[key].units === units) return olMaps[key].m;
  const list = units.flatMap(([unit, topics]) => topics.map(([code, title, full]) => ({ title, unit, code, full: full || "", term: "", now: false })));
  const m = { official: true, at: "", key, list, units: units.map(([unit, topics]) => ({ title: unit, term: "", now: false, parts: topics.map(t => t[1]) })) };
  olMaps[key] = { units, m };
  return m;
}
function olKeep(key, units) {
  olSaved[key] = units;
  try { localStorage.setItem(OL_KEY, JSON.stringify(olSaved)); } catch (e) {}
}
async function olLoad(file) {
  if (olAsked[file]) return;
  olAsked[file] = true;
  try { const r = await fetch(`lists/${file}.json`); if (r.ok) { olFiles[file] = await r.json(); render(); return; } } catch (e) {}
  setTimeout(() => { olAsked[file] = false; }, 30000);   // (no internet: try again later; the saved copy is used meanwhile)
}
// 📖 THE map of a kid's subject: the official list when there is one, else the AI's (s.map). s = schoolOf(kid)
function mapOf(s, sid) {
  const kid = Object.keys(data.school || {}).find(k => data.school[k] === s);
  const off = kid ? officialOf(kid, sid) : null;
  return off || (s.map && s.map[sid]) || undefined;
}
const olWaiting = (kid, sid) => officialOf(kid, sid) === undefined;
// ⚠️ v257: why getting a subject's topics failed ("kid|subject" → words), shown under its button until it works
const mapErr = {};
const mapErrHtml = (kid, sid) => mapErr[kid + "|" + sid] ? `<p class="st-maperr">⚠️ ${safe(mapErr[kid + "|" + sid])}</p>` : "";
async function loadMap(kid, sid) {
  const s = schoolOf(kid), f = s.subjects[sid];
  if (!f || !isParentDevice()) return;
  const syl = s.syllabus;
  delete mapErr[kid + "|" + sid]; render();
  if (!aiOkNow()) return askAiOk();   // (🤖 v313: the AI isn't turned on yet: only the "Turn on the AI helper?" box, no error under the button)
  const r = await callAi("topics", { ...kidInfo(kid), subject: f.name, today: todayYmd(), ...(syl && syl.text ? { syllabus: syl.text } : {}) }, "map|" + sid);
  const list = (r && Array.isArray(r.topics) ? r.topics : []).map(t => ({ title: aiTxt(t.title, 80), term: aiTxt(t.term, 20), now: t.now === true,
    ...(Array.isArray(t.parts) && t.parts.length ? { parts: t.parts.map(x => aiTxt(x, 80)).filter(Boolean).slice(0, 8) } : {}) })).filter(t => t.title).slice(0, 30);
  // (v231: never silent. No answer at all → callAi already said why; an empty answer → say so)
  if (!r && aiStop) return render();   // (💳 / 📅 / 🎁 its own box already said why: no "didn't answer" as well)
  if (!list.length) {   // (v257: the reason stays in the box, with 🔁 Try again, not only a quick pop-up)
    mapErr[kid + "|" + sid] = r ? `No topics came back for ${f.name}. Check the curriculum and year in 🏫 School settings, then try again.`
      : (aiFail && aiFail.key === "map|" + sid ? aiFail.text : "The AI helper didn't answer. Please try again in a minute.");
    if (r) toast(`📖 ${mapErr[kid + "|" + sid]}`, 6000);
    return render();
  }
  schoolFor(kid).map[sid] = { at: new Date().toISOString(), list };
  writeData();
  render();
}
async function benchmark(kid, sid) {
  const s = schoolOf(kid), f = s.subjects[sid], m = mapOf(s, sid);
  if (!f || !m || !isParentDevice()) return;
  const r = await callAi("benchmark", { ...kidInfo(kid), subject: f.name, school_topics: topicsOf(s, sid).map(t => t.title), map: m.list.map(t => t.title) }, "bench|" + sid);
  if (!r) return;
  const list = x => aiArr(x, 40).map(t => aiTxt(t, 80)).filter(Boolean);
  schoolFor(kid).bench[sid] = { at: new Date().toISOString(), covered: list(r.covered), not_yet: list(r.not_yet), ahead: list(r.ahead), note: aiTxt(r.note, 400) };
  writeData();
  render();
}
async function mapPractice(kid, sid) {
  const f = schoolOf(kid).subjects[sid];
  if (!f || !isParentDevice()) return;
  if (!stMapPick.length) return toast("📌 Select at least one topic first.", 2500);
  const id = await newWorksheet(kid, f.name, [...stMapPick], 10, "practice", "mapmake", { part: `🌍 ${mapLabel(kid)} extra`, src: "igcse" }, true);
  if (id) { stMapPick = []; toast(`🌍 ${mapLabel(kid)} practice is ready!`, 3000); }
}
function mapCardHtml(kid, f) {
  const s = schoolOf(kid), m = mapOf(s, f.id), b = s.bench[f.id], sys = curriculumOf(kid) || "the school's", year = gradeOf(kid) || "", label = mapLabel(kid);
  if (!m && olWaiting(kid, f.id)) return `<p class="hint">📖 Getting the official ${safe(f.name)} list for ${safe(year || "this year")}…</p>`;
  if (!m) return `<p class="hint">Everything ${safe(kidNameOf(kid))} should learn in ${safe(f.name)}${year ? ` in ${safe(year)}` : " this year"} (${safe(label)} curriculum). Get it once, then you see what's done and what's left.</p>
    <div class="btnrow"><button class="primary" data-stmapload="${safe(f.id)}" data-aiwait="map|${safe(f.id)}">${mapErr[kid + "|" + f.id] ? "🔁 Try again" : "📖 Get this year's topics"}</button></div>${mapErrHtml(kid, f.id)}`;
  const chip = t => { const on = stMapPick.includes(t); return `<button class="ph-chip ${on ? "on" : ""}" data-stmappick="${safe(encodeURIComponent(t))}" aria-pressed="${on}">${safe(t)}${on ? ` <b class="ph-tick" aria-hidden="true">✓</b>` : ""}</button>`; };
  const ul = list => list.length ? `<ul class="st-blist">${list.map(t => `<li>${safe(t)}</li>`).join("")}</ul>` : `<p class="hint">None.</p>`;
  return `${curBriefHtml(kid, f)}<button class="sj7-more bm7-open" data-stsec="bench">${ico3d("k-topics")}<span><b>Benchmark</b><small>Covered, not yet, ahead · extra practice</small></span><i>›</i></button>`;
}

// ---------- 🌍 v154: do the school topics MATCH the official curriculum? (no 🤖: word matching on the saved official list) ----------
// Two titles match when they're the same topic (sameTopicTitle), or half of the shorter one's words are in the other
// (words compared by their first 5 letters, so "digestion" = "digestive").
const curStem = w => w.slice(0, 5);
// 🔧 v217 (store review): smarter matching. The same root counts as one word (add / adding / addition), words every
// topic has (writing, numbers, test, review …) don't make a match, a 🧪 placement test never matches,
// and a school topic goes to the official topic it matches BEST (not the first one sharing a word).
const CUR_ROOTS = [[/^(add|adding|added|addition)$/, "add"], [/^(subtract|subtracting|subtraction|takeaway)$/, "subtr"],
  [/^(multiply|multiplying|multiplication|multiple|times)$/, "multi"], [/^(divide|dividing|division|divisible)$/, "divid"],
  [/^(write|writing|written|writer)$/, "write"], [/^(read|reading|reader)$/, "read"]];
const CUR_GENERIC = new Set(["number", "write", "read", "test", "check", "review", "revise", "revision", "unit", "end", "start", "starting",
  "new", "topic", "our", "practice", "practise", "skill", "finish", "finishing", "complete", "lesson", "learning", "learn", "work", "week",
  "part", "assessment", "understanding", "understand", "different", "kind", "type", "more", "what", "how", "about", "from", "into", "their", "your", "them", "they", "this", "that", "use"]);
const curRoot = w => { const r = CUR_ROOTS.find(([re]) => re.test(w)); return r ? r[1] : w; };
const isPlacementTitle = t => /placement|🧪/i.test(String(t || ""));
// The words that say what a topic is about (roots, first 5 letters). loose = keep the subject words (writing, numbers …)
function curWords(t, loose) {
  return [...new Set(topicWords(t).map(curRoot).filter(w => w.length > 2 && (loose ? !/^(test|check|review|unit|end|start|starting|new|topic|our|assessment|finish|finishing|complete|lesson|week)$/.test(w) : !CUR_GENERIC.has(w))).map(curStem))];
}
// How well a school topic matches an official one: 0 = no match … 1 = the same
function curScore(a, b) {
  if (isPlacementTitle(a) || isPlacementTitle(b)) return 0;
  if (sameTopicTitle(a, b)) return 1;
  const A = curWords(a), B = new Set(curWords(b));
  if (!A.length || !B.size) return 0;
  const both = A.filter(w => B.has(w)).length, small = Math.min(A.length, B.size), share = both / small;
  const ok = (both >= 2 && share >= 0.5) || (small === 1 && both === 1) || share >= 0.67;
  return ok ? Math.min(0.99, share * 0.9 + both * 0.02) : 0;
}
// The official topic (from list) a school topic matches best, or null
function curBestOf(title, list) {
  let best = null, top = 0;
  const mine = new Set(curWords(title));   // (🧭 v343 the long official text only counts when a word is also in the topic's name or unit)
  (list || []).forEach(t => { const near = curWords(t.title + " " + (t.unit || "")).some(w => mine.has(w));
    const sc = Math.max(curScore(title, t.title), t.full && near ? curScore(title, t.full) * 0.8 : 0); if (sc > top) { top = sc; best = t; } });   // (📖 v273 + the official text)
  return best;
}
// (⚠️ "not in the curriculum" is a warning that invites deleting: it stays LOOSE, any real word in common = in the curriculum)
function curLoose(a, b) {
  if (isPlacementTitle(a)) return true;
  if (sameTopicTitle(a, b)) return true;
  const B = new Set(curWords(b, true));
  return curWords(a, true).some(w => B.has(w));
}
// The official topic a school topic matches (or null); no official list yet → undefined
function curMatchOf(kid, sid, title) {
  const s = schoolOf(kid), m = mapOf(s, sid);
  if (!m || !m.list.length) return undefined;
  const row = topicsOf(s, sid).find(x => x.title === title);
  return row ? officialHit(s, m, row) : curBestOf(title, m.list);
}
// 📖 v274 THE OFFICIAL CODES. A school topic → its official topic on map m (null = none: an extra or an "other school item").
// A parent's fix for the same words first, then the code the AI picked at upload; older topics (no code yet): word matching.
const codeFixOf = (s, title) => { const w = lowerT(title), x = (s.codeFix || []).find(y => y.w === w); return x ? x.c : null; };
function setCodeFix(s, title, code) {
  const w = lowerT(title).slice(0, 80);
  s.codeFix = [...(s.codeFix || []).filter(y => y.w !== w), { w, c: code || "-" }].slice(-300);
}
function officialHit(s, m, r) {
  if (!m || !m.list.length || r.other || isReviewOnly(r.title)) return null;
  if (m.official) {
    const fix = codeFixOf(s, r.title), code = fix != null ? fix : r.code;
    if (code) return code === "-" ? null : m.list.find(t => t.code === code) || null;
    if (r.sure) return null;   // (the AI said: not in the list)
  }
  return curBestOf(r.title, m.list);
}
// (the upload's answer → the saved topic: code + how sure; "other" = not a learning topic)
function codeOnto(x, t) {
  if (t.sure === undefined) return;
  if (t.code) x.code = t.code; else delete x.code;
  x.sure = t.sure;
  if (t.other) x.other = true; else delete x.other;
}
// 📖 v274 (Broo2a's design, 7 Dec) "Matched for you": each new school topic as a FACT: "= Multiply up to 1,000 ✓" · change · Keep as extra · Delete.
// Not in the list: "Not found in the official list" · Pick a topic… · Keep as extra · Delete. Shown: the ones not found + new ones (14 days)
// a parent hasn't touched; the rest behind "Show all". Parents only. A change is remembered for the same words (codeFix).
let ccOpen = "", ccAll = false;
function codeCheckData(kid, f) {
  const s = schoolOf(kid), m = mapOf(s, f.id);
  if (!isParentDevice() || !m || !m.official) return null;
  const rows = topicsOf(s, f.id).filter(t => t.src !== "ws" && !t.other && !isReviewOnly(t.title));
  if (!rows.length) return null;
  const since = addDaysYmd(todayYmd(), -14);
  const list = rows.map(t => { const hit = officialHit(s, m, t), fixed = codeFixOf(s, t.title) != null;
    // 🧭 v289 (Broo2a): sure matches stay quiet (only in "Show all"); not-sure ones and the ones not in the list show here
    return { t, hit, extra: !hit && (fixed || (!t.code && t.sure === "clear")), check: !hit && !fixed && !(t.sure === "clear" && !t.code) || (!!hit && !fixed && t.sure === "probable" && String(t.auto || t.added || "") >= since) }; });
  const check = [...list.filter(x => x.check && !x.hit && !x.extra), ...list.filter(x => x.check && (x.hit || x.extra))];
  return { s, m, list, check };
}
function codeCheckHtml(kid, f) {
  const D = codeCheckData(kid, f);
  if (!D) return "";
  const { s, m, list, check } = D;
  const opts = m.units.map(u => `<optgroup label="${safe(u.title)}">${u.parts.map(p => { const t = m.list.find(x => x.unit === u.title && x.title === p);
    return t ? `<option value="${safe(t.code)}">${safe(p)}</option>` : ""; }).join("")}</optgroup>`).join("");
  // 🎨 v282 (Broo2a's design, 8 Dec): face + title card on top; each topic = a white card, big green "Match it" (opens the official
  // list), then one row of small pills: Keep as extra · Delete · Is it <sibling>'s?
  const sel = (t, label, cls) => `<label class="mf9-pick ${cls}"><span>${label}</span><select data-ccpick="${safe(t.id)}" aria-label="Pick the official topic for ${safe(t.title)}"><option value="">${label}…</option>${opts}</select></label>`;
  const pill = (attr, id, text) => `<button class="mf9-pill" ${attr}="${safe(id)}">${text}</button>`;
  // 🧭 v282 (Broo2a): not in this kid's list → maybe a brother's or sister's topic: "Is it Banah's?" moves it there
  const sibs = kidsList().filter(k => k.id !== kid && sibSubjectOf(k.id, f.name));
  const sibPills = t => sibs.map(k => pill("data-ccsib", `${t.id}|${k.id}`, `Is it ${safe(kidNameOf(k.id))}'s?`)).join("");
  const from = t => t.from ? `<small class="mf9-from">from “${safe(t.from)}”</small>` : "";
  // 🧭 v284 matched by itself (key words / saved answer) → "Matched by key words" + Undo · best guesses → one tap confirms
  const how = t => t.auto && t.code && codeFixOf(s, t.title) == null ? " " : "";   // (matched by itself: Undo shows; how it matched is not said)
  const guesses = t => { const g = (t.sug || []).map(c => m.list.find(o => o.code === c)).filter(Boolean);
    return g.length ? `<div class="mf9-sug"><small>Best guesses, tap to confirm:</small>${g.map((o, i) => `<button class="mf9-g ${i ? "" : "top"}" data-ccsug="${safe(t.id)}|${safe(o.code)}">${safe(o.title)}</button>`).join("")}</div>` : ""; };
  // 🧭 v289 not sure → matched anyway (never blocks), but a visible yellow hint: "We matched this to <unit> › <topic>. Wrong? Tap Change."
  const unsure = (t, hit) => hit && t.code && t.sure === "probable" && codeFixOf(s, t.title) == null;
  const unitOf = hit => { const o = m.list.find(x => x.code === hit.code) || hit; return o.unit || ""; };
  const row = ({ t, hit, extra }) => hit || extra
    ? unsure(t, hit)   // 🧭 v290 (Broo2a): not sure = the title + a small "!"; a tap opens a bubble with the match, Change and Undo
      ? `<div class="mf9-item mf9-unsure"><div class="mf9-trow"><b>${safe(t.title)}</b><details class="mf9-q"><summary aria-label="Not sure: see the match">!</summary>
          <div class="mf9-bub"><p>Matched to <b>${safe(unitOf(hit))}</b> › ${safe(hit.title)}</p><div class="mf9-pills">${sel(t, "Change", "small")}${pill("data-ccundo", t.id, "↩ Undo")}</div></div></details></div>${from(t)}</div>`
      : `<div class="mf9-item"><b>${safe(t.title)}</b>${from(t)}<span class="mf9-eq ${hit ? "" : "x"}">${hit ? `= ${safe(hit.title)} ✓` : "Extra, not counted"}</span>${how(t)}
        <div class="mf9-pills">${how(t) ? pill("data-ccundo", t.id, "↩ Undo") : ""}${sel(t, "Change", "small")}${hit && !how(t) ? pill("data-ccextra", t.id, "Keep as extra") : ""}${pill("data-ccdel", t.id, "Delete")}</div></div>`
    : `<div class="mf9-item"><b>${safe(t.title)}</b>${from(t)}<small class="mf9-nf">Not in the official list</small>
        ${guesses(t)}${sel(t, (t.sug || []).length ? "Something else" : "Match it", "big")}
        <div class="mf9-pills">${pill("data-ccextra", t.id, "Keep as extra")}${pill("data-ccdel", t.id, "Delete")}${sibPills(t)}</div></div>`;
  const rest = list.filter(x => !check.includes(x)), shown = ccAll ? [...check, ...rest] : check, u = userById(kid), face = charPic(u, "happy");
  return `<div class="cc9 mf9"><div class="mf9-head">${face ? `<span class="mf9-face"><img src="${face}" alt=""></span>` : `<span class="mf9-face mf9-emo">${letterFace(u)}</span>`}
      <span><h3>Matched for you</h3><p>${check.length ? "Everything is matched by itself. A ! means not sure: tap it to see the match." : `All ${list.length} school topics are matched. 👍`}</p></span></div>
    <div class="mf9-count"><span class="cc9-n">${check.length}</span></div>${matchOldHtml(kid, f)}
    ${shown.map(row).join("")}${rest.length ? `<button class="cc9-more" data-ccall>${ccAll ? "Show less" : `Show all ${list.length} school topics`}</button>` : ""}</div>`;
}
// 💬 The kid's character + one sentence on top of Curriculum match
function curSayHtml(kid, f) {
  const u = userById(kid), D = codeCheckData(kid, f), C = curCounts(kid, f);
  const nf = D ? D.check.filter(x => !x.hit && !x.extra).length : 0, n = D ? D.check.length : 0;
  const say = n ? `${numWord(n)} ${n === 1 ? "match" : "matches"} to check, then all set!`
    : C ? (!C.notYet.length ? `All ${C.total} topics covered! 🎉` : `${numWord(C.covered.length + C.ahead.length)} covered, ${numWord(C.notYet.length).toLowerCase()} still to come!`) : "";
  if (!say) return "";
  const pic = charPic(u, n || nf ? "think" : "proud");
  return `<div class="bm7-say cm9-say">${pic ? `<span class="bm7-pic"><img src="${pic}" alt=""></span>` : `<span class="sh7-emo">${letterFace(u)}</span>`}<p>${safe(say)}</p></div>`;
}
function codeFixSave(id, code) {
  const s = schoolFor(schoolKid), t = s.curr[id];
  if (!t || !isParentDevice()) return;
  if (code) t.code = code; else delete t.code;
  t.sure = "clear"; delete t.other; delete t.sug; delete t.auto; t.mby = "you";
  setCodeFix(s, t.title, code || "-");
  if (code) matchLearn(schoolKid, t.sub, t.title, code);   // 🧭 v282 (the shared table learns it: the same words match by themselves, for every family)
  ccOpen = "";
  writeData(); render();
}
document.addEventListener("change", e => { const id = e.target.dataset && e.target.dataset.ccpick; if (id && e.target.value) codeFixSave(id, e.target.value); });
// ---------- 🧭 v284 TOPIC MATCHING, TWO LAYERS (Broo2a, 8 Dec) ----------
// Every school names its topics its own way ("Ratio › Simplify ratios (Do Now)"). The official list is never changed.
// 1. KEY WORDS (no AI, runs by itself on a parent's device): the topic's key words (no school prefix "Ratio ›", no "(Do Now)",
//    no filler words like "understand", "the", "of") against each official topic's short name + official text.
//    Strong and clear → matched by itself (shown in Matched for you with Undo). Weak, or 2 close ones → "Best guesses" to tap.
// 2. AI (a parent's tap, "Ask the AI"): only the topics the key words couldn't solve. The AI server checks its saved table
//    first (words another family already confirmed → matched at once); else the AI SUGGESTS one topic: a parent confirms with one tap.
// Always: a confirmed match is remembered (s.codeFix + the server's shared table), so the same words match by themselves next time.
let matchBusy = "", matchOld = "";
const MATCH_MIN = 0.7;   // (the AI this sure → matched by itself, shown with Undo; less → its best guess, a parent confirms)   // (matchOld = the "Ask the AI" tap that is working)
const KW_STOP = new Set(["understand", "understanding", "know", "knowing", "learn", "learning", "recognise", "recognize", "identify", "describe",
  "explain", "explore", "exploring", "introduce", "introducing", "intro", "introduction", "basic", "basics", "simple", "the", "of", "a", "an", "and",
  "or", "to", "in", "on", "for", "with", "by", "from", "into", "about", "using", "use", "how", "what", "why", "when", "is", "are", "be", "it", "its",
  "their", "do", "now", "starter", "plenary", "recap", "review", "revision", "revise", "practice", "practise", "lesson", "part", "week", "unit",
  "day", "task", "activity", "worksheet", "homework", "quiz", "test", "check", "new", "more", "some", "all", "different", "including", "e", "g", "eg", "etc"]);
// 🧭 v288 (Broo2a): match by MEANING: the heading words count too ("Ratio ›"), the unit names count, words that mean the
// same thing become one word (unitary method = proportion = ratio), and NEVER match by itself when the main subject word
// (the heading, or a subject word like "ratio" / "fractions") isn't in that official topic, its text or its unit.
const KW_PHRASES = [[/unitary method|direct proportion|inverse proportion|best buy/g, " ratio "], [/times[- ]?tables?/g, " timestable multiply "],
  [/place[- ]value/g, " placevalue "], [/term[- ]to[- ]term|nth term/g, " sequence "], [/long division|short division|bus stop/g, " divide "],
  [/column addition/g, " add "], [/column subtraction/g, " subtract "], [/number line/g, " numberline "], [/states of matter/g, " matter "],
  [/food chains?|food webs?/g, " foodchain "], [/pie charts?|bar charts?|bar graphs?|line graphs?|tally charts?|pictograms?|frequency tables?/g, " data "],
  [/do now|starter|plenary|\bwilf\b|\bwagoll\b|\blo\b/g, " "]];
const KW_GROUPS = [[/^(ratio|ratios|proportion|proportional|proportionality|unitary|rate|rates|scale|scaling)$/, "ratio"],
  [/^(percent|percentage|percentages|%)$/, "percent"], [/^(fraction|fractions|fractional|numerator|denominator)$/, "fract"],
  [/^(decimal|decimals|tenths|hundredths|thousandths)$/, "decim"],
  [/^(equation|equations|expression|expressions|formula|formulae|formulas|algebra|algebraic|variable|variables|unknown|unknowns)$/, "algebr"],
  [/^(angle|angles|degree|degrees|protractor)$/, "angle"], [/^(statistic|statistics|data|survey|graph|graphs|chart|charts|average|averages|mean|median|mode)$/, "data"],
  [/^(probability|chance|likely|likelihood|outcome|outcomes)$/, "prob"], [/^(pound|pence|penny|dirham|dirhams|fils|coin|coins|money|cost|price|change)$/, "money"],
  [/^(clock|clocks|oclock|time|times?table)$/, "time"], [/^(partition|partitioning|decompose|split)$/, "split"],
  [/^(share|sharing|shared|group|grouping)$/, "divid"], [/^(length|lengths|measure|measuring|measurement|measurements|metre|metres|centimetre|centimetres|millimetre|kilometre|km|cm|mm)$/, "measur"],
  [/^(mass|weight|weigh|gram|grams|kilogram|kilograms|kg)$/, "mass"], [/^(capacity|volume|litre|litres|millilitre|millilitres|ml)$/, "capac"],
  [/^(force|forces|friction|gravity|push|pull|magnet|magnets|magnetic|magnetism)$/, "force"], [/^(electricity|electric|electrical|circuit|circuits|current|voltage|battery|bulb)$/, "electr"],
  [/^(cell|cells|cellular|organelle|organelles|nucleus)$/, "cell"], [/^(digestion|digestive|nutrient|nutrients|nutrition|diet|diets|food|vitamin|vitamins|protein|carbohydrate|carbohydrates)$/, "nutri"],
  [/^(photosynthesis|plant|plants|leaf|leaves|flower|flowers|root|roots)$/, "plant"], [/^(solid|solids|liquid|liquids|gas|gases|matter|particle|particles)$/, "matter"],
  [/^(energy|energies)$/, "energy"], [/^(sound|sounds|vibration|vibrations|pitch|volume?)$/, "sound"], [/^(light|shadow|shadows|reflection|refraction)$/, "light"]];
const KW_SUBJECT = new Set(KW_GROUPS.map(g => g[1]).filter(r => !["split", "divid", "time"].includes(r)));   // (the "main subject words")
const kwRoot = w => { const r = KW_GROUPS.find(([re]) => re.test(w)); return r ? r[1] : curRoot(w); };
// A text's key words: the meaning phrases first, no brackets, no filler words, same-meaning words made one
function kwBag(text) {
  let t = " " + lowerT(text).replace(/\([^)]*\)|\[[^\]]*\]/g, " ") + " ";
  KW_PHRASES.forEach(([re, to]) => { t = t.replace(re, to); });
  return [...new Set(topicWords(t).filter(w => !KW_STOP.has(w)).map(kwRoot).filter(w => w.length > 1).map(w => /^\d+$/.test(w) || KW_GROUPS.some(g => g[1] === w) ? w : curStem(w)))];
}
// A school title → { tail: the topic's own words, head: the heading words ("Ratio ›") }
function kwWords(t, head) {
  const parts = String(t || "").split(/›|>|»|:/).filter(x => x.trim()), tail = parts.length ? parts[parts.length - 1] : "";
  return kwBag(head ? parts.slice(0, -1).join(" ") : tail);
}
const kwRowBags = new WeakMap();
const kwRowOf = t => { if (!kwRowBags.has(t)) kwRowBags.set(t, { S: new Set(kwBag(t.title)), U: new Set(kwBag(t.unit || "")), F: new Set(kwBag(t.full || "")) }); return kwRowBags.get(t); };
// Does the official topic t agree on the MAIN subject word? (the heading's words, else the subject words of the title)
function kwAgree(title, t) {
  const H = kwWords(title, true), main = H.length ? H : kwWords(title).filter(w => KW_SUBJECT.has(w));
  if (!main.length) return true;
  const { S, U, F } = kwRowOf(t);
  return main.some(w => S.has(w) || U.has(w) || F.has(w));
}
// The official topics a school topic fits best: [{ t, sc, agree }] best first (sc 0 … 1)
function kwRank(title, list) {
  const A = kwWords(title), H = kwWords(title, true).filter(w => !A.includes(w));
  if (!A.length && !H.length) return [];
  // 🧭 v343 (Broo2a, 1 Jan 2027: "Sharing equally" went to Tenths because Tenths' long official text says "dividing"):
  // a word only in the long official text counts less, and a topic needs at least one word in its NAME or its unit
  const val = (w, b) => b.S.has(w) ? 1 : b.U.has(w) ? 0.8 : b.F.has(w) ? 0.4 : 0;
  return (list || []).filter(t => { const b = kwRowOf(t); return [...A, ...H].some(w => b.S.has(w) || b.U.has(w)); }).map(t => { const b = kwRowOf(t);
    const got = A.reduce((n, w) => n + val(w, b), 0) + 0.6 * H.reduce((n, w) => n + val(w, b), 0), of = A.length + 0.6 * H.length;
    const back = b.S.size ? A.filter(w => b.S.has(w)).length / b.S.size : 0;
    return { t, sc: Math.min(1, got / of * 0.85 + back * 0.15), agree: kwAgree(title, t) || (A.length > 0 && A.every(w => b.S.has(w))) }; })   // (v343 its own words ARE the topic's name: the heading doesn't matter)
    .filter(x => x.sc >= 0.25).sort((x, y) => (y.sc + (y.agree ? 0.1 : 0)) - (x.sc + (x.agree ? 0.1 : 0)));
}
const KW_STRONG = 0.7, KW_GAP = 0.15;
// (not matched yet and not looked at yet: no code, no parent's pick, not "other"; whatever an older version said about it)
const needsKw = (s, t) => t.src !== "ws" && !t.other && !isReviewOnly(t.title) && !t.code && !t.mby && codeFixOf(s, t.title) == null;
// The key words on ONE topic t (saved data) of map m: strong + same main word → matched by itself; else its best guesses (after the AI's own guess)
// 🧭 v289 (Broo2a: "no parent taps, the unit matters more than the exact topic"): UNIT FIRST. The best unit = the one whose
// topics fit best (same main word only); then the closest topic inside it. Strong + clear → "clear" (quiet, Undo);
// otherwise still matched, but "probable" (a visible "Wrong? Tap Change" hint). Nothing of the same main word fits → not in the list.
const KW_MIN = 0.3;
function kwOne(t, m) {
  const r = kwRank(t.title, m.list).filter(x => x.agree && x.sc >= KW_MIN);
  if (!r.length) { t.sure = "none"; if (!t.mby) t.mby = "kw"; delete t.sug; return; }
  const unitSc = new Map();
  r.forEach(x => { const u = x.t.unit || "", v = unitSc.get(u) || []; v.push(x.sc); unitSc.set(u, v); });
  const usc = v => Math.max(...v) + 0.05 * Math.min(v.length - 1, 3);   // (its best topic, a little more when several fit)
  const unit = [...unitSc.entries()].sort((a, b) => usc(b[1]) - usc(a[1]))[0][0];
  const inUnit = r.filter(x => (x.t.unit || "") === unit), top = inUnit[0], next = r.find(x => x !== top);
  const strong = top.sc >= KW_STRONG && (!next || top.sc - next.sc >= KW_GAP || (next.t.unit || "") === unit && top.sc - next.sc >= KW_GAP / 2);
  const ai = (t.sug || []).map(c => m.list.find(o => o.code === c)).find(o => o && (o.unit || "") === unit);   // (the AI's own guess in that unit wins)
  t.code = (ai || top.t).code; t.sure = strong && !ai ? "clear" : "probable"; t.auto = todayYmd(); if (!t.mby) t.mby = "kw"; delete t.sug;
}
// Key words on every topic of one kid that nothing solved yet (no AI, or the AI didn't answer): true = something changed
function kwMatchKid(kid) {
  const s = schoolOf(kid);
  let changed = false;
  Object.keys(s.subjects || {}).forEach(sid => { const m = mapOf(s, sid);
    if (!m || !m.official) return;
    topicsOf(s, sid).filter(t => needsKw(s, t)).forEach(row => { kwOne(schoolFor(kid).curr[row.id], m); changed = true; }); });
  return changed;
}
// 🧭 v284 (Broo2a: "first the AI, then key words"). From render, a parent's device, in the background:
// 1. the AI (with the server's saved answers first) on the topics not matched yet, one subject at a time, once each;
// 2. key words on whatever the AI couldn't solve, or on everything when the AI isn't on / didn't answer.
let kwTimer = 0, matchErr = "";   // (matchErr = why the AI didn't answer last time, shown in Matched for you)
const matchTried = new Set();   // ("kid|topic id" sent to the AI this session: a failed call doesn't repeat on every render)
const aiAskable = (s, sid) => topicsOf(s, sid).filter(t => t.src !== "ws" && !t.other && !isReviewOnly(t.title) && !t.code && codeFixOf(s, t.title) == null && t.mby !== "ai" && t.mby !== "table");
function autoMatchSoon() {
  if (kwTimer || matchBusy || !isParentDevice() || hasDraft()) return;
  kwTimer = setTimeout(async () => {
    kwTimer = 0;
    if ([mergeEnglishBits(), moveWrongSubjects()].some(Boolean)) { writeData(); render(); }
    if (aiOkNow() && aiReady() && !aiStop && relistOnce()) writeData();
    if (aiOkNow() && aiReady() && !aiStop) for (const kid of Object.keys(data.school || {})) {
      const s = schoolOf(kid);
      for (const sid of Object.keys(s.subjects || {})) {
        const m = mapOf(s, sid);
        if (!m || !m.official) continue;
        const ids = aiAskable(s, sid).filter(t => !matchTried.has(kid + "|" + t.id)).map(t => t.id);
        if (!ids.length) continue;
        ids.forEach(id => matchTried.add(kid + "|" + id));
        matchBusy = kid + "|" + sid;
        try { matchErr = await matchTopics(kid, sid, ids); } finally { matchBusy = ""; }
        render();
        return autoMatchSoon();   // (the next subject)
      }
    }
    if (Object.keys(data.school || {}).map(kwMatchKid).some(Boolean)) { writeData(); render(); }
  }, 1500);
}
async function matchPost(body) {
  if (!aiOkNow() || !aiReady() || aiStop) return { err: !aiOkNow() ? "AI not switched on" : "no internet or not signed in" };
  try {
    const token = await cloud.user.getIdToken();
    const res = await fetch(AI_URL + "/match", { method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => null);
    if (out && Number.isFinite(out.used) && Number.isFinite(out.limit)) saveAiUsage(out.used, out.limit);
    if (res.ok && out && out.result && Array.isArray(out.result.matches)) return out.result;
    return { err: `${res.status}${out && out.error ? ": " + String(out.error).slice(0, 120) : ""}` };   // (the server's own words, shown to the parent)
  } catch (e) { return { err: String(e && e.message || e).slice(0, 120) }; }
}
const matchBody = (kid, sid, m) => ({ ...kidInfo(kid), subject: (schoolOf(kid).subjects[sid] || {}).name || "", list: m.key,
  official: m.list.map(t => [t.code, t.unit, t.title, t.full.slice(0, 300)]) });
// Layer 2: the topics key words couldn't solve → the server. Its saved table (words already confirmed) → matched at once (with Undo);
// the AI's answer → the first "best guess" (a parent confirms). → "" = it answered, else why not
async function matchTopics(kid, sid, ids) {
  const s = schoolFor(kid), m = mapOf(s, sid);
  if (!m || !m.official || !m.key || !ids.length || !isParentDevice()) return "nothing to ask";
  const rows = ids.map(id => ({ id, t: s.curr[id] })).filter(x => x.t).slice(0, 120);
  const r = await matchPost({ ...matchBody(kid, sid, m), topics: rows.map(x => x.t.title) });
  if (r.err) return r.err;
  r.matches.forEach((x, i) => { const row = rows[i], t = row && schoolFor(kid).curr[row.id];
    if (!t || !x || lowerT(x.title) !== lowerT(t.title) || t.code) return;
    const code = x.code && m.list.some(o => o.code === x.code) ? x.code : "", conf = Math.max(0, Math.min(1, Number(x.confidence) || 0));
    t.mby = x.from === "table" ? "table" : "ai"; t.conf = Math.round(conf * 100) / 100; t.sure = "none";
    const row2 = code && m.list.find(o => o.code === code);
    if (code && (x.from === "table" || (conf >= MATCH_MIN && kwAgree(t.title, row2)))) { t.code = code; t.sure = "clear"; t.auto = todayYmd(); delete t.sug; }
    else if (code && conf >= 0.4 && kwAgree(t.title, row2)) { t.code = code; t.sure = "probable"; t.auto = todayYmd(); delete t.sug; }   // (v289: matched, with the "Wrong?" hint)
    else { if (code) t.sug = [code, ...(t.sug || []).filter(c => c !== code)].slice(0, 3); kwOne(t, m); } });   // (then the key words)
  writeData(); render();
  return "";
}
// 🔄 v288 "Match again" (parents): every topic of this subject that a parent didn't pick goes through the AI + key words again
// 🔄 v343 older "not in the list" topics that the key words now place (a bigger list, stricter words): one tap, never by itself
function matchNewCount(kid, f) {
  const s = schoolOf(kid), m = mapOf(s, f.id);
  if (!m || !m.official || !isParentDevice()) return 0;
  return topicsOf(s, f.id).filter(t => !isWsTopic(t) && !t.other && !t.code && t.sure === "none" && codeFixOf(s, t.title) == null
    && kwRank(t.title, m.list).some(x => x.agree && x.sc >= KW_MIN)).length;
}
const matchNewHtml = (kid, f) => { const n = matchBusy ? 0 : matchNewCount(kid, f);
  return n ? `<div class="mf9-new" role="status"><p>🔄 <b>${n} older ${n === 1 ? "topic" : "topics"}</b> may fit ${safe(kidNameOf(kid))}'s official list now.</p><button class="mf9-again" data-matchagain="${safe(f.id)}">🔄 Match again</button></div>` : ""; };
const matchOldHtml = (kid, f) => isParentDevice() ? `${matchBusy === kid + "|" + f.id ? `<p class="mf9-busy">🤖 Matching topics…</p>`
  : `<button class="mf9-again" data-matchagain="${safe(f.id)}">🔄 Match again</button>`}` : "";
function matchAgain(kid, sid) {
  if (!isParentDevice() || matchBusy) return;
  matchReset(kid, sid);
  writeData(); render();
  toast("🔄 Matching again…", 2500);
}
// (the topics a parent didn't pick and the upload didn't match clearly: back to "not matched yet", so the AI + key words look again)
function matchReset(kid, sid) {
  const s = schoolFor(kid);
  topicsOf(s, sid).forEach(row => { const t = s.curr[row.id];
    if (!t || t.src === "ws" || codeFixOf(s, t.title) != null || (t.code && !t.auto && t.mby === "you")) return;
    if (t.code && !t.auto && t.sure === "clear" && t.mby !== "kw" && t.mby !== "ai" && t.mby !== "table") return;   // (the upload's own clear match stays)
    delete t.code; delete t.sure; delete t.mby; delete t.sug; delete t.auto; delete t.conf;
    matchTried.delete(kid + "|" + row.id); });
  matchErr = "";
}
// 🔄 v343 (Broo2a, 1 Jan 2027: "let ADROS do it without the parents pressing"): when a kid's official list CHANGES
// (another year, curriculum, or a bigger list like British English Years 3+4), that subject is matched again ONCE, by itself.
// s.listSeen[subject] = the list it was last matched on. Before v343 nothing was saved: a list bigger than the kid's own year = changed.
const listSig = m => `${m.key}#${m.list.length}`;
function relistOnce() {
  let changed = false;
  Object.keys(data.school || {}).forEach(kid => { const s = schoolOf(kid);
    Object.keys(s.subjects || {}).forEach(sid => { const m = mapOf(s, sid);
      if (!m || !m.official || !m.key) return;
      const seen = (s.listSeen || {})[sid], sig = listSig(m);
      if (seen === sig) return;
      const [file, year, subj] = m.key.split("|"), own = olFiles[file] ? (((olFiles[file].years || {})[year] || {})[subj] || []).reduce((n, u) => n + u[1].length, 0) : m.list.length;
      const s2 = schoolFor(kid);
      if (seen || own !== m.list.length) matchReset(kid, sid);
      s2.listSeen = { ...(s2.listSeen || {}), [sid]: sig }; changed = true; }); });
  return changed;
}
// Undo an automatic match (key words or saved answer): back to "not in the list", its match becomes the first best guess
function kwUndo(id) {
  const s = schoolFor(schoolKid), t = s.curr[id];
  if (!t || !isParentDevice() || !t.code) return;
  t.sug = [t.code, ...(t.sug || []).filter(c => c !== t.code)].slice(0, 3);
  delete t.code; delete t.auto; t.sure = "none";
  writeData(); render();
  toast("↩️ Undone. Pick the right topic below it.", 3000);
}
// 🧭 v282 "Is it Banah's?": the sibling's subject with the same name (or null)
const sibSubjectOf = (sib, name) => { const ss = schoolOf(sib).subjects || {}; return Object.keys(ss).find(id => lowerT(ss[id].name) === lowerT(name)) || null; };
// Moves a school topic to a sibling's same subject (its files + worksheet links go too), then matches it to THAT kid's official list
async function moveTopicToSib(id, sib) {
  if (!isParentId(me)) return;
  const s = schoolFor(schoolKid), t = s.curr[id], f = t && s.subjects[t.sub], sid = f && sibSubjectOf(sib, f.name);
  if (!t || !sid) return toast(`${kidNameOf(sib)} has no ${f ? f.name : "such"} subject yet.`, 3500);
  const to = schoolFor(sib), have = Object.values(to.curr || {}).find(x => x.sub === sid && lowerT(x.title) === lowerT(t.title));
  const nid = have ? null : (to.curr[id] ? id + "s" : id);
  if (nid) { const x = { ...t, sub: sid }; delete x.code; delete x.sure; delete x.conf; delete x.other; delete x.mby; delete x.sug; delete x.auto; to.curr = to.curr || {}; to.curr[nid] = x; }
  delete s.curr[id];
  s.currGone = [...new Set([...(s.currGone || []), id])].slice(-300);
  writeData(); render();
  const m = mapOf(to, sid);
  if (!nid || !m || !m.official) return toast(`➡️ Moved to ${kidNameOf(sib)}'s ${f.name}.`, 3500);
  toast(`➡️ Moved to ${kidNameOf(sib)}'s ${f.name}. It gets matched to ${kidNameOf(sib)}'s list now.`, 4000);
}
// (a parent's own pick → the server's shared table; no AI, nothing counted)
function matchLearn(kid, sid, title, code) {
  const m = mapOf(schoolOf(kid), sid);
  if (m && m.official && m.key) matchPost({ ...matchBody(kid, sid, m), topics: [], learn: [{ text: title, code }] });
}
// 🌍 The brief: ✅ done and matched · ⏭️ the next lesson · ⚠️ the risks (behind / weak) · 🔜 coming later · ➕ extra (not in the curriculum)
function curBriefData(kid, f) {
  const s = schoolOf(kid), m = mapOf(s, f.id);
  if (!m || !m.list.length) return null;
  const rows = topicRows(kid, s, f), done = r => r.info.results.length > 0;
  const bestOf = new Map(rows.map(r => [r.id, officialHit(s, m, r)]));   // (📖 v274 by CODE when the topic has one)   // (🔧 v217 each school topic counts for ONE official topic, its best match)
  const off = m.list.map((t, i) => { const hits = rows.filter(r => bestOf.get(r.id) === t), mine = hits.filter(r => !isWsTopic(r)), tried = hits.filter(done);   // (🏫 v343 worksheet practice counts as practised, not as school)
    const pct = tried.length ? Math.round(tried.reduce((n, r) => n + meanPct(r.info.results.slice(-3).map(x => x.pct)), 0) / tried.length) : null;
    return { ...t, i, mine, practised: tried.length > 0, pct, weak: tried.some(r => r.st === "needs") || (pct != null && pct < 60) }; });
  // Where the class is: the official "now" topics (else: the last topic he has). Before it and not practised = ⚠️ behind; after it = 🔜 later.
  const lastNow = off.reduce((n, t) => t.now ? t.i : n, -1), firstNow = off.findIndex(t => t.now);
  const lastDone = off.reduce((n, t) => t.practised || t.mine.length ? t.i : n, -1), cut = firstNow >= 0 ? firstNow : lastDone + 1, after = firstNow >= 0 ? lastNow : lastDone;
  // (📖 v273 an official list has no "class is here" yet (Rule 5 waits): no guessing "behind" from the last practised topic)
  const matched = off.filter(t => t.practised), behind = m.official ? [] : off.filter(t => !t.practised && !t.mine.length && t.i < cut), later = off.filter(t => !t.mine.length && t.i > after);
  const weak = off.filter(t => t.weak), inSchool = off.filter(t => t.mine.length && !t.practised && !t.now);
  // 📍 now in class = the official "now" topics · ⏭️ the next lesson = the first topic after them that isn't practised yet
  const nowList = off.filter(t => t.now), nextUp = off.filter(t => t.i > lastNow && !t.practised).slice(0, 3);
  const next3 = nextUp.length ? nextUp : off.filter(t => !t.practised).slice(0, 3);
  const extra = rows.filter(r => !bestOf.get(r.id) && !isWsTopic(r));
  const pctAll = Math.round(matched.length / off.length * 100);
  // (v162: one simple screen: the bar, where the class is, what's not done yet + ONE button; the rest folded)
  const notDone = [...behind, ...inSchool, ...nowList.filter(t => !t.practised && !behind.includes(t) && !inSchool.includes(t))];
  const toDo = (notDone.length ? notDone : next3).slice(0, 4).map(t => t.title);
  return { off, matched, behind, later, weak, inSchool, nowList, next3, extra, pctAll, notDone, toDo };
}
function curBriefHtml(kid, f) {
  const B = curBriefData(kid, f);
  if (!B) return "";
  const { off, matched, weak, nowList, next3, extra, pctAll, notDone } = B;
  const late = notDone.filter(t => !t.practised && !t.now), toDo = (late.length ? late : next3).slice(0, 4).map(t => t.title);   // (📏 the same "should be done by now" as Benchmark)
  const card = (cls, title, list, fn) => `<div class="cm9-card ${cls}"><h3>${title} <span class="cc9-n">${list.length}</span></h3>${list.map(fn).join("")}</div>`;
  const wrow = (t, sub) => `<div class="cm9-row"><b>${safe(t.title)}</b>${sub ? `<small>${safe(sub)}</small>` : ""}</div>`;
  const fold = (cls, title, list, fn) => list.length ? `<details class="cm9-fold ${cls}"><summary><b>${title}</b><span class="cc9-n">${list.length}</span><i>›</i></summary><div class="cm9-in">${list.map(fn).join("")}</div></details>` : "";
  const cc = codeCheckHtml(kid, f);
  return `${curSayHtml(kid, f)}<h2 class="cm9-h">Curriculum match</h2>${matchNewHtml(kid, f)}${cc}
    <h2 class="cm9-h">This year's topics</h2>
    <div class="cm9-prog"><div class="cur-bar" role="img" aria-label="${pctAll}% done"><i style="width:${Math.max(pctAll, matched.length ? 4 : 0)}%"></i></div>
      <p><b>${matched.length} of ${off.length}</b> covered (${pctAll}%) · <b>${off.length - matched.length}</b> not yet</p></div>
    ${nowList.length ? `<div class="cm9-next now"><span>In class now</span>${nowList.map(t => `<b>${safe(t.title)}</b>`).join("")}</div>` : ""}
    ${next3.length ? `<div class="cm9-next"><span>Coming next</span>${next3.map(t => `<b>${safe(t.title)}</b>`).join("")}</div>` : `<div class="cm9-next"><span>All done 🎉</span><b>Every topic of the year is practised</b></div>`}
    ${late.length ? card("risk", "Should be done by now", late, t => wrow(t, [t.now ? "In class now" : "No worksheet yet", t.term].filter(Boolean).join(" · "))) : `<div class="cm9-card risk"><h3>Should be done by now <span class="cc9-n">0</span></h3><p class="cm9-none">No gaps so far. 👍</p></div>`}
    ${toDo.length ? `<button class="cm9-go" data-stnotdone="${safe(f.id)}" data-stnotdonet="${safe(toDo.map(encodeURIComponent).join("|"))}" data-aiwait="mapmake">Practise these${toDo.length > 1 ? ` (${toDo.length})` : ""}</button>` : ""}
    ${weak.length ? card("weak", "Weak marks", weak, t => wrow(t, `${t.pct}%`)) : ""}
    ${fold("ok", "Covered", matched, t => wrow(t, t.pct != null ? `${t.pct}%` : ""))}
    ${fold("extra", "Other school items (not counted)", extra, t => wrow(t, t.other ? "No learning content (a reminder, a date …)" : isReviewOnly(t.title) ? "A test or revision, no topic named" : ""))}`;
}

// 📏 v270+ ONE place counts the official topics (Benchmark, This year's topics, the tiles all use it, so the numbers always match):
// ✅ covered = practised, up to where the class is · 🚀 ahead = practised, after where the class is · ⏳ not yet = the rest
// (⚠️ "should be done by now" = the not-yet ones before where the class is: a part of ⏳ not yet)
function curCounts(kid, f) {
  const B = curBriefData(kid, f);
  if (!B) return null;
  const lastNow = B.off.reduce((n, t) => t.now ? t.i : n, -1), lastDone = B.off.reduce((n, t) => t.practised || t.mine.length ? t.i : n, -1);
  const edge = lastNow >= 0 ? lastNow : lastDone;
  const ahead = B.off.filter(t => t.practised && t.i > edge && lastNow >= 0), covered = B.off.filter(t => t.practised && !ahead.includes(t));
  const notYet = B.off.filter(t => !t.practised), late = B.notDone.filter(t => !t.practised && !t.now);
  return { B, covered, ahead, notYet, late, total: B.off.length };
}
const BM_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen", "Twenty"];
const numWord = n => BM_WORDS[n] || String(n);
let benchAll = false;   // 🌍 Extra practice: all the topics showing (else the first 12)
// 📊 The Benchmark page (Broo2a's design, 7 Dec): character + one sentence · Covered / Not yet / Ahead · a dot per topic ·
// 📊 Benchmark (🤖 a short note) · 🔄 Again (the list) · In short · 🌍 Extra practice (2 columns of tap tiles)
function benchPageHtml(kid, f) {
  const s = schoolOf(kid), m = mapOf(s, f.id), u = userById(kid), parent = isParentDevice(), label = mapLabel(kid), year = gradeOf(kid) || "";
  const head = `<div class="bm7-head">${ico3d("k-topics")}<span><h2>Benchmark</h2><small>${safe([label, year, m && m.list.length ? `${m.list.length} topics` : ""].filter(Boolean).join(" · "))}</small></span>
    <button class="sj7-back" data-stsec="curr">‹ Back</button></div>`;
  const C = curCounts(kid, f);
  if (!C) return head + `<div class="card">${mapCardHtml(kid, f)}</div>`;
  const b = s.bench[f.id], { covered, ahead, notYet, late, total } = C;
  const say = !covered.length && !ahead.length ? `Let's start! ${numWord(total)} topics this year.`
    : !notYet.length ? `All ${total} topics covered! 🎉` : `${numWord(covered.length + ahead.length)} covered, ${numWord(notYet.length).toLowerCase()} still to come!`;
  const pic = charPic(u, notYet.length <= covered.length + ahead.length ? "proud" : "think");
  const dot = t => `<i class="bm7-dot ${ahead.includes(t) ? "ah" : covered.includes(t) ? "ok" : "no"}" title="${safe(t.title)}"></i>`;
  const COLS = ["#e6f1dc", "#fde0cc", "#e1ecfa", "#fbe3e6", "#ece4f6", "#fdf0d4"];
  const list = m.list.map(t => t.title), shown = benchAll ? list : list.slice(0, 12);
  const tile = (t, i) => { const on = stMapPick.includes(t);
    return `<button class="bm7-pick ${on ? "on" : ""}" data-stmappick="${safe(encodeURIComponent(t))}" aria-pressed="${on}" style="--bg:${COLS[i % COLS.length]}"><span class="bm7-rad">${on ? "✓" : ""}</span><b>${safe(t)}</b></button>`; };
  const short = [b && b.note ? `<p>${safe(b.note)}</p>` : "",
    late.length ? `<p class="bm7-late">⚠️ ${late.length} should be done by now: ${safe(late.map(t => t.title).join(", "))}</p>` : "",
    !b || !b.note ? `<p class="hint">${parent ? "Tap Benchmark for a short summary from the AI." : "A parent can tap Benchmark for a short summary."}</p>` : ""].join("");
  return head + `<div class="bm7-say">${pic ? `<span class="bm7-pic"><img src="${pic}" alt=""></span>` : `<span class="sh7-emo">${letterFace(u)}</span>`}<p>${safe(say)}</p></div>
    ${curriculumOf(kid) ? `<p class="bm7-cur">${safe(curriculumOf(kid))}</p>` : ""}
    <div class="bm7-nums"><span class="ok"><b>${covered.length}</b>Covered</span><span class="no"><b>${notYet.length}</b>Not yet</span><span class="ah"><b>${ahead.length}</b>Ahead</span></div>
    <p class="hint bm7-what">Covered = topics of ${m && m.official ? "the official curriculum" : "this year's list"} that ${safe(u.name)} practised in ADROS. Old marks are still saved.</p>
    <div class="bm7-dots" role="img" aria-label="${covered.length} covered, ${notYet.length} not yet, ${ahead.length} ahead">${[...covered, ...ahead, ...notYet].map(dot).join("")}</div>
    ${parent ? `<div class="bm7-btns"><button class="bm7-b blue" data-stbench="${safe(f.id)}" data-aiwait="bench|${safe(f.id)}">Benchmark</button>
      ${m.official ? "" : `<button class="bm7-b gold" data-stmapload="${safe(f.id)}" data-aiwait="map|${safe(f.id)}">Again</button>`}</div>` : ""}
    <div class="bm7-short"><h3>In short</h3>${short}</div>
    <h3 class="bm7-h">Extra ${safe(label)} practice</h3>
    <p class="bm7-hint">Pick topics to practise. Results go to the profile as "${safe(label)} extra", never into the school topics.</p>
    <p class="bm7-tap">TAP THE TOPICS TO PRACTISE</p>
    <div class="bm7-grid">${shown.map(tile).join("")}</div>
    ${list.length > shown.length ? `<button class="bm7-more" data-benchall>Show ${list.length - shown.length} more</button>` : ""}
    ${stMapPick.length ? `<button class="sj7-make bm7-make" data-stmapmake="${safe(f.id)}" data-aiwait="mapmake">✏️ Make ${safe(label)} practice (${stMapPick.length})</button>` : ""}`;
}
// ---------- 📊 The parents' summary (📊 How are my kids doing?): per subject ⚪ · 🔴 · 🟢, the 🔴 topics first with ✏️ Practise ----------
function topicsSummaryHtml(kid) {
  const s = schoolOf(kid), subs = subjectList(s).filter(f => topicsOf(s, f.id).length);
  if (!subs.length) return `<p class="sc-empty">No school topics yet. They come from ⬆️ Upload topic in 🎒 School.</p>`;
  // (🎨 v281 Broo2a's design, picture 10: a colour card per subject with its picture, white count pills, white rows with a red dot, the % and a yellow Practise)
  return subs.map(f => { const rows = topicRows(kid, s, f), n = k => rows.filter(t => t.st === k).length, red = rows.filter(t => t.st === "needs");
    const ic = subjectIcon3d(f.name), col = SUBJ_TILE_COL[ic] || ["#fbefdc", "#e9cfa6"];
    return `<div class="st-sum tp9" style="--aw-bg:${col[0]};--aw-edge:${col[1]}"><p class="tp9-head"><span class="awl9-ic">${ico3d(ic)}</span><b>${safe(f.name)}</b></p>
      <p class="tp9-chips"><span><i class="tp9-dot new"></i>${n("new")} not practised</span><span><i class="tp9-dot needs"></i>${n("needs")} needs work</span><span><i class="tp9-dot ok"></i>${n("mastered")} mastered</span></p>
      ${red.length ? `<ul class="learn-weak tp9-list">${red.map(t => `<li><span class="tp9-t"><i class="tp9-dot needs"></i><b>${safe(t.title)}</b></span><small class="tp9-pct">${meanPct(t.info.results.slice(-3).map(x => x.pct))}%</small>
        <button class="pill tp9-go" data-learntp="${safe(kid)}|${safe(f.id)}|${safe(encodeURIComponent(t.title))}|school" data-aiwait="ltp|${safe(kid)}|${safe(t.title)}">Practise</button></li>`).join("")}</ul>` : ""}</div>`; }).join("");
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("#scr-school button");
  if (!b) return;
  const ds = b.dataset;
  if (ds.stup !== undefined) return openUpload(ds.stup);
  if ("stws" in ds) { stWs = !stWs; schoolFresh = true; return render(); }
  if ("stfiles" in ds) { stFiles = !stFiles; schoolFresh = true; return render(); }
  if (ds.stfilter) { stFilter = ds.stfilter; stOpen = null; return render(); }
  if (ds.enfocus) { const [sid, part] = ds.enfocus.split("|"), f = schoolOf(schoolKid).subjects[sid];   // (🔤 v343 English focus)
    if (f) { if (part) f.enFocus = part; else delete f.enFocus; writeData(); render(); toast(part ? `✏️ English worksheets: only ${part} from now on.` : "✏️ English worksheets: mixed again.", 3000); } return; }
  if (ds.sthist) { stOpen = stOpen === ds.sthist ? null : ds.sthist; return render(); }
  if ("stmake" in ds) return makeFromTopics();
  if (ds.stdel) return deleteTopics([ds.stdel]);
  if (ds.ccopen) { ccOpen = ccOpen === ds.ccopen ? "" : ds.ccopen; return render(); }   // (📖 v274 Your school topics: change · show all)
  if ("ccall" in ds) { ccAll = !ccAll; return render(); }
  if (ds.ccextra) return codeFixSave(ds.ccextra, "");
  if (ds.ccundo) return kwUndo(ds.ccundo);   // 🧭 v284
  if (ds.matchagain) return matchAgain(schoolKid, ds.matchagain);   // 🔄 v288
  if (ds.ccsug) { const [id, code] = ds.ccsug.split("|"); return codeFixSave(id, code); }
  if (ds.ccsib) { const [id, sib] = ds.ccsib.split("|"); return moveTopicToSib(id, sib); }
  if (ds.ccdel) return deleteTopics([ds.ccdel]);
  if ("stdelpick" in ds) return deleteTopics([...stPick]);
  if (ds.stoffpick) { stPick = [...new Set([...stPick, ...ds.stoffpick.split(",").filter(Boolean)])]; return render(); }
  if (ds.stleft) { stPick = ds.stleft.split(",").filter(Boolean).slice(0, 4); return makeFromTopics(); }   // (📌 left behind: practise them)
  if (ds.sessmore) return moreQuestions(ds.sessmore);
  if (ds.sessdone) return sessionDone(ds.sessdone);
  if ("stcmp" in ds) { stCmp = !stCmp; return render(); }
  if ("cmpall" in ds) { cmpAll = !cmpAll; return render(); }
  if (ds.cmppr) { const [sid, t] = ds.cmppr.split("|"); return cmpPractise(schoolKid, sid, decodeURIComponent(t)); }
  if (ds.stmapload) return loadMap(schoolKid, ds.stmapload);
  if ("benchall" in ds) { benchAll = !benchAll; return render(); }
  if (ds.stbench) return benchmark(schoolKid, ds.stbench);
  if (ds.stmappick) { const t = decodeURIComponent(ds.stmappick); stMapPick = stMapPick.includes(t) ? stMapPick.filter(x => x !== t) : [...stMapPick, t].slice(0, 8); return render(); }
  if (ds.stmapnotyet) { const bn = schoolOf(schoolKid).bench[ds.stmapnotyet]; stMapPick = bn ? bn.not_yet.slice(0, 8) : []; return render(); }
  if (ds.stmapmake) return mapPractice(schoolKid, ds.stmapmake);
  if (ds.stnotdone) { stMapPick = (ds.stnotdonet || "").split("|").filter(Boolean).map(decodeURIComponent); return mapPractice(schoolKid, ds.stnotdone); }
});
$("scr-school").addEventListener("change", e => {
  const id = e.target.dataset && e.target.dataset.sttick;
  if (!id) return;
  stPick = e.target.checked ? [...new Set([...stPick, id])] : stPick.filter(x => x !== id);
  render();
});

// ---------- 📰 School newsletter → 📌 school dates, 📰 This week (+ a week review per subject), 🔔 reminders ----------
// /newsletter gives back { week_label, events: [{ date, time, title, note }], subjects: [{ subject, topics }], reminders: [text] }
// (the newsletter's files are only read, not kept)
let nl = null;   // the open box: { kid, items: [{ name, kind, url, size }], result, err }
function openNewsletter() {
  if (!schoolKid || !exists(me)) return;
  nl = { kid: schoolKid, items: [], result: null, err: aiReady() ? "" : "🔌 " + AI_OFF + "." };
  $("nlModal").hidden = false;
  drawNewsletter();
}
function closeNewsletter() { $("nlModal").hidden = true; nl = null; }
function drawNewsletter() {
  if (!nl) return;
  const res = nl.result, kids = isParentId(me) ? kidsList() : [], nlSibs = res ? eventSiblings(nl.kid) : [];
  const body = res
    // The review: week label, each school date with a tick (ticked), what's in This week, the reminders
    ? [h("p", { class: "print-hint" }, `For ${kidNameOf(nl.kid)}${res.week_label ? " · " + res.week_label : ""}. Untick what you don't want.`),
       res.events.length ? h("ul", { class: "list nl-events" }, res.events.map((e, i) => h("li", null,
         h("label", { class: "checkline" }, h("input", { type: "checkbox", checked: true, data: { nlev: i } }),
           h("span", null, h("b", null, `📌 ${shortDate(e.date)}${e.time ? " · " + clock(toMin(e.time), true) : ""}`), " " + e.title,
             e.note ? h("small", null, e.note) : null)),
         nlSibs.length ? h("label", { class: "checkline aw-all" }, h("input", { type: "checkbox", checked: WHOLE_SCHOOL.test(e.title), data: { nlall: i } }),
           h("small", null, `👨‍👩‍👧 Also for ${nlSibs.map(kidNameOf).join(" & ")}`)) : null)))
         : h("p", { class: "sc-empty" }, "No school dates in this newsletter."),
       nlSibs.length && res.events.length ? noSchoolNote() : null,
       ...newsletterTopicsNodes(nl),
       res.subjects.length ? h("p", { class: "hint" }, "📰 On Friday after school, a week review worksheet is made for each subject on these topics.") : null,
       res.reminders.length ? h("p", { class: "hint" }, "🔔 Reminders: " + res.reminders.join(" · ")) : null,
       h("div", { class: "err" }, nl.err),
       h("div", { class: "btnrow" }, h("button", { class: "primary", data: { nladd: "" } }, "✅ Add to the plan"), h("button", { data: { nlclose: "" } }, "Close"))]
    // Step 1: the kid (Bro2a) and the file
    : [h("p", { class: "print-hint" }, "Add the newsletter (photo, PDF, PowerPoint or Word). 🤖 finds the school dates and this week's topics."),
       kids.length ? h("div", { class: "chips" }, kids.map(x => { const c = colorsOf(x);
         return h("button", { type: "button", class: "chip" + (x.id === nl.kid ? " on" : ""), style: `--soft:${c.soft};--ink:${c.ink}`,
                              "aria-pressed": String(x.id === nl.kid), data: { nlkid: x.id } }, h("span", { class: "e" }, x.avatar && isCharId(x.avatar) ? h("img", { class: "face-img face-av", src: avatarSrc(x.avatar), alt: "" }) : letterOf(x)), x.name); })) : null,
       h("div", { class: "sc-photo-row", style: "margin:12px 0 4px" }, h("button", { type: "button", class: "pill", data: { nlpick: "" } }, "📷 Add the newsletter"),
         h("span", { class: "ai-size" }, nl.items.length ? `${nl.items.length} ${nl.items.length === 1 ? "file" : "files"}` : "")),
       nl.items.length ? h("ul", { class: "list" }, nl.items.map((x, i) => h("li", null, h("span", { class: "uemoji" }, FILE_EMOJI[x.kind]),
         h("div", { class: "what" }, x.name, h("small", null, sizeText(x.size))),
         h("button", { type: "button", class: "x", "aria-label": "Remove " + x.name, data: { nldel: i } }, "✕")))) : null,
       h("div", { class: "err" }, nl.err),
       h("div", { class: "btnrow" }, h("button", { class: "primary", data: { nlread: "", aiwait: "newsletter" } }, "🤖 Read it"), h("button", { data: { nlclose: "" } }, "Close"))];
  $("nlBody").replaceChildren(...body.filter(Boolean));
  showAiWait();
}
async function addNewsletterFiles(files) {
  const box = nl;
  if (!box) return;
  const problems = [];
  for (const file of files) {
    const { r, problem } = await readForAi(file);
    if (problem) problems.push(problem);
    if (r) box.items.push(r);
  }
  if (nl !== box) return;
  const total = box.items.reduce((n, x) => n + bytesOf(x.url), 0);
  box.err = problems.length ? problems.join(" ") : total > AI_MAX ? tooBigText(total) : "";
  drawNewsletter();
}
// "09:30", "9:30 am", "2:15 PM" → "09:30" / "14:15" ("" when there's no time)
function hmOf(x) {
  const m = aiTxt(x, 20).match(/^(\d{1,2})[:.](\d{2})\s*([ap]\.?m\.?)?/i);
  if (!m) return "";
  let hr = Number(m[1]);
  if (m[3] && /p/i.test(m[3]) && hr < 12) hr += 12;
  if (m[3] && /a/i.test(m[3]) && hr === 12) hr = 0;
  const t = `${String(hr).padStart(2, "0")}:${m[2]}`;
  return isHm(t) ? t : "";
}
function cleanNewsletter(r) {
  return { week_label: aiTxt(r.week_label, 60),
           events: aiObjs(r.events, 30).map(e => ({ date: isYmd(e.date) ? e.date : "", time: hmOf(e.time), title: aiTxt(e.title, 80), note: aiTxt(e.note, 300) }))
             .filter(e => e.date && e.title),
           subjects: aiObjs(r.subjects, 12).map(x => ({ subject: aiTxt(x.subject, 30), topics: aiArr(x.topics, 12).map(t => aiTxt(t, 80)).filter(Boolean) }))
             .filter(x => x.subject && x.topics.length),
           reminders: aiArr(r.reminders, 10).map(t => aiTxt(t, 200)).filter(Boolean) };
}
async function readNewsletter() {
  const box = nl;
  if (!box) return;
  if (!box.items.length) { box.err = "Add the newsletter first (📷 Add the newsletter)."; return drawNewsletter(); }
  const total = box.items.reduce((n, x) => n + bytesOf(x.url), 0);
  if (total > AI_MAX) { box.err = tooBigText(total); return drawNewsletter(); }
  let files;
  try { files = await aiFilesFor(box.items); }
  catch (err) { box.err = aiFileError(err); return drawNewsletter(); }
  const r = await callAi("newsletter", { files, ...kidInfo(box.kid), today: todayYmd() }, "newsletter");
  if (!r || nl !== box) return;
  box.result = cleanNewsletter(r);
  box.tp = newsletterTopics(box.kid, box.result);
  box.err = "";
  drawNewsletter();
}
// 📚 v211 (Broo2a): the newsletter's topics, per subject, to tick into 📚 My topics (the curriculum):
// [{ subject, sid (its folder, "" = a new subject), topics: [{ title, same (already there as …), off (not in the official curriculum) }] }]
function newsletterTopics(kid, res) {
  const s = schoolOf(kid);
  return res.subjects.map(x => { const sid = folderIdFor(s, x.subject) || "", have = sid ? topicsOf(s, sid) : [];
    return { subject: sid ? s.subjects[sid].name : x.subject, sid, topics: x.topics.map(t => { const hit = have.find(y => sameTopicTitle(y.title, t));
      return { title: t, same: hit ? hit.title : "", off: !hit && sid ? topicOffCurr(s, sid, t) : false }; }) }; });
}
function newsletterTopicsNodes(box) {
  const tp = box.tp || [];
  if (!tp.length) return [h("p", { class: "sc-empty" }, "📚 No subject topics found in this newsletter.")];
  const offN = tp.reduce((n, g) => n + g.topics.filter(t => t.off).length, 0);
  return [h("h3", { class: "ph-group" }, "📚 Add to the curriculum"),
    h("p", { class: "print-hint" }, `☑ Ticked = add it to ${kidNameOf(box.kid)}'s 📚 My topics. ☐ Untick = don't add it.`),
    offN ? h("p", { class: "aw-off-box", role: "alert" }, `⚠️ ${offN} ${offN === 1 ? "topic is" : "topics are"} not in ${kidNameOf(box.kid)}'s official curriculum. Is this the right kid's newsletter?`) : null,
    ...tp.map((g, gi) => h("div", { class: "nl-tp" }, h("p", { class: "nl-tp-sub" }, h("b", null, g.subject), g.sid ? null : h("small", null, " 🆕 new subject")),
      h("ul", { class: "list aw-topics" }, g.topics.map((t, ti) => h("li", { class: t.same ? "aw-same" : null }, h("label", { class: "checkline" },
        h("input", { type: "checkbox", checked: true, ...(t.same ? { disabled: true } : {}), data: { nltp: gi + "|" + ti } }),
        h("span", null, h("b", null, t.title), t.same ? h("small", null, `✅ Already added${lowerT(t.same) === lowerT(t.title) ? "" : ` as “${t.same}”`}`)
          : t.off ? h("small", { class: "aw-off" }, `⚠️ Not in ${kidNameOf(box.kid)}'s ${g.subject} curriculum`) : null)))))))].filter(Boolean);
}
// "Week 6" → 6 (otherwise the week number of the year)
function weekNumberOf(label) {
  const m = String(label).match(/week\s*(\d{1,2})/i);
  if (m) return Number(m[1]);
  const d = new Date(), t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}
// 📚 Topics into a subject's 📚 My topics (⚪ new), with the same "no doubles" check as everywhere (sameTopicTitle). → how many were new
function addSchoolTopics(s, sid, titles, added) {
  if (!s.curr) s.curr = {};
  const have = topicsOf(s, sid);
  let n = 0;
  titles.forEach(t => {
    const title = String(t || "").trim().slice(0, 80);
    if (!title || have.some(x => sameTopicTitle(x.title, title))) return;
    const id = topicIdOf(sid, title);
    s.curr[id] = { sub: sid, title, note: "", added, files: [], by: me };
    have.unshift({ id, ...s.curr[id] });
    n++;
  });
  return n;
}
// 📰 THE WEEKLY NEWSLETTER REMINDER (a parent's home): on Friday, Saturday and Sunday (Dubai time), for each kid whose newsletter for the
// coming week (Monday … Sunday) isn't in yet. "📰 Upload" opens the newsletter box for that kid; "Remind me later" hides it until the
// app is opened again (this device, that day). It stops once that kid's newsletter for that week is in (their 📰 This week).
let nlLater = { date: "", kids: [] };
function newsletterDue() {
  if (!isParentDevice() || !feat("newsletter")) return [];
  const d = dubaiNow().date, wd = weekdayOf(d);
  if (wd < 4) return [];
  const monday = addDaysYmd(d, 7 - wd);   // (the coming week)
  if (nlLater.date !== d) nlLater = { date: d, kids: [] };
  return kidsList().filter(k => { const w = schoolOf(k.id).week; return !(w && w.start === monday) && !nlLater.kids.includes(k.id); });
}
function newsletterNudgeHtml() {
  return newsletterDue().map(k => `<div class="card nl-nudge" style="--c:${colorsOf(k).color}"><p>📰 Upload this week's school newsletter for ${safe(k.name)} so ${safe(k.name)}'s study matches what school will cover.</p>
    <div class="btnrow"><button class="primary" data-nlnudge="${safe(k.id)}">📰 Upload the newsletter</button><button data-nllater="${safe(k.id)}">Remind me later</button></div></div>`).join("");
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-nlnudge], [data-nllater]");
  if (!b) return;
  if (b.dataset.nllater) { nlLater.kids.push(b.dataset.nllater); return render(); }
  schoolKid = b.dataset.nlnudge;
  openNewsletter();
});
// ✅ Add to the plan: the ticked 📌 school dates (no doubles), 📰 This week + 🔔 reminders, then a 📰 week review per subject
async function addNewsletter() {
  const box = nl;
  if (!box || !box.result) return;
  const kid = box.kid, s = schoolFor(kid), res = box.result, same = x => x.trim().toLowerCase();
  const picked = [...$("nlBody").querySelectorAll("input[data-nlev]:checked")].map(x => res.events[Number(x.dataset.nlev)]).filter(Boolean);
  const alsoAll = new Set([...$("nlBody").querySelectorAll("input[data-nlall]:checked")].map(x => res.events[Number(x.dataset.nlall)]));
  let added = 0;
  picked.forEach(e => { if (putSchoolDate([kid, ...(alsoAll.has(e) ? eventSiblings(kid) : [])], e)) added++; });   // (no doubles)
  // This week = the week of today (on Friday / Saturday / Sunday: the coming week, that starts on Monday)
  const now = new Date();
  if ((now.getDay() + 6) % 7 >= 4) now.setDate(now.getDate() + 7);
  const start = mondayOf(now), end = new Date(fromYmd(start)), n = weekNumberOf(res.week_label);
  end.setDate(end.getDate() + 6);
  // 📚 v211: only the TICKED topics go into each subject's 📚 My topics (⚪ new, no doubles), so next week's worksheets follow them.
  //    The week's reviews and previews use the ticked ones + the ones already there (an unticked new one was not a real topic).
  const tick = new Set([...$("nlBody").querySelectorAll("input[data-nltp]:checked")].map(x => x.dataset.nltp));
  const tp = box.tp || newsletterTopics(kid, res);
  const subjects = tp.map((g, gi) => ({ name: g.subject, add: g.topics.filter((t, ti) => tick.has(gi + "|" + ti)).map(t => t.title),
      keep: g.topics.filter((t, ti) => tick.has(gi + "|" + ti) || t.same).map(t => t.title) }))
    .filter(x => x.keep.length).map(x => { const sid = ensureFolder(s, x.name); return { sid, subject: s.subjects[sid].name, topics: x.keep, add: x.add }; });
  const told = [];
  const newTopics = subjects.reduce((sum, x) => { const ids = x.add.map(t => topicIdOf(x.sid, t));
    if (s.currGone) s.currGone = s.currGone.filter(id => !ids.includes(id));   // (added again on purpose)
    const n = addSchoolTopics(s, x.sid, x.add, start); if (n) told.push(`${n} in ${x.subject}`); return sum + n; }, 0);
  s.week = { label: res.week_label, n, start, end: ymd(end), subjects: subjects.map(x => ({ subject: x.subject, topics: x.topics })), reminders: res.reminders };
  writeData();
  closeNewsletter();
  if (screen === "school") { schoolKid = kid; goSchool("home"); }
  // 📰 v179 (Broo2a): the Week {n} reviews are made AFTER the week is taught: on its Friday after school (from 3 PM Dubai), not now
  if (subjects.length) {
    const fri = addDaysYmd(start, 4);
    s.reviewDue = [...(s.reviewDue || []).filter(x => x.start !== start), { n, label: res.week_label, start, fri, subjects: subjects.map(x => ({ subject: x.subject, topics: x.topics })) }].slice(-3);
    writeData();
  }
  // 📖 v191 (Broo2a): next week's PREVIEW worksheets, on the parents' day + time before the week starts (⚙️ Settings, default Sunday 9 AM)
  const pv = previewDateFor(start);
  if (subjects.length && pv) {
    s.previewDue = [...(s.previewDue || []).filter(x => x.start !== start), { n, label: res.week_label, start, on: pv, subjects: subjects.map(x => ({ subject: x.subject, topics: x.topics })) }].slice(-3);
    writeData();
  }
  toast(`📰 Added ${added} school ${added === 1 ? "date" : "dates"}${newTopics ? `. 📚 ${newTopics} new ${newTopics === 1 ? "topic" : "topics"} (${told.join(", ")})` : ""}${subjects.length && pv ? `. 📖 The previews come ${dayMon(pv)}` : ""}${subjects.length ? `. The week reviews come on Friday ${dayMon(addDaysYmd(start, 4))} after school.` : ""}`, 6000);
}
// 📰 Friday after school (a parent's device opens the app from Friday 3 PM on): each waiting week review, one per subject.
//    🔴 needs-work topics of that week get more of the worksheet. (Older than 2 weeks: dropped, not made.)
const REVIEW_FROM = 15 * 60;
let reviewsMaking = false;
async function maybeMakeWeekReviews() {
  if (reviewsMaking || !isParentDevice() || !aiReady() || (cloud.enabled && !cloud.ready) || hasDraft()) return;
  const d = dubaiNow().date, after = x => d > x.fri || (d === x.fri && dubaiMinutes() >= REVIEW_FROM);
  const jobs = [];
  kidsList().forEach(k => { const s = schoolOf(k.id); (s.reviewDue || []).filter(after).forEach(x => jobs.push({ kid: k.id, x })); });
  if (!jobs.length) return;
  reviewsMaking = true;
  jobs.forEach(j => { const s = schoolFor(j.kid); s.reviewDue = (s.reviewDue || []).filter(y => y.start !== j.x.start); });   // (taken first: never made twice)
  writeData();
  try {
    let made = 0, tried = 0;
    for (const j of jobs) {
      if (daysBetween(j.x.fri, d) > 14) continue;
      for (const y of j.x.subjects) {
        tried++;
        const s = schoolOf(j.kid), f0 = folderOf(s, y.subject), f = f0 && { ...f0 }, rows = f ? topicRows(j.kid, s, f) : [];
        const sections = y.topics.map(t => { const row = rows.find(r => sameTopicTitle(r.title, t)), needs = row && row.st === "needs";
          return { topic: t, minutes: needs ? 10 : 5, focus: row && needs ? topicWeak(row.info) : [], kind: needs ? "needs_work" : row && row.st === "mastered" ? "review" : "practising" }; });
        if (await newWorksheet(j.kid, y.subject, y.topics, REVIEW_COUNT, "week_review", "review", { title: `📰 Week ${j.x.n} review`, part: `📰 Week ${j.x.n}`, sections }, false)) made++;
      }
    }
    if (tried) toast(made === tried ? `📰 ${made} week ${made === 1 ? "review is" : "reviews are"} ready in 📝 Worksheets!` : `📰 ${made} of ${tried} week reviews were made.`, 4500);
    if (made && screen === "school") render();
  } finally { reviewsMaking = false; }
}
// 📖 v191 PREVIEW: { day 0–6 (0 = Monday), time } from data.previewAt ("6|09:00" = Sunday 9 AM; "" = off)
const previewAtOf = () => { const v = data.previewAt === undefined ? "6|09:00" : data.previewAt; if (!v) return null; const [d, t] = v.split("|"); return { day: Number(d), time: t }; };
// (the date of the preview day just before the week that starts on "start" (a Monday); on or before the day before it)
function previewDateFor(start) {
  const p = previewAtOf(); if (!p) return "";
  for (let d = addDaysYmd(start, -1), i = 0; i < 7; d = addDaysYmd(d, -1), i++) if (weekdayOf(d) === p.day) return d;
  return "";
}
let previewsMaking = false;
// (a parent's device, from the preview day + time on: one preview worksheet per subject of next week)
async function maybeMakePreviews() {
  if (previewsMaking || !isParentDevice() || !aiReady() || (cloud.enabled && !cloud.ready) || hasDraft()) return;
  const p = previewAtOf(), d = dubaiNow().date, now = dubaiMinutes(); if (!p) return;
  const due = x => d > x.on || (d === x.on && now >= toMin(p.time));
  const jobs = [];
  kidsList().forEach(k => (schoolOf(k.id).previewDue || []).filter(due).forEach(x => jobs.push({ kid: k.id, x })));
  if (!jobs.length) return;
  previewsMaking = true;
  jobs.forEach(j => { const s = schoolFor(j.kid); s.previewDue = (s.previewDue || []).filter(y => y.start !== j.x.start); });   // (taken first: never made twice)
  writeData();
  try {
    let made = 0, tried = 0;
    for (const j of jobs) {
      if (d > addDaysYmd(j.x.start, 4)) continue;   // (the week is nearly over: too late for a preview)
      for (const y of j.x.subjects) {
        tried++;
        if (await newWorksheet(j.kid, y.subject, y.topics, WS_COUNT, "preview", "preview", { title: `📖 Week ${j.x.n} preview`, part: `📖 Week ${j.x.n} preview` }, false)) made++;
      }
    }
    if (tried) toast(made === tried ? `📖 ${made} next-week ${made === 1 ? "preview is" : "previews are"} ready in 📝 Worksheets!` : `📖 ${made} of ${tried} previews were made.`, 4500);
    if (made && screen === "school") render();
  } finally { previewsMaking = false; }
}
// 📝 v191 TEST COMING UP: a 📌 school date that is a test / quiz / exam / assessment, for one subject (its name is in the title or note)
const TEST_WORDS = /\b(test|quiz|exam|assessment|end of unit|unit check|spelling check|mock)\b|اختبار|امتحان/i;
function testsAhead(kid, days = 3) {
  const s = schoolOf(kid), d = dubaiNow().date, subs = subjectList(s, true);
  return Object.entries(s.events || {}).filter(([, e]) => e.date > d && e.date <= addDaysYmd(d, days) && TEST_WORDS.test(`${e.title} ${e.note || ""}`))
    .map(([id, e]) => ({ id, ...e, f: subs.find(f => new RegExp(`\\b${f.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(`${e.title} ${e.note || ""}`)) }))
    .filter(x => x.f);
}
// (the topics a test is about: that subject's school topics of the last 3 weeks, newest first; at most 8)
const testTopics = (s, f, date) => topicsOf(s, f.id).filter(t => t.added && t.added >= addDaysYmd(date, -21)).map(t => t.title).slice(0, 8);
let revMaking = false;
// (a parent's device: 2 days before the test, one revision worksheet on its topics; each test once)
async function maybeMakeRevisions() {
  if (revMaking || !isParentDevice() || !aiReady() || (cloud.enabled && !cloud.ready) || hasDraft()) return;
  const jobs = [];
  kidsList().forEach(k => testsAhead(k.id, 2).forEach(t => { if (!(schoolOf(k.id).revDone || []).includes(t.id)) jobs.push({ kid: k.id, t }); }));
  if (!jobs.length) return;
  revMaking = true;
  jobs.forEach(j => { const s = schoolFor(j.kid); s.revDone = [...(s.revDone || []), j.t.id].slice(-30); });
  writeData();
  try {
    let made = 0;
    for (const j of jobs) {
      const s = schoolOf(j.kid), topics = testTopics(s, j.t.f, j.t.date);
      if (!topics.length) continue;
      if (await newWorksheet(j.kid, j.t.f.name, topics, WS_COUNT, "revision", "revision", { title: `📝 ${j.t.title} revision`, part: `📝 ${j.t.title} (${dayMon(j.t.date)})` }, false)) made++;
    }
    if (made) toast(`📝 ${made} test revision ${made === 1 ? "worksheet is" : "worksheets are"} ready in 📝 Worksheets!`, 4500);
    if (made && screen === "school") render();
  } finally { revMaking = false; }
}
// ---------- 📌 v193 COMING UP: school dates of today and tomorrow (with their note: "bring headphones"), and tests / assessments up
// to 3 days ahead, on the kid's home and the parents' home · a 🔔 News reminder the day before · ⏳ countdown on the calendar ·
// ✏️ a practice test for a test, quiz, exam or assessment (CAT4 too) ----------
const isTestEvent = e => TEST_WORDS.test(`${e.title} ${e.note || ""}`) || /\bcat ?4\b|\bmock\b|\bcheck\b/i.test(e.title);
function comingUp(kid) {
  const d = todayYmd(), s = data.school[kid];
  if (!s || !exists(kid)) return [];
  return Object.entries(s.events || {}).map(([id, e]) => ({ id, kid, ...e, days: Math.round((fromYmd(e.date) - fromYmd(d)) / 864e5) }))
    .filter(e => e.days >= 0 && (e.days <= 1 || (e.days <= 3 && isTestEvent(e))))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || ""));
}
const whenWord = n => n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
function comingLineHtml(e, showKid) {
  const ws = e.trial && aiDocs.worksheets[e.trial];
  const btn = !isTestEvent(e) ? "" : ws ? `<button class="pill" data-evopen="${safe(e.kid)}|${safe(e.trial)}">📝 Open the practice test</button>`
    : `<button class="pill" data-evtrial="${safe(e.kid)}|${safe(e.id)}" data-aiwait="trial|${safe(e.id)}">✏️ Make a practice test</button>`;
  return `<li class="cu-line${e.days === 0 ? " now" : ""}"><b>${whenWord(e.days)}${e.time ? ` ${clock(toMin(e.time), true)}` : ""} · ${safe(e.title)}</b>${showKid ? ` <small>(${safe(kidNameOf(e.kid))})</small>` : ""}
    ${e.note ? `<span class="cu-note">👉 ${safe(e.note)}</span>` : ""}${btn ? `<div class="btnrow">${btn}</div>` : ""}</li>`;
}
function comingCardHtml(list, showKid) {
  return list.length ? `<div class="card cu-card"><h3>📌 Coming up from school</h3><ul>${list.map(e => comingLineHtml(e, showKid)).join("")}</ul></div>` : "";
}
// ⏳ On the calendar: the days before a test say how many days are left
function countdownHtml(date, who) {
  if (date < todayYmd()) return "";
  return Object.entries(data.school).filter(([kid]) => exists(kid) && (!who || who === kid || isParentId(who)))
    .flatMap(([kid, s]) => Object.values(s.events || {}).filter(e => isTestEvent(e) && e.date > date && e.date <= addDaysYmd(date, 3)).map(e => ({ kid, ...e })))
    .map(e => { const n = Math.round((fromYmd(e.date) - fromYmd(date)) / 864e5), u = userById(e.kid);
      return `<div class="k-countdown" title="${safe(`${e.title} (${u.name})`)}">⏳ ${who === e.kid ? "" : faceHtml(u) + " "}${n === 1 ? `${safe(e.title)} tomorrow` : `${safe(e.title)} in ${n} days`}</div>`; }).join("");
}
// ✏️ The practice test: the subject in its title (its school topics of the last 3 weeks), CAT4 = the 4 reasoning parts, else the title itself
async function makeTrial(kid, id) {
  const s = schoolOf(kid), e = s.events && s.events[id];
  if (!e) return;
  const subs = subjectList(s, true), text = `${e.title} ${e.note || ""}`;
  const f = subs.find(x => new RegExp(`\\b${x.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text));
  const cat4 = /\bcat ?4\b/i.test(text);
  const subject = f ? f.name : cat4 ? "Reasoning" : e.title.slice(0, 30);
  const topics = f ? (testTopics(s, f, e.date).length ? testTopics(s, f, e.date) : [e.title])
    : cat4 ? ["Verbal reasoning", "Non-verbal reasoning", "Quantitative reasoning", "Spatial reasoning"] : [e.title];
  const hint = `This is a practice test for "${e.title}"${e.note ? ` (${e.note})` : ""} on ${shortDate(e.date)}. Make it look and feel like the real test: the same kinds of questions, mixed difficulty, short clear instructions.`
    + (cat4 ? " CAT4 = the Cognitive Abilities Test: verbal, non-verbal, quantitative and spatial reasoning, all multiple choice, no school knowledge needed." : "");
  const wsId = await newWorksheet(kid, subject, topics, WS_COUNT, "revision", "trial|" + id, { title: `📝 ${e.title} practice test`, part: `📝 ${e.title} (${dayMon(e.date)})`, hint }, true);
  if (!wsId) return;
  schoolFor(kid).events[id].trial = wsId;
  writeData();
  render();
  toast("📝 The practice test is ready! 🖨️ Print or 📄 PDF.", 3500);
}
document.addEventListener("click", ev => {
  const o = ev.target.closest && ev.target.closest("[data-evopen]");
  if (o) { const [kid, id] = o.dataset.evopen.split("|"); if (screen !== "school" || schoolKid !== kid) openSchool(kid); return openAiDoc("worksheet", id); }
  const b = ev.target.closest && ev.target.closest("[data-evtrial]");
  if (!b) return;
  const [kid, id] = b.dataset.evtrial.split("|");
  makeTrial(kid, id);
});
// 🔔 The day before (a parent's device, once per date): a News line for everyone: "📌 Tomorrow: CAT4 Assessment (Bana) · bring …"
function maybeTellEvents() {
  if (!isParentDevice() || hasDraft()) return;
  const tomorrow = addDaysYmd(todayYmd(), 1), items = [];
  kidsList().forEach(k => { const s = data.school[k.id];
    Object.values((s && s.events) || {}).forEach(e => { if (e.date !== tomorrow || e.told) return;
      e.told = true;
      items.push(newsItem("school", `📌 Tomorrow: ${e.title} (${kidNameOf(k.id)})${e.note ? ` · ${e.note}` : ""}${isTestEvent(e) ? " · ✏️ a practice test is on the home page" : ""}`, "", k.id)); }); });
  if (!items.length) return;
  writeData();
  addNews(items);
}
// 📋 v191 MISSING TOPICS: once the school week is over (Friday from 3 PM, Dubai), a note for the parents per kid: the newsletter's
// topics of that week the kid hasn't practised yet, and the ones still 🔴 weak. Kept in the kid's 🎒 School notes, and on the
// parents' home until they tap OK.
function weekGaps(kid, w) {
  const s = schoolOf(kid), out = [];
  (w.subjects || []).forEach(x => {
    const f = folderOf(s, x.subject); if (!f) return;
    const rows = topicRows(kid, s, f), not = [], weak = [];
    x.topics.forEach(t => { const r = rows.find(y => sameTopicTitle(y.title, t)); if (!r || r.st === "new") not.push(t); else if (r.st === "needs") weak.push(t); });
    if (not.length || weak.length) out.push({ subject: f.name, not, weak });
  });
  return out;
}
function maybeTellGaps() {
  if (!isParentDevice() || hasDraft()) return;
  const d = dubaiNow().date;
  let n = 0;
  kidsList().forEach(k => {
    const s0 = schoolOf(k.id), w = s0.week;
    if (!w || !w.start || s0.gapDone === w.start) return;
    const fri = addDaysYmd(w.start, 4);
    if (d < fri || (d === fri && dubaiMinutes() < REVIEW_FROM)) return;
    const gaps = weekGaps(k.id, w), s = schoolFor(k.id);
    s.gapDone = w.start; n++;
    // (one note per subject, so it shows in that subject's 🗒️ Notes in the 🎒 School file)
    gaps.forEach(g => {
      const text = `📋 ${w.label || "Week " + (w.n || "")}: ${[g.not.length ? "not practised yet: " + g.not.join(", ") : "", g.weak.length ? "still weak: " + g.weak.join(", ") : ""].filter(Boolean).join(". ")}.`;
      s.notes[newId()] = { subject: g.subject, text: text.slice(0, 1000), date: d, by: me, gap: true };
    });
  });
  if (n) writeData();
}
// (the parents' home: the unseen 📋 notes)
const gapNotes = () => !isParentId(me) || isKidDevice() ? [] : kidsList().flatMap(k => Object.entries(schoolOf(k.id).notes || {}).filter(([, n]) => n.gap && !n.seen).map(([id, n]) => ({ kid: k.id, id, n })));
function gapCardsHtml() {
  const kids = [...new Set(gapNotes().map(x => x.kid))];
  return kids.map(kid => { const list = gapNotes().filter(x => x.kid === kid);
    return `<div class="card gap-card" style="--c:${colorsOf(userById(kid)).color}"><p><b>📋 What ${safe(kidNameOf(kid))} still needs from this school week</b></p>
    ${list.map(x => `<p><b>${safe(x.n.subject)}</b>: ${safe(x.n.text.replace(/^📋 [^:]*: /, ""))}</p>`).join("")}
    <div class="btnrow"><button class="primary" data-gapws="${safe(kid)}">📝 Make worksheets on these</button><button data-gapok="${safe(kid)}">OK</button></div>
    <p class="hint">Saved in ${safe(kidNameOf(kid))}'s 🎒 School file (each subject's 🗒️ Notes).</p></div>`; }).join("");
}
const gapSeen = kid => { const s = schoolFor(kid); Object.values(s.notes).forEach(n => { if (n.gap) n.seen = true; }); };
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-gapok], [data-gapws]"); if (!b || !isParentDevice()) return;
  if (b.dataset.gapok) { gapSeen(b.dataset.gapok); writeData(); return render(); }
  // (📝 one weak-points worksheet per subject that has missing topics: the topics themselves)
  const kid = b.dataset.gapws, w = schoolOf(kid).week; if (!w) return;
  const gaps = weekGaps(kid, w);
  gapSeen(kid); writeData(); render();
  (async () => { let made = 0; for (const g of gaps) if (await newWorksheet(kid, g.subject, [...g.not, ...g.weak].slice(0, 8), WS_COUNT, "weak_points", "gapws|" + kid, { title: `📋 ${g.subject}: catch up`, part: "📋 Catch up" }, false)) made++;
    if (made) toast(`📝 ${made} catch-up ${made === 1 ? "worksheet is" : "worksheets are"} ready in ${kidNameOf(kid)}'s 📝 Worksheets!`, 4500); })();
});
$("nlModal").addEventListener("click", e => {
  if (e.target === $("nlModal")) return closeNewsletter();
  const b = e.target.closest("button");
  if (!b || !nl) return;
  const ds = b.dataset;
  if ("nlclose" in ds) return closeNewsletter();
  if (ds.nlkid) { nl.kid = ds.nlkid; return drawNewsletter(); }
  if ("nlpick" in ds) { aiPick = "newsletter"; $("aiFile").value = ""; return $("aiFile").click(); }
  if (ds.nldel !== undefined) { nl.items.splice(Number(ds.nldel), 1); nl.err = ""; return drawNewsletter(); }
  if ("nlread" in ds) return readNewsletter();
  if ("nladd" in ds) return addNewsletter();
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("nlModal").hidden) closeNewsletter(); });

// ---------- 📥 The School work cards (in the subject folder) ----------
function workListNode(s, subject, c) {
  const list = Object.entries(s.work).map(([id, w]) => ({ id, ...w })).filter(w => sameSubject(w.subject, subject))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return h("div", { class: "card bd-card", style: "margin-bottom:18px" }, h("h2", null, "📥 School work"),
    list.length ? list.map(w => workNode(s, w, c))
      : h("p", { class: "sc-empty" }, "Nothing yet. Tap 📥 Add school work: add the PDF or photos, and 🤖 reads them for you."));
}
function workNode(s, w, c) {
  const files = w.files.filter(id => s.files[id]);
  return h("div", { class: "ai-work" },
    h("div", { class: "ai-work-top" },
      h("div", null, h("div", { class: "ai-work-title" }, "📥 " + w.title),
        h("span", { class: "ai-work-date" }, shortDate(w.date) + (w.by && w.by !== DAD && isDadNow() ? " · by " + userById(w.by).name : ""))),
      canChange(w) ? h("button", { class: "x", "aria-label": "Delete", data: { scdel: "work|" + w.id } }, "🗑️") : null),
    w.what_to_do ? h("p", { class: "ai-todo" }, "✏️ " + w.what_to_do) : null,
    w.topics.length ? h("div", { class: "ai-chips", style: `--soft:${c.soft};--ink:${c.ink};--c:${c.color}` }, w.topics.map((t, i) => h("span", { class: "ai-chip" }, t,
      h("button", { type: "button", title: "📝 Worksheet: " + t, "aria-label": "Worksheet on " + t, data: { aiws: w.id + "|" + i } }, "📝"),
      h("button", { type: "button", title: "📖 Explain: " + t, "aria-label": "Explain " + t, data: { aiex: w.id + "|" + i, aiwait: "ex|" + w.id + "|" + i } }, "📖")))) : null,
    files.length ? h("div", { class: "ai-files" }, files.map(id => h("button", { class: "linkbtn", data: { scfile: id } }, `${FILE_EMOJI[s.files[id].kind]} ${s.files[id].name}`))) : null,
    h("div", { class: "ai-btns" },
      h("button", { class: "primary", data: { aiws: w.id } }, "📝 Worksheet"),
      h("button", { data: { aiex: w.id, aiwait: "ex|" + w.id } }, "📖 Explain")));
}
// "📝 Worksheets" / "📖 Explanations" lists
function aiListCard(title, list, empty) {
  return h("div", { class: "card bd-card" }, h("h2", null, title),
    list || h("p", { class: "sc-empty" }, cloud.user ? empty : "🔌 These show when this device is online and signed in to the family account."));
}
function wsListNode(list, showSubject) {
  if (!list.length) return null;
  return h("ul", { class: "list" }, list.map(w => h("li", null, h("button", { class: "bd-file", data: { aiopen: "worksheet|" + w.id } },
    h("span", { class: "e" }, "📝"),
    h("span", { class: "what" }, w.title, h("small", null,
      [showSubject ? w.subject : "", shortDate(w.date), `${w.questions.length} questions`].filter(Boolean).join(" · ") + " · ",
      h("span", { class: "ai-status " + (w.check ? "done" : w.answers.length ? "up" : "") }, w.status + (w.check ? ` ${num(w.check.score)}/${num(w.check.max_score)}` : "")))))))) ;
}
function exListNode(list) {
  if (!list.length) return null;
  return h("ul", { class: "list" }, list.map(x => h("li", null, h("button", { class: "bd-file", data: { aiopen: "explain|" + x.id } },
    h("span", { class: "e" }, "📖"), h("span", { class: "what" }, x.title, h("small", null, shortDate(x.date) + (x.topic && x.topic !== x.title ? " · " + x.topic : "") + (madeByParent(x) ? " · " + madeByParent(x) : "")))))));
}
// Open a saved worksheet / explanation (from the lists, or right after it was made)
function openAiDoc(view, id) {
  const d = (view === "worksheet" ? aiDocs.worksheets : aiDocs.explanations)[id];
  if (!d || (view !== "worksheet" && view !== "explain")) return;
  const parent = isParentId(me) || isParentDevice();
  if (!parent && d.kid !== me) return;   // a kid only opens their own (a parent: any kid's)
  if (parent && exists(d.kid)) schoolKid = d.kid;
  const f = folderOf(schoolOf(d.kid), d.subject);
  schoolView = view; schoolSubject = f ? f.id : null; schoolDoc = id;
  schoolEdit = schoolEditId = null; schoolFresh = true; schoolReport = false; wsAnswers = false; wsFix = false;
  const st = { screen: "school", sub: view, subj: schoolSubject, doc: id };   // (⬅️ Back comes back to it)
  if (screen !== "school") { go("school"); try { history.replaceState(st, ""); } catch (e) {} }
  else { try { history.pushState(st, ""); } catch (e) {} render(); }
  window.scrollTo(0, 0);
}
// Back from a worksheet / explanation: its subject's 📝 Worksheets (or the School home)
function leaveAiDoc() { if (schoolSubject && schoolOf(schoolKid).subjects[schoolSubject]) goSchool("subject", schoolSubject, "worksheets"); else goSchool("home"); }
const notHere = () => `<div class="card"><p class="sc-empty">${cloud.user ? "It isn't here (maybe it was deleted). It shows when this device is online." : "🔌 " + AI_OFF + "."}</p></div>`;

// ---------- ▶️ YouTube / 🖨️ printable links (they open in a new tab) ----------
function aiLinksNode(d) {
  const yt = d.youtube_searches || [], pr = d.printable_searches || [];
  // 📚 v318: safe learning sites (no ads, made for kids) open straight on the topic. Not for Arabic sheets/subjects (English sites).
  const safeTopics = isArabicWs(d) ? [] : [...new Set((d.topics || [d.topic]).map(t => String(t || "").trim()).filter(Boolean))].slice(0, 2);
  if (!yt.length && !pr.length && !safeTopics.length) return null;
  if (isKidDevice()) return null;   // (🔒 v259: open web searches (YouTube, Google) only on parents' phones: kids' apps rules)
  const link = (href, text, cls) => h("a", { class: "ai-link " + cls, href, target: "_blank", rel: "noopener noreferrer" }, text);
  const many = safeTopics.length > 1;
  return h("div", { class: "card bd-card ai-links ai-narrow" },
    safeTopics.length ? [h("h2", null, "📚 Learn on safe sites"), h("p", { class: "ai-safe-note" }, "Made for kids, no ads."),
      h("div", { class: "ai-linkrow" }, safeTopics.flatMap(t => [
        link("https://www.khanacademy.org/search?page_search_query=" + encodeURIComponent(t), "🟢 Khan Academy" + (many ? ": " + t : ""), "safe ka"),
        link("https://www.bbc.co.uk/bitesize/search?q=" + encodeURIComponent(t), "🔵 BBC Bitesize" + (many ? ": " + t : ""), "safe bbc")]))] : null,
    yt.length ? [h("h2", null, "▶️ Watch on YouTube"), h("div", { class: "ai-linkrow" },
      yt.map(x => link("https://www.youtube.com/results?search_query=" + encodeURIComponent(x.query), "▶️ " + x.label, "yt")))] : null,
    pr.length ? [h("h2", null, "🖨️ Printable resources"), h("div", { class: "ai-linkrow" },
      pr.map(x => link("https://www.google.com/search?q=" + encodeURIComponent(x.query + " printable worksheet pdf"), "🖨️ " + x.label, "")))] : null);
}

// ---------- 🖨️ Printing an explanation / a brief: A4 portrait, only that sheet (📄 worksheets and answer keys: PDF only) ----------
// (The app's print style already hides everything but #printArea. A4 portrait is added just for this print.)
// ---------- 📄 PDF: a real A4 PDF made on the phone (jsPDF + html2canvas, loaded the first time it's needed; offline after that) ----------
// The sheet is drawn off-screen, each part (the title, each question, the total) becomes a picture, and the pictures go on A4 pages
// one after the other: a question is never cut in half. Page numbers at the bottom. Then: the share sheet (printer app, WhatsApp…)
// when the phone can share files, otherwise a download. (Worksheets: always WITHOUT the answers.)
const JSPDF_URL = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
const HTML2CANVAS_URL = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
const scriptLoads = {};
function loadScript(url, ready) {
  if (ready()) return Promise.resolve();
  return scriptLoads[url] = scriptLoads[url] || new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = url;
    el.onload = () => ready() ? resolve() : reject(new Error("lib"));
    el.onerror = () => { el.remove(); delete scriptLoads[url]; reject(new Error("lib")); };
    document.head.appendChild(el);
  });
}
let pdfBusy = false;
const pdfName = (...parts) => parts.filter(Boolean).join(" - ").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) + ".pdf";
// opts: header = a small part drawn at the top of EVERY page (e.g. 📅 the week's dates) · ask = show "📤 Share / ⬇️ Download" instead
async function makePdf(node, fileName, opts = {}) {
  if (pdfBusy) return;
  pdfBusy = true;
  toast("⏳ Making your PDF…", 20000);
  const stage = h("div", { class: "pdf-stage" + (opts.big ? " pdf-big" : ""), "aria-hidden": "true" }, h("div", { class: "ai-print" }, node), opts.header ? h("div", { class: "ai-print" }, opts.header) : null);
  document.body.appendChild(stage);
  try {
    await Promise.all([loadScript(JSPDF_URL, () => window.jspdf && window.jspdf.jsPDF), loadScript(HTML2CANVAS_URL, () => window.html2canvas)]);
    // The parts: each question of a list on its own, everything else as it is
    const sheet = node, parts = [];
    [...sheet.children].forEach(el => { if (el.matches("ol, ul") && el.children.length) parts.push(...el.children); else parts.push(el); });
    const pdf = new window.jspdf.jsPDF({ unit: "mm", format: "a4" }), W = 210, H = 297, M = 12, FOOT = 10, GAP = opts.big ? 0.8 : 2.5;   // (📄 worksheets: the questions close together)
    const mmPerPx = (W - 2 * M) / sheet.getBoundingClientRect().width;
    // The header on every page (drawn once, put on each page)
    let head = null;
    if (opts.header) {
      const hc = await window.html2canvas(opts.header, { scale: 2, backgroundColor: "#ffffff", logging: false, useCORS: true }), r = opts.header.getBoundingClientRect();
      head = { url: hc.toDataURL("image/jpeg", 0.92), w: r.width * mmPerPx, h: r.height * mmPerPx };
    }
    const top = () => { if (!head) return M; pdf.addImage(head.url, "JPEG", M, M, head.w, head.h); return M + head.h + GAP; };
    const room = H - M - FOOT - M - (head ? head.h + GAP : 0), roomPx = room / mmPerPx, firstY = head ? M + head.h + GAP : M;
    const place = async el => {   // one part on the page (a new page when it doesn't fit)
      const canvas = await window.html2canvas(el, { scale: 2, backgroundColor: "#ffffff", logging: false, useCORS: true });
      let w = el.getBoundingClientRect().width * mmPerPx, hgt = el.getBoundingClientRect().height * mmPerPx;
      if (hgt > room) { w *= room / hgt; hgt = room; }   // (a very tall part: made smaller to fit one page)
      if (y + hgt > H - M - FOOT && y > firstY) { pdf.addPage(); y = top(); }
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", M, y, w, hgt);
      y += hgt + GAP;
    };
    let y = top();
    for (let i = 0; i < parts.length; i++) {
      const el = parts[i];
      if (el.classList && el.classList.contains("pdf-break")) { if (y > firstY) { pdf.addPage(); y = top(); } continue; }   // (✏️ the answer sheet: a new page)
      if (!el.getBoundingClientRect().height) continue;
      // 📏 a section bar never sits alone at the bottom: it goes to the next page with its first question
      const nx = parts[i + 1];
      if (el.classList && (el.classList.contains("ws-bar") || el.classList.contains("ws-sec")) && nx && nx.getBoundingClientRect) {
        const both = (el.getBoundingClientRect().height + nx.getBoundingClientRect().height) * mmPerPx + GAP;
        if (y + both > H - M - FOOT && y > firstY) { pdf.addPage(); y = top(); }
      }
      // ✏️ the answer sheet: its own size (v178: no longer stretched to fill the page: Broo2a found the spaces too big),
      // and when it's too long it goes on over more pages.
      if (el.classList && el.classList.contains("ws-answers")) {
        if (el.getBoundingClientRect().height <= roomPx + 1) { await place(el); continue; }
        // (v157: no squeezing at all. A long answer sheet simply goes on over more pages, with BIG writing space)
        for (const pg of splitAnswerSheet(el, roomPx)) { if (y > firstY) { pdf.addPage(); y = top(); } await place(pg); }
        continue;
      }
      // (the "Now write your answers on the ANSWER SHEET" note never gets a page of its own)
      if (el.classList && el.classList.contains("ws-to-sheet") && y + el.getBoundingClientRect().height * mmPerPx > H - M - FOOT) continue;
      await place(el);
    }
    const n = pdf.getNumberOfPages();
    for (let i = 1; i <= n; i++) { pdf.setPage(i); pdf.setFontSize(9); pdf.setTextColor(120);
      pdf.text(opts.brand ? `Generated by ADROS · adrosapp.com     ${i} / ${n}` : `${i} / ${n}`, W / 2, H - 7, { align: "center" }); }   // (🏷️ v322 worksheets: on every page)
    const file = new File([pdf.output("blob")], fileName, { type: "application/pdf" });
    $("toast").hidden = true;
    if (opts.ask) pdfReadyBar(file); else await sharePdf(file);
  } catch (e) {
    noteAppError("PDF: " + String(e && e.message || e).slice(0, 160), e && e.stack);   // (📄 v317 QA report: the real reason, in ⚙️ App problems)
    toast("😕 Couldn't make the PDF. Please try again (the first time it needs the internet).", 5000);
  } finally {
    stage.remove();
    pdfBusy = false;
  }
}
// ✏️ A long answer sheet → several full-size pages (the header on each; the questions in order; the score on the last)
function splitAnswerSheet(el, roomPx) {
  const grid = el.querySelector(".as-grid"), total = el.querySelector(".ws-total"), headNode = el.firstElementChild;
  const cells = [...grid.children], pages = [el];
  grid.innerHTML = "";
  if (total) total.remove();
  let page = el, g = grid;
  for (const c of cells) {
    g.appendChild(c);
    if (page.getBoundingClientRect().height > roomPx + 8 && g.children.length > 1) {   // (+8px: a hair smaller is fine)
      c.remove();
      const bar = g.lastElementChild && g.lastElementChild.classList.contains("as-bar") && g.children.length > 1 ? g.lastElementChild : null;   // (a section bar goes with its question)
      if (bar) bar.remove();
      page = el.cloneNode(false); page.append(headNode.cloneNode(true), g = grid.cloneNode(false));
      if (bar) g.appendChild(bar);
      page.firstElementChild.querySelector("b") && (page.firstElementChild.querySelector("b").textContent = "Answer sheet (continued)");
      pages[pages.length - 1].after(page); pages.push(page);
      g.appendChild(c);
    }
  }
  if (total) { page.appendChild(total); if (page.getBoundingClientRect().height > roomPx) { total.remove();
    const last = el.cloneNode(false); last.append(total); page.after(last); pages.push(last); } }
  if (pages.length > 1) { const ins = el.querySelector(".ws-ins"); if (ins) ins.textContent = `Write the LETTER of your answer in the box. Write the other answers in the spaces. Take a clear photo of each answer page (${pages.filter(x => x.querySelector(".as-grid")).length} pages).`; }
  return pages;
}
// The share sheet when the phone can share files, otherwise a download. (Some phones only share right after a tap: then a small "📤 Share" bar.)
async function sharePdf(file) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: file.name.replace(/\.pdf$/, "") }); return; }
    catch (e) { if (e && e.name === "AbortError") return; if (e && e.name === "NotAllowedError") return pdfReadyBar(file); }
  }
  downloadFile(file);
}
function downloadFile(file) {
  const url = URL.createObjectURL(file), a = h("a", { href: url, download: file.name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast("📄 PDF saved!", 2500);
}
function pdfReadyBar(file) {
  document.querySelectorAll(".pdf-ready").forEach(x => x.remove());
  const share = h("button", { class: "primary" }, "📤 Share"), save = h("button", null, "⬇️ Download");
  const bar = h("div", { class: "pdf-ready", role: "status" }, h("span", null, "📄 Your PDF is ready"), share, save);
  share.addEventListener("click", () => {
    bar.remove();
    if (!(navigator.canShare && navigator.canShare({ files: [file] }))) return downloadFile(file);   // (a computer: no share sheet → the file)
    navigator.share({ files: [file], title: file.name }).catch(e => { if (!e || e.name !== "AbortError") downloadFile(file); });
  });
  save.addEventListener("click", () => { bar.remove(); downloadFile(file); });
  document.body.appendChild(bar);
  setTimeout(() => bar.remove(), 30000);
}
// 📄 A worksheet (never the answers) and 📋 the parents' brief
// 📄 The questions (compact) + ✏️ the ANSWER SHEET on its own last page
const worksheetPdf = w => { const node = wsSheetNode(w, false, true);
  node.append(h("div", { class: "pdf-break" }), wsAnswerSheetNode(w));
  return makePdf(node, pdfName(kidNameOf(w.kid), w.subject, w.title), { big: true, brand: true }); };
const answerKeyPdf = w => makePdf(wsKeyNode(w), pdfName(kidNameOf(w.kid), w.subject, `${w.title} answer key`), { big: true, brand: true });   // 🔑 (only the answers)
const briefPdf = kid => { const b = schoolOf(kid).brief; if (b) makePdf(briefNode(kid, b), pdfName(kidNameOf(kid), "Brief for parents", b.date)); };

function printAi(node) {
  $("printArea").replaceChildren(h("div", { class: "ai-print" }, node));
  if (!$("aiPageSize")) document.head.appendChild(h("style", { id: "aiPageSize" }, "@page { size: A4 portrait; margin: 12mm; }"));
  window.print();
}
window.addEventListener("beforeprint", () => { if (!$("printArea").querySelector(".ai-print") && $("aiPageSize")) $("aiPageSize").remove(); });
window.addEventListener("afterprint", () => {
  if (!$("printArea").querySelector(".ai-print")) return;
  $("printArea").replaceChildren();
  if ($("aiPageSize")) $("aiPageSize").remove();
});

// ---------- 📝 Make a worksheet (the small box: topics + how many questions) ----------
let wso = null;   // { kid, subject, topics, count, work, part }
function openWsOpts(kid, subject, topics, count, work, part) {
  if (!kid || !exists(me)) return;
  wso = { kid, subject, topics: topics.length ? topics : [subject], count: WS_COUNTS.includes(count) ? count : 10, work: work || null, part: part || "" };
  $("wsoHint").textContent = `${subject} for ${kidNameOf(kid)}. The answers stay hidden until you tap 🔑.`;
  $("wsoTopics").replaceChildren(...wso.topics.map((t, i) => h("label", { class: "checkline" },
    h("input", { type: "checkbox", value: i, checked: true }), h("span", null, t))));
  // 🔢 v191: the kid picks 10 or 15 questions (15 when nothing was picked before)
  const pickN = [10, 15].includes(count) ? count : WS_COUNT;
  $("wsoCount").replaceChildren(...[10, 15].map(n => h("label", null, h("input", { type: "radio", name: "wsoN", value: n, checked: n === pickN }), h("span", null, `${n} questions`))),
    h("p", { class: "hint", style: "flex-basis:100%;margin:0" }, `At ${kidNameOf(kid)}'s level.`));
  $("wsoErr").textContent = aiReady() ? "" : "🔌 " + AI_OFF + ".";
  $("wsoTr").innerHTML = wsPickHtml(kid, subject) + wsWordsHtml(kid, subject) + translateToggleHtml(kid, subject);   // 🌐 (remembered for this kid)
  $("aiWsModal").hidden = false;
  $("wsoMake").focus();
}
function closeWsOpts() { $("aiWsModal").hidden = true; wso = null; }
// From a School work card (all its topics) or one topic chip
function wsFromWork(v) {
  const [wid, i] = v.split("|"), w = schoolOf(schoolKid).work[wid];
  if (!w) return;
  const topics = i !== undefined ? [w.topics[Number(i)]].filter(Boolean) : w.topics.length ? w.topics : [w.title];
  openWsOpts(schoolKid, w.subject, topics, WS_COUNT, wid, w.title);
}
async function makeWorksheet() {
  const o = wso;
  if (!o) return;
  const topics = [...$("wsoTopics").querySelectorAll("input:checked")].map(x => o.topics[Number(x.value)]).filter(Boolean);
  if (!topics.length) return $("wsoErr").textContent = "Please tick at least one topic.";
  const picked = $("wsoCount").querySelector("input[name=wsoN]:checked"), count = picked && [10, 15].includes(Number(picked.value)) ? Number(picked.value) : WS_COUNT;
  $("wsoErr").textContent = "";
  if (wsLimitHit(o.kid, o.subject)) return closeWsOpts();   // 📝 (v222) the kid's extra worksheets a day, like every other button
  const mode = pickMode(o.kid, o.subject);   // 🔁 practice, or 🚀 challenge when it's going very well
  const r = await callAi("worksheet", { ...kidInfo(o.kid), subject: o.subject, topics, count,
                                        notes: (MODE_NOTES[mode] ? MODE_NOTES[mode] + "." : "") + ` Exactly ${count} questions.` + wsKidNote(o.kid, o.subject, mode) + wsSummaryNote(o.kid, o.subject, topics), mode, profile: profileText(o.kid, o.subject), ...schoolSystemOf(o.kid),
                                        ...learnBody(o.kid, o.subject), ...langBody(o.kid, o.subject) }, "worksheet");   // (🧠 level, skills, focus · 🇦🇪 / 🌐)
  if (!r) return;
  const ws = wsExamOrder(cleanWorksheet({ ...r, kid: o.kid, subject: o.subject, topics, count, date: todayYmd(), by: me, at: new Date().toISOString(), purpose: mode,
                              ...(langBody(o.kid, o.subject).lang ? { lang: langBody(o.kid, o.subject).lang } : {}),   // (🇦🇪 ar · 🕌 en)
                              answers: [], ...(wsBandOf(o.kid, o.subject, mode) !== "normal" ? { pick: wsBandOf(o.kid, o.subject, mode) } : {}),
                              ...(learnRead(o.kid, o.subject) ? { lvl: levelNow(learnRead(o.kid, o.subject)) } : {}), ...(o.work ? { work: o.work } : {}), ...(o.part ? { part: o.part } : {}) }));
  if (!ws) return toast("🤖 The worksheet came back empty. Please try again.", 4000);
  delete ws.check;
  const id = newId();
  aiSave("worksheets", id, ws);
  if (wso === o) closeWsOpts();
  openAiDoc("worksheet", id);
  toast("📝 Your worksheet is ready!", 2500);
}
$("aiWsModal").addEventListener("click", e => {
  if (e.target === $("aiWsModal")) return closeWsOpts();
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "wsoCancel") return closeWsOpts();
  if (b.id === "wsoMake") return makeWorksheet();
});
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!$("aiWorkModal").hidden) closeWork();
  if (!$("aiWsModal").hidden) closeWsOpts();
});

// ---------- 📝 The worksheet page ----------
const ptsText = n => `${num(n)} ${n === 1 ? "pt" : "pts"}`;
const wsTotal = w => w.questions.reduce((n, q) => n + q.points, 0);
// The sheet itself (on screen, and the same on paper). Answers only when showAns (never on the printed worksheet).
// 🔗 MATCHING in two columns: column 1 "1. item" (with an empty box to write a letter in), column 2 "A. match" (أ ب ج … on an Arabic
// sheet). From the worksheet's left / right; older ones: each option split on " - ", " – ", ":" or "→", column 2 shuffled (always the same
// way, so the screen, the PDF and the answer key agree). Not possible → null (shown as before). The key: each box's right letter.
const MATCH_LETTERS = { en: "ABCDEFGHI".split(""), ar: ["أ", "ب", "ج", "د", "ه", "و", "ز", "ح", "ط"] };
function matchCols(q, ar) {
  const L = ar ? MATCH_LETTERS.ar : MATCH_LETTERS.en;
  if (q.left && q.left.length && q.right && q.right.length) {
    const key = {};
    String(q.answer || "").replace(/(\d+)\s*[-–—:→=.)]?\s*([A-Za-zء-ي])/g, (m, n, l) => { key[n] = /[a-z]/i.test(l) ? l.toUpperCase() : l; });
    return { left: q.left, right: q.right, letters: L, key };
  }
  const parts = q.options.map(o => o.split(/\s+[-–—]\s+|\s*:\s*|\s*→\s*/));
  if (parts.length < 2 || parts.length > 8 || parts.some(p => p.length !== 2 || !p[0].trim() || !p[1].trim())) return null;
  const left = parts.map(p => p[0].trim()), rights = parts.map(p => p[1].trim());
  let order = rights.map((_, i) => i).sort((a, b) => hash36(rights[a] + "|" + q.number).localeCompare(hash36(rights[b] + "|" + q.number)));
  if (order.every((x, i) => x === i)) order = [...order.slice(1), order[0]];   // (never in the same order as column 1)
  const key = {};
  left.forEach((_, i) => { key[i + 1] = L[order.indexOf(i)]; });
  return { left, right: order.map(i => rights[i]), letters: L, key };
}
function matchNode(q, ar, showAns) {
  const m = q.kind === "matching" && matchCols(q, ar);
  if (!m) return null;
  return h("table", { class: "ws-match" }, h("tbody", null, Array.from({ length: Math.max(m.left.length, m.right.length) }, (_, i) => h("tr", null,
    h("td", { class: "wm-l" }, m.left[i] != null ? [h("span", { class: "wm-box", "aria-label": "Write a letter" }, showAns ? m.key[i + 1] || "" : ""), h("b", null, `${i + 1}.`), " ", m.left[i]] : ""),
    h("td", { class: "wm-r" }, m.right[i] != null ? [h("b", null, `${m.letters[i]}.`), " ", m.right[i]] : "")))));
}
// 🇦🇪 An Arabic worksheet: right-to-left · 🌐 question_ar: small and grey under its question, right-to-left · the header: Name · Subject · Date
// compact (📄 the PDF): small, no writing lines, choices with letters A B C …: the kid answers on the ✏️ ANSWER SHEET (the last page)
const OPT_LETTERS = "ABCDEFGHIJ";
const isChoiceQ = q => q.options.length > 0 && q.kind !== "matching" && q.kind !== "ordering";
// 🔢 Put in order (the PDF): each step has a letter; on the answer sheet the kid writes the letters in order (1st, 2nd …).
// The key: the letters in the right order, from the answer's steps (split on ";" or new lines). Not found → null.
const isOrderQ = q => q.kind === "ordering" && q.options.length > 1;
function orderKey(q) {
  const steps = String(q.answer || "").split(/\s*[;\n]\s*/).filter(x => optNorm(x));
  if (steps.length !== q.options.length) return null;
  const idx = steps.map(st => optFind(q.options, st));
  return idx.some(i => i < 0) || new Set(idx).size !== idx.length ? null : idx.map(i => OPT_LETTERS[i] || String(i + 1));
}
// 🔤 Which choice is the answer? Same text first ("30cm" = "30 cm" = "A) 30 cm"), then an answer that is only a letter ("B", "B)"),
// then a near match only when exactly ONE choice fits (never guess between two). Not found → -1.
const optNorm = x => String(x || "").toLowerCase().replace(/^\s*\(?[a-j]\s*[).:\-]\s+|^\s*\(?[a-j]\)\s*/, "").replace(/[^\p{L}\p{N}]+/gu, "");
// (the same text WITH its punctuation: for choices that differ only in commas or speech marks, e.g. where the "…" go)
const optExact = x => String(x || "").replace(/[“”„«»]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
function optFind(opts, ans) {
  const a = optNorm(ans), o = opts.map(optNorm);
  const cs = opts.reduce((l, x, k) => optCase(x) && optCase(x) === optCase(ans) ? [...l, k] : l, []);   // (v255: capitals too: "The cat …" ≠ "the cat …")
  if (cs.length === 1) return cs[0];
  const ex = opts.map(optExact).reduce((l, x, k) => x && x === optExact(ans) ? [...l, k] : l, []);
  if (ex.length === 1) return ex[0];
  const same = o.reduce((l, x, k) => a && x === a ? [...l, k] : l, []);
  if (same.length > 1) return -1;   // (only the punctuation tells them apart, and it doesn't match exactly: don't guess)
  let i = same.length ? same[0] : -1;
  if (i >= 0) return i;
  const L = String(ans || "").trim().match(/^\(?([A-Ja-j])(?:\)|\.|:|$)/);
  if (L) { i = OPT_LETTERS.indexOf(L[1].toUpperCase()); if (i < opts.length) return i; }
  if (!a) return -1;
  const near = o.map((x, k) => x && (x.startsWith(a) || a.startsWith(x) || x.includes(a)) ? k : -1).filter(k => k >= 0);
  if (near.length === 1) return near[0];
  const big = Math.max(...near.map(k => o[k].length), 0), top = near.filter(k => o[k].length === big);   // ("300 cm": "300", not "30")
  return near.length && top.length === 1 ? top[0] : -1;
}
// 📝 v155 "Clean exam" (Broo2a picked templates A + C): every worksheet = Section A choose (multiple choice, true / false, put in order,
//   matching) → Section B short answer (fill the gap, short answers) → Section C explain (3+ writing lines). Q1, Q2 … through the
//   whole paper, choices A) B) C) D), marks in [brackets], a section bar with its marks, a header box (Name · Date · Time · Total),
//   an instructions box, and the ANSWER SHEET with the same sections (circles for choose, boxes for the rest).
const WS_PARTS = { A: "Choose the answer", B: "Short answer", C: "Explain" };
const wsPartOf = q => isChoiceQ(q) || isOrderQ(q) || q.kind === "matching" ? "A" : (q.answer_lines || 0) >= 3 ? "C" : "B";
const marksText = n => `[${num(n)}]`;
// A NEW worksheet (never one with answers already): put the questions in A → B → C order and number them 1, 2, 3 …
// (a study session's sheet with topic parts keeps its order: its parts are in order already)
// 🛡️ A NEW worksheet's guard (never an old one: its paper may be printed already): a choice question whose answer isn't one of its
// choices (or with fewer than 2 different choices), or a matching question that can't be drawn in two columns, becomes a question
// the child answers in writing (the answer stays the key), so the paper, the answer sheet and the check always agree.
// (v249: a question where the AI "thought out loud" and changed its mind ("27 more girls … wait, read carefully: 12 more") is left out:
//  the kid can't tell which number counts, and the key may use either. Only when the sheet still has other questions.)
const WS_THINKING = /(?:\.\.\.|…)\s*(?:wait|actually|oops|hmm|no\b|or rather)|\bwait\s*[,!.]|\?\s*no\s*,\s*(?:it|that|this|the|i)\b|\bor rather\b|\b(?:let me|i mean|scratch that|correction:|read carefully:|on second thought)/i;   // (v299: "…? No, it is …", "or rather")
function wsGuard(ws) {
  if (!ws || !Array.isArray(ws.questions)) return ws;
  const clean = ws.questions.filter(q => !WS_THINKING.test(q.prompt));
  if (clean.length && clean.length < ws.questions.length) ws.questions = clean;
  ws.questions = ws.questions.map(q => {
    const write = () => ({ ...q, kind: "short_answer", options: [], answer_lines: Math.max(q.answer_lines || 0, 2) });
    if (q.kind === "multiple_choice" || q.kind === "true_false") {
      const opts = q.options.filter((o, k) => q.options.findIndex(x => optCase(x) === optCase(o)) === k);   // (v255: "the cat" and "The cat" are 2 choices)
      if (opts.length < 2 || optFind(opts, q.answer) < 0) return write();
      if (q.kind === "multiple_choice" && wsChoiceBroken(opts, q.answer)) return wsChoiceToWrite(q, opts, write);
      return opts.length === q.options.length ? q : { ...q, options: opts };
    }
    if (isOrderQ(q) && orderKey(q)) return { ...q, numbox: true };   // (🔢 v266: numbers in boxes, see wsOrderMarks)
    if (q.kind === "matching") { const fixed = wsMatchKeyFix(q, isArabicWs(ws)), m = matchCols(fixed, isArabicWs(ws)); if (!m) return write(); return wsMatchToBox(fixed, m, isArabicWs(ws)); }
    return q;
  });
  return ws;
}
// 📦 v266 (Broo2a: "matching always goes wrong"): a NEW matching question becomes a WORD BOX question: the kid writes the WORDS
// next to a) b) c), not letters, so a wrong letter key can't happen and the checker marks by meaning.
// "📦 Word box: Chasing animals for meat · Picking berries and nuts · …" (shuffled) · "a) Hunting: ____" · key "a) Chasing animals for meat; …"
function wsMatchToBox(q, m, ar) {
  // (v266 Broo2a: the SHORT words go up in the list, the long sentences go down with a blank: the kid writes one word per sentence)
  const abc = "abcdefgh", words = [...m.left].sort((x, y) => hash36(x + "|" + q.number).localeCompare(hash36(y + "|" + q.number)));
  const wordOf = m.right.map((_, k) => { const n = Object.keys(m.key).find(n => m.key[n] === m.letters[k]); return n ? m.left[n - 1] : ""; });
  const rows = m.right.map((x, k) => ({ x, w: wordOf[k] })).filter(r => r.w);   // (an extra sentence that matches nothing is left out)
  if (rows.length !== m.left.length) return { ...q, kind: "short_answer", options: [], left: undefined, right: undefined, answer_lines: Math.max(q.answer_lines || 0, 2) };
  const head = ar ? "اختر من الكلمات التالية واكتب الكلمة المناسبة في كل فراغ:" : "Fill in each blank with a word. Choose from the following words:";
  const prompt = `${head}\n${words.map(x => ("★ " + x).replace(/ /g, "\u00a0")).join("      ")}\n` + rows.map((r, i) => `${abc[i]}) ${r.x}: ________`).join("\n");
  const { left, right, ...rest } = q;
  return { ...rest, kind: "fill_blank", options: [], prompt, answer: rows.map((r, i) => `${abc[i]}) ${r.w}`).join("; "), answer_lines: 0 };
}
// ● v299 (Broo2a): a WORD BOX question on the paper: the words in one row with a big dot and wide gaps (no ★), and every
// sentence a) b) c) on its own line with space between. (The saved prompt keeps ★: only the look changes, old sheets too.)
function wsPromptNode(q) {
  const lines = String(q.prompt || "").split("\n"), wi = lines.findIndex(l => (l.match(/★/g) || []).length >= 2);
  if (wi < 0) return h("div", { class: "ws-prompt" }, q.prompt);
  const words = lines[wi].split("★").map(x => x.replace(/\u00a0/g, " ").trim()).filter(Boolean);
  const before = lines.slice(0, wi).join("\n").trim(), after = lines.slice(wi + 1).map(x => x.trim()).filter(Boolean);
  return h("div", { class: "ws-prompt" }, [
    before ? h("div", {}, before) : null,
    h("div", { class: "ws-wbox" }, words.map(x => h("span", { class: "ws-wword" }, x))),
    ...after.map(x => h("div", { class: /^[a-h]\)/.test(x) ? "ws-wline" : "" }, x))]);
}
// 🛡️ v255 (Broo2a's photo: "Which one is written correctly?" A) the cat sat on the mat.  B) The cat sat on the mat → NO right choice):
// a multiple choice question needs 3 or more choices, and when choices differ ONLY in capitals or punctuation, the answer must be
// exactly one of them, capitals, full stops, ? and ! included (the normal match ignores those, so it took B as the answer).
const optCase = x => String(x || "").replace(/^\s*\(?[A-Ja-j]\s*[).:\-]\s+|^\s*\(?[A-Ja-j]\)\s*/, "").replace(/[“”„«»]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
function wsChoiceBroken(opts, ans) {
  if (opts.length < 3) return true;
  const words = opts.map(optNorm), twins = words.some((x, k) => x && words.indexOf(x) !== k);
  if (!twins) return false;
  if (/^\s*\(?[A-Ja-j]\)?\s*$/.test(String(ans || ""))) return false;   // (the answer is only a letter: it names one choice)
  return opts.filter(o => optCase(o) === optCase(ans)).length !== 1;
}
// (a broken choice question becomes a written one; when its choices are one sentence written in different ways, the kid writes it correctly)
function wsChoiceToWrite(q, opts, write) {
  const words = opts.map(optNorm), same = words.every(x => x && x === words[0]);
  if (!same) return write();
  return { ...write(), prompt: `${String(q.prompt || "").trim().replace(/\s*Which (?:one|sentence)[^?]*\?\s*$/i, "")}\nWrite it correctly, with the right capital letters and punctuation: "${optCase(opts[0])}"` };
}
// 🔗 v249 A NEW matching question's key, checked against its own words: the AI writes "1-C = 1/3 (from 2/6) | 2-B = …", and the
// letter must be the letter of THAT item in column 2 as printed. A wrong letter (e.g. the AI copied the example "1-C, 2-A, 3-B")
// is put right from the words. Then the answer is saved short ("1-C, 2-B, 3-A"), the way the paper and the check read it.
// (words missing or not found exactly once in column 2 → that pair's letter stays as the AI wrote it)
function wsMatchKeyFix(q, ar) {
  if (!(q.left && q.left.length && q.right && q.right.length) || !/[=|]/.test(q.answer || "")) return q;
  const L = ar ? MATCH_LETTERS.ar : MATCH_LETTERS.en, rights = q.right.map(optNorm), pairs = {};
  String(q.answer).split(/\s*\|\s*|\s*\n\s*/).forEach(part => {
    const m = part.match(/^\s*(\d+)\s*[-–—:→.)]?\s*([A-Za-zء-ي])(?!\p{L})\s*(?:[=:→]\s*([\s\S]*))?$/u);
    if (!m) return;
    let letter = /[a-z]/i.test(m[2]) ? m[2].toUpperCase() : m[2];
    const w = optNorm(m[3] || ""), hits = w ? rights.reduce((l, x, k) => x === w ? [...l, k] : l, []) : [];
    if (hits.length === 1 && L[hits[0]]) letter = L[hits[0]];
    pairs[m[1]] = letter;
  });
  const nums = q.left.map((_, i) => String(i + 1));
  if (!nums.every(n => pairs[n])) return q;   // (not every item has a letter: keep the answer as it came)
  return { ...q, answer: nums.map(n => `${n}-${pairs[n]}`).join(", ") };
}
function wsExamOrder(ws) {
  ws = wsGuard(ws);
  if (!ws || (ws.sections && ws.sections.length)) return ws;
  const rank = { A: 0, B: 1, C: 2 };
  ws.questions = ws.questions.map((q, i) => ({ q, i })).sort((a, b) => rank[wsPartOf(a.q)] - rank[wsPartOf(b.q)] || a.i - b.i)
    .map(({ q }, i) => ({ ...q, number: i + 1 }));
  return ws;
}
// The section bars: a new bar each time the part changes (only when the sheet has no topic parts). → { number: [letter, marks] }
function wsPartBars(w) {
  if (w.sections && w.sections.length) return {};
  const out = {}; let cur = null, first = null, n = 0;
  const end = () => { if (first != null) out[first] = [cur, n]; };
  w.questions.forEach(q => { const p = wsPartOf(q); if (p !== cur) { end(); cur = p; first = q.number; n = 0; } n += q.points; });
  end();
  const letters = Object.keys(out).length;
  return letters > 1 || w.questions.length > 3 ? out : {};
}
const wsBarNode = (bar, short) => h("div", { class: "ws-part" }, h("span", null, short ? `Section ${bar[0]}` : `Section ${bar[0]} · ${WS_PARTS[bar[0]]}`), h("span", null, short ? marksText(bar[1]) : `[${num(bar[1])} ${bar[1] === 1 ? "mark" : "marks"}]`));
// 🏷️ v322 Broo2a: the ADROS logo + "Generated by ADROS" on every worksheet, answer sheet and answer key (screen and PDF)
const wsLogoNode = () => h("img", { class: "ws-logo", src: "icons/logo-adros.webp", alt: "ADROS" });
// (v322 Broo2a chose look A: the first page of a worksheet starts with a BIG logo, "Generated by ADROS" and a rainbow line)
const wsTopLogoNode = () => h("div", { class: "ws-toplogo", dir: "ltr" }, h("img", { src: "icons/logo-adros.webp", alt: "ADROS" }),
  h("div", null, "Generated by ", h("b", null, "ADROS")), h("div", { class: "ws-rainbow" }));
const wsBrandNode = () => h("div", { class: "ws-brand", dir: "ltr" }, "Generated by ", h("b", null, "ADROS"), " · adrosapp.com");
const wsBoxHead = (w, sheet) => h("div", { class: "ws-hbox", dir: "ltr" },
  // (🏷️ v322 Broo2a: the ADROS logo on the right of every worksheet + answer sheet)
  h("div", { class: "ws-htop" }, h("div", { class: "ws-httl" }, h("b", null, sheet ? "Answer sheet" : w.title), h("small", null, sheet ? w.title : [gradeOf(w.kid), w.subject].filter(Boolean).join(" · "))),
    sheet ? wsLogoNode() : null),   // (the worksheet itself has the BIG logo above this box: wsTopLogoNode)
  h("div", { class: "ws-hgrid" }, h("span", null, "Name: ", h("u", null, kidNameOf(w.kid))), h("span", null, "Date: ", h("u", null, wsDateText(w.date))),
    sheet ? null : h("span", null, "Time: ", h("u", null, w.minutes ? `${w.minutes} min` : "______")),
    sheet ? null : h("span", null, "Total: ", h("u", null, `____ / ${num(wsTotal(w))}`))),
  whenText(w.at) ? h("div", { class: "ws-hmade" }, `Made: ${whenText(w.at)}`) : null,
  !sheet && EN_PART_LINE[w.enPart] ? h("div", { class: "ws-enpart" }, "🔤 " + EN_PART_LINE[w.enPart]) : null);   // (🔤 v343 Broo2a: what this English sheet practises)   // (🕘 v266 Broo2a: when it was made, small, on the worksheet AND the answer sheet)
// ✅ How the AI marks written answers (sent with every check): right only when the MEANING is right (any words), wrong = 0, spelling never costs marks (but is shown)
const CHECK_RULES = "MARKING RULES for written answers (short answer, fill in, explain): be a fair teacher who judges the MEANING, in every subject (science, physics, English, maths, social studies …). An answer is RIGHT when its meaning is correct and answers the question: the child may use their own words, simple sentences, an example, a synonym or a different correct way of saying it. Never ask for the exact words of the key: if a real teacher would give the mark, it is RIGHT. An answer whose idea is wrong, off-topic, missing or only guessed is WRONG with 0 points, even if it uses some words from the key. Do not give points for wrong answers. FULL SENTENCES: if the question asks for one word or part (a pronoun, a noun, a verb, a number, a name …) and the child writes a whole sentence, look INSIDE the sentence: when the right word is there and clearly used as the answer (for example underlined, circled, or the sentence copies the original one with the right word in it), it is RIGHT. Only mark it wrong when the right word is missing, or the child also gives a wrong answer for the same thing. Never mark an answer wrong only because of its form (a sentence instead of one word, capital letters, no full stop). SPELLING: never take marks off for spelling or grammar when the meaning is right (unless the question itself is about spelling), but in the note of that question add 'Spelling: wrong word → right word' for each misspelled science or key word, so the child can learn it. RIGHT IDEA, WRONG WORD: when the child clearly understands and reaches the right answer with the right reason, but uses one wrong subject word for something they plainly understand (for example 'trailing zeros' when they mean the zeros at the start, while the rest of the answer shows they know which digit counts), mark it RIGHT with full points and in the note add 'Word: wrong word → right word' so the child can learn it. A wrong word costs marks ONLY when the question asks for that word itself. EXPLAIN ANSWERS WITH SEVERAL KEY IDEAS (the key lists ideas split by ' · '): a key idea counts when the child's reasoning clearly SHOWS it, even if they do not say it in the key's words (for example 'the zero after the three rounds down, so it stays 0.03' shows the 3 is the first significant figure and the rounding rule). When the child reaches the right conclusion with the right reason, give FULL points. Give part points only when a key idea is truly missing or truly wrong, never for wording. Key ideas that only spell out the same idea (the small sums such as 1 × 5 = 5 and 2 × 5 = 10, or 'the same number on top and bottom') are NOT extra marks to lose: when the child's sentence already says the whole method (for example 'he multiplied both top and bottom by 5'), it is RIGHT with full points. EXAMPLES ARE NOT REQUIRED: a key idea that is only an example or a worked sum of another idea (for example 'Top and bottom cancel, e.g. 2/5 × 5/2 = 10/10 = 1' next to 'they are reciprocals') is never needed, unless the question itself asks for an example or for working. So 'the answer is 1, because they are reciprocals' is RIGHT with full points for 'what do you always get, and why?'. THE RESULT OF THE RULE IS NOT AN EXTRA IDEA: when the child gives the right final answer and the right rule, a key idea that only says what the rule does to the numbers (for example '9 becomes 10' when rounding 95 600 to 100 000) is already shown by their answer. So '100,000, since the digit after the first significant figure is higher than 4, you round up' is RIGHT with full points. ASKED FOR A NUMBER OF THINGS (v299): when the question asks for a number of things ('explain TWO changes', 'give three reasons', 'name 2 ways'), the child gets FULL points for giving that many right ideas, even if the key lists more ideas than the question asks for (for example 'Explain two changes in old age': 'skin gets wrinkly and hair turns grey' = full points). THE WORKING SHOWS IT (v302): when the child's work already shows what the question asks (for example 'check 35 - 12 = 23 by adding and say if 23 is right': '12 + 23 = 35' shows 23 is right), give FULL points even if they did not also write the sentence. A child who checks themselves ('(5?)') is not wrong. Numbers written with commas, spaces or none (100,000 = 100 000 = 100000) are the same. If your note would say the answer is right or 'nearly all there' and you cannot name a real idea that is missing or wrong, give full points. FINAL ANSWER RIGHT: when the child's final answer is right and their method shows the right idea (for example 'find the LCM (12) first, then add', which shows the bottoms must be the same before adding), it is RIGHT with full points, even if one number in the working looks off. A working number that does not fit the child's own next step (for example '4/12 + 5/12 = 14/12', where 14 only works with 9/12) is most likely a handwriting misread (4 and 9, 1 and 7, 5 and 6, 3 and 8 look alike): read it the way that fits the rest of their work and say 'I read this as …' in the note. Equal answers in another correct form are right (7/6 = 1 1/6 = 14/12 simplified). BE CONSISTENT: your mark must agree with your own note. If your note says the child wrote the right answer (for example 'You wrote 40. The biggest number is 40, so the scale must reach 40'), the question is RIGHT with full points. When a question asks for two things that have the SAME answer (the biggest number and the top of the scale are both 40), one answer covers both. LOOK-ALIKE DIGITS IN THE FINAL ANSWER: children's 7 often looks like 1, 9 like 4, 5 like 6, 3 like 8, 0 like 6. If what you read differs from the key by ONE such look-alike digit (for example you read 1/20 and the key is 7/20), look again: when the digit could be the key's digit, read it that way, mark it RIGHT, and say 'I read this as 7/20' in the note so a parent can check. Only mark it wrong when the digit is clearly a different number. WORD BOX QUESTIONS ('Choose from the following words:' then a line of words, parts a) b) c)): the child writes words from that line next to each part. Each part is right when the child's words are that box item (short forms and small spelling slips are fine, e.g. 'berries' for 'Picking berries and nuts'). Solve each part YOURSELF first from the words: if the child's choice clearly fits and the key's does not, the key is wrong and the child is right. If the child's word ALSO truly fits the sentence (same meaning as the key's word, e.g. 'share' for '15 ÷ 3 means we ____ 15 into 3 equal parts' when the key says 'divide'), that part is RIGHT (v299). Give part marks per part. A BROKEN PART (two parts that truly have the same right answer, e.g. 6/9 and 10/15 are both 2/3, or a choice like 'Not 2/3') is never the child's fault: give that part full marks. THE KEY CAN BE WRONG (matching, ordering, choice): before marking, solve each of these questions YOURSELF from the items printed on the paper (left items, right items, choices: the key gives them as 'Column 1 on the paper' / 'Column 2 on the paper' and choices_on_paper, because the answer sheet photo may show only numbers and letters). This works the same in every language, also Arabic (أ ب ج د). ALWAYS start the note of every matching, ordering and choice question with 'My own answer: …' and your own solution worked out from the printed words BEFORE you read the key (for example 'My own answer: 1-C, 2-A, 3-B.' or 'My own answer: B.'), then the rest of the note. A young animal matches its own animal group (a chick is a young bird, never a mammal). If your own solution differs from the key and the child's answer equals your solution, the KEY is wrong: mark the child RIGHT with full points and say in the note 'The answer key was wrong. Your answer is right.' (Example: 1. 5 + 5 + 5, 2. 4 + 4 + 4 + 4, 3. 2 + 2 + 2 + 2 + 2 with A. 5 groups of 2, B. 3 groups of 5, C. 4 groups of 4: the right answer is 1-B, 2-C, 3-A, even if the key says 1-C, 2-A, 3-B.) EXPLANATIONS for wrong maths answers: show the correct steps with the numbers on ONE line, separated by semicolons (for example 2/5 of £1,260 = £504 on games; £1,260 - £504 = £756 left; 1/3 of £756 = £252 on snacks; £756 - £252 = £504 left), and say in one kind sentence which step went wrong. Never say the child 'found the answer in their working' when that number was a different step that only happens to be the same number. SHORT EXPLANATIONS (v302): every explanation is AT MOST 3 short lines, each on its own line: 1) what the child did, 2) what was missing or wrong, 3) the right answer or how to fix it. WHY MARKS WERE LOST (every question that is not full points): the explanation STARTS with the reason in one short kind sentence, 'You lost N mark(s): …', saying exactly what was missing or wrong, then shows the right answer. Example (how many jumps of 4 to reach 24?, the child wrote '24 because I counted in fours'): 'You lost 1 mark: 24 is where Taha lands, but the question asks HOW MANY jumps. Count them: 4, 8, 12, 16, 20, 24 = 6 jumps. Write the full answer with details.' NO RIGHT CHOICE: if no choice printed on the paper is fully right (for example 'which sentence is written correctly?' where every choice misses a capital letter or a full stop), the QUESTION is broken: give the child FULL points and say in the note 'This question had no right choice, sorry! You get the mark.'";
const MARK_EXPLAIN = "Right only when the meaning is correct (the key ideas, in any words). A wrong idea is wrong: 0 points.";
const MARK_SHORT = "Right when the meaning is correct (other words or a spelling mistake are fine). A wrong answer is wrong: 0 points.";
// A question with parts "a) … b) … c) …" (or "(a)", "a." at a line start, "i) ii)") → ["a", "b", "c"]  ([] when it has no parts)
function qPartsOf(text) {
  const t = String(text || ""), found = [];
  for (const m of t.matchAll(/(?:^|[\s(\n])\(?([a-h]|i{1,3}|iv|v)[).](?=\s)/gim)) { const k = m[1].toLowerCase(); if (!found.includes(k)) found.push(k); }
  const abc = found.filter(k => /^[a-h]$/.test(k)), rom = found.filter(k => /^(i{1,3}|iv|v)$/.test(k));
  const run = list => list.length >= 2 && list[0] === (list === abc ? "a" : "i") ? list : [];
  return run(abc).length ? abc : run(rom);
}
// ✍️ For every kid (answer sheet + before uploading): clear writing and a good photo → the checker reads it right
const HAND_TIP = "✍️ Write clearly and big, with a dark pen or pencil. 📸 Take the photo in good light, straight from above, with the whole page in it.";
const SOLVE_Q = /\b(solve|work out|calculate|show (your )?work|how many|how much|explain|why|describe|find the)\b|\d\s*[+\-×x÷*/]\s*\d/i;
const ORDINALS = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"];
function wsSheetNode(w, showAns, compact = false) {
  const rtl = isArabicWs(w), bars = wsPartBars(w);
  return h("div", { class: "ws-sheet ws-exam" + (rtl ? " ws-rtl" : "") + (compact ? " ws-compact" : ""), dir: rtl ? "rtl" : null, lang: rtl ? "ar" : null },
    wsTopLogoNode(),
    wsBoxHead(w),
    w.topics.length ? h("div", { class: "ws-sub" }, w.topics.join(", ")) : null,
    h("div", { class: "ws-ins" }, compact ? "Answer all the questions. Write your answers on the ANSWER SHEET (the last page): for a choose question, write the letter (A, B, C or D) in the box. Marks are shown in [brackets]."
      : "Answer all the questions. Marks are shown in [brackets]."),
    w.intro ? h("p", { class: "ws-intro" }, w.intro) : null,
    h("ol", { class: "ws-qs" }, w.questions.flatMap(q => { const match = matchNode(q, rtl, showAns);   // (🔗 matching: the 2-column table)
      return [   // (📚 each part's title above its first question · or the exam's section bar)
      ...(w.sections || []).filter(x => x.from === q.number && (x.title || x.topic)).map(x => h("li", { class: "ws-sec" }, x.title || x.topic)),
      ...(bars[q.number] ? [h("li", { class: "ws-bar" }, wsBarNode(bars[q.number]))] : []), h("li", { class: "ws-q" },
      h("span", { class: "ws-num" }, `Q${q.number}`),
      h("div", null,
        wsPromptNode(q),
        q.question_ar && !rtl ? h("div", { class: "ws-ar", dir: "rtl", lang: "ar" }, q.question_ar) : null,
        q.picture && typeof wsPicNode === "function" ? wsPicNode(q.picture) : null,   // (🖼️)
        match || (q.options.length ? h("ul", { class: "ws-opts" + (isOrderQ(q) ? " ws-ordlist" : "") }, q.options.map((o, i) => h("li", { class: "ws-opt" },
          q.numbox && isOrderQ(q) && !compact ? [h("span", { class: "ws-numbox", "aria-label": "Write a number" }, showAns && orderKey(q) ? String(orderKey(q).indexOf(OPT_LETTERS[i]) + 1) : ""), h("b", { class: "ws-letter" }, `${OPT_LETTERS[i]})`)]
          : (isChoiceQ(q) || isOrderQ(q)) ? h("b", { class: "ws-letter" }, `${OPT_LETTERS[i] || i + 1})`)
            : h("span", { class: "ws-circle" + (q.kind === "ordering" || q.kind === "matching" ? " ws-box" : "") }), h("span", null, o)))) : null),
        isOrderQ(q) && q.numbox ? h("div", { class: "ws-to-order" }, compact ? "On the answer sheet: write 1, 2, 3 … under each letter (1 = first). Use each number once." : "Write 1, 2, 3 … in the boxes (1 = first). Use each number once.")
        : isOrderQ(q) ? h("div", { class: "ws-to-order" }, compact ? "On the answer sheet: write the letters in the right order (1st, 2nd, 3rd …)." : "Write the letters in the right order (1st, 2nd, 3rd …).") : null,
        match || compact ? null : Array.from({ length: q.answer_lines }, () => h("div", { class: "ws-line" })),
        showAns && !match ? h("div", { class: "ws-ans" }, "✓ " + (q.answer || "—")) : null),
      h("span", { class: "ws-pts" }, marksText(q.points)))]; })),
    compact ? h("div", { class: "ws-to-sheet" }, "Now write your answers on the ANSWER SHEET (the last page).")
      : h("div", { class: "ws-total" }, "Total: ", h("i"), ` / ${num(wsTotal(w))}`));
}
// ✏️ The ANSWER SHEET (the PDF's last page, always ONE page): each question's number + bubbles (choices), boxes (matching,
// ordering) or 1–3 lines. The kid uploads only this page → fewer photos for ✅ Check now.
function wsAnswerSheetNode(w) {
  const rtl = isArabicWs(w), bars = wsPartBars(w);
  const cell = q => {
    const n = h("b", { class: "as-num" }, `Q${q.number}`);
    // (🔤 v178: a box to WRITE the letter of the answer, no circles: Broo2a's choice, easier to read than filled circles)
    if (isChoiceQ(q)) return h("div", { class: "as-q" }, n, h("span", { class: "as-pair as-choice" }, h("i", { class: "as-box" }),
      h("small", { class: "as-of" }, `(A–${OPT_LETTERS[q.options.length - 1] || q.options.length})`)));
    if (q.kind === "matching") { const m = matchCols(q, rtl), k = m ? m.left.length : q.options.length;
      // (🔗 a small table: the numbers of column 1 on top, an empty box under each for the letter from column 2)
      const L = (m ? m.letters : MATCH_LETTERS[rtl ? "ar" : "en"]).slice(0, 3).join(rtl ? "، " : ", ");
      return h("div", { class: "as-q as-wide" }, n, h("div", null,
        h("div", { class: "as-how" }, rtl ? `اكتب الحرف (${L} …) تحت كل رقم:` : `Write the letter (${L} …) under each number:`),
        h("table", { class: "as-mtab" }, h("tbody", null,
          h("tr", null, Array.from({ length: k }, (_, i) => h("th", null, String(i + 1)))),
          h("tr", null, Array.from({ length: k }, () => h("td", null))))))); }
    if (q.kind === "ordering" && q.numbox) return h("div", { class: "as-q as-wide" }, n, h("div", null,
      h("div", { class: "as-how" }, "Write 1, 2, 3 … under each letter (1 = first):"),
      h("table", { class: "as-mtab" }, h("tbody", null,
        h("tr", null, q.options.map((_, i) => h("th", null, OPT_LETTERS[i]))),
        h("tr", null, q.options.map(() => h("td", null)))))));
    if (q.kind === "ordering") return h("div", { class: "as-q as-wide" }, n, h("div", null,
      h("div", { class: "as-how" }, "Write the letters in order:"),
      h("span", { class: "as-bubbles" }, q.options.map((_, i) => h("span", { class: "as-pair" }, ORDINALS[i] || `${i + 1}.`, h("i", { class: "as-box" }))))));
    // (✍️ room to write: 🅲 explain = 4 lines · a problem to solve = 3 · a short answer = 2)
    // ✍️ v157 lots of room: explain 5 lines · a problem to solve 4 · a short answer 3 · a question with parts a), b), c): each part its own space
    // (v161: the BIG room only for explain questions; a problem to solve 3 lines, a short answer 2 lines in 2 columns)
    // (v178 shorter, Broo2a: explain 3 lines · a problem to solve 2 · a short answer 1 · each part a) b) 2)
    const lines = wsPartOf(q) === "C" ? 3 : SOLVE_Q.test(q.prompt || "") ? 2 : 1, parts = qPartsOf(q.prompt);
    const lineBox = k => h("div", { class: "as-lines" }, Array.from({ length: k }, () => h("div", { class: "as-line" })));
    // (each part is its own row, so a long question can go on over the next page)
    if (parts.length > 1) return parts.map((p, i) => h("div", { class: "as-q as-wide as-part" + (i ? " as-pnext" : "") },
      h("b", { class: "as-num" }, `Q${q.number} ${p})`), lineBox(2)));
    return h("div", { class: "as-q " + (wsPartOf(q) === "C" || lines > 1 ? "as-wide as-c" : "as-s") }, n, lineBox(lines));
  };
  return h("div", { class: "ws-sheet ws-answers ws-exam" + (rtl ? " ws-rtl" : ""), dir: rtl ? "rtl" : null, lang: rtl ? "ar" : null },
    wsBoxHead(w, true),
    h("div", { class: "ws-ins" }, "Write the LETTER of your answer in the box. Write the other answers in the spaces. Take ONE clear photo of this page."),
    h("div", { class: "ws-hand" }, HAND_TIP),
    h("div", { class: "as-grid" }, w.questions.flatMap(q => [...(bars[q.number] ? [h("div", { class: "as-bar" }, wsBarNode(bars[q.number], true))] : []), ...[cell(q)].flat()])),
    h("div", { class: "ws-total" }, "Score: ", h("i"), ` / ${num(wsTotal(w))}`),
    wsBrandNode());
}
// 🔑 May the answers be seen? A parent's device: always. A kid (a kid's device, or a kid using the app): once the worksheet has a
// check result, even if the answers file isn't in their Files any more (a parent typed the score, or the file was deleted).
// (Everywhere: 🔑 Show answers, 📄 Answer key PDF, the rows in every list.)
function answersOpen(w) {
  return isParentPhone() || !!w.check;
}
// 🔒 Not yet: the box with "📤 Upload my answers"
function answersLocked(id) {
  $("kCard").style.cssText = "--soft:#fef3c7;--ink:#6b4f05";
  $("kCard").innerHTML = `
    <div class="k-card-top"><div class="big">🔒</div><div class="nm">Answers are locked</div></div>
    <p class="hint" style="text-align:center;margin:8px 18px 0;font-size:17px">🔒 You can't see the answers before your work is checked. Upload your answers first! 📤</p>
    <div class="btnrow" style="justify-content:center;margin:12px 16px 0"><button class="primary" data-wslockup="${safe(id)}">📤 Upload my answers</button></div>
    <button class="k-ok" id="kOk">OK 👍</button>`;
  $("kModal").hidden = false;
  $("kOk").focus();
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-wslockup]");
  if (!b) return;
  closeCard();
  wsRowAction("upload|" + b.dataset.wslockup);
});
// 🔑 The answer key: only the answers, on its own page
// (🇦🇪 an Arabic worksheet: right-to-left · the header: Name · Subject · Date)
function wsKeyNode(w) {
  const rtl = isArabicWs(w);
  return h("div", { class: "ws-sheet" + (rtl ? " ws-rtl" : ""), dir: rtl ? "rtl" : null, lang: rtl ? "ar" : null },
    h("div", { class: "ws-keytop" }, wsHeaderNode(w, "🔑 Answer key"), wsLogoNode()),
    h("div", { class: "ws-title" }, w.title),
    h("ol", { class: "ws-qs" }, w.questions.map(q => h("li", { class: "ws-q" },
      h("span", { class: "ws-num" }, String(q.number)), matchNode(q, rtl, true) || h("div", { class: "ws-ans" }, q.answer || "—"), h("span", { class: "ws-pts" }, ptsText(q.points))))),   // (🔗 matching: each box's letter)
    h("div", { class: "ws-total" }, `Total: ${num(wsTotal(w))} points`),
    wsBrandNode());
}
function schoolWorksheetHtml(s, isDad) {
  const w = aiDocs.worksheets[schoolDoc];
  return w && w.kid === schoolKid ? aiMount(() => wsViewNode(w, schoolDoc, s, isDad)) : notHere();
}
// 🔑 v255 (Broo2a): NO key words box on the paper any more: the words worked like hints to the answers
function wsViewNode(w, id, s, isDad) {
  const done = !!w.check, canAct = isDad || !done, files = answerIdsOf(w, id, s), open = answersOpen(w), show = wsAnswers && open;
  const parentFirst = isParentDevice() && done;   // (v274 Broo2a: a parent on a checked worksheet: fewer buttons, the ask box first)
  // (v258 Broo2a: the WORKSHEET comes first again, like before v233; the marked homework (result, notes, answers, mistakes) under it)
  const checkCard =
    // ✅ Upload the answers → 🤖 Check
    h("div", { class: done ? "ws-donebox ai-narrow" : "card bd-card ai-narrow" },
      done ? h("div", { class: "ws-done-h" }, h("h2", null, h("span", { class: "wr9-ic", "aria-hidden": "true" }, "📚"), "Marked homework"), h("small", null, [w.subject, w.title, kidNameOf(w.kid)].filter(Boolean).join(" · ")))
        : h("div", { class: "sc-head" }, h("h2", null, "✅ Finished? Check it!"), h("span", { class: "ai-status " + (files.length ? "up" : "") }, w.status)),
      done ? resultNode(w) : h("p", { class: "hint" }, files.length
        ? "The answers are uploaded. Tap ✅ Check now!"
        : "Do the worksheet on paper, then upload a photo (or PDF) of your answers."),
      done || files.length ? null : h("p", { class: "ws-hand" }, HAND_TIP),
      // 📸 Each answer photo as a thumbnail (tap = open it). Before the check: with 🗑 (remove a wrong or blurry one, then take it again).
      // v197: after the check the photos STAY on the page (before, they turned into a plain list and looked gone); only the 🗑 goes.
      files.length ? h("div", { class: "ans-thumbs" }, files.map(fid => { const f = answerMeta(w, s, fid);
        return h("div", { class: "ans-thumb" },
          h("button", { class: "ans-open", data: { scfile: fid }, "aria-label": "Open " + f.name },
            f.kind === "image" ? h("img", { alt: f.name, data: { ansimg: fid } }) : h("span", { class: "e" }, FILE_EMOJI[f.kind]), h("small", null, f.name)),
          !done && canRemoveAnswer(w, f) ? h("button", { class: "ans-del", "aria-label": "Remove " + f.name, title: "Remove this photo", data: { wsfdel: fid } }, "🗑") : null); })) : null,
      h("div", { class: "ai-btns", style: "margin-top:12px" },
        // (v274 Broo2a: parents "Upload answers" (also after the check: a page the kid forgot, then Check again) · kids "Upload my answers")
        canAct ? h("button", { data: { wsact: "upload" } }, isParentDevice() ? "⬆ Upload answers" : "⬆ Upload my answers") : null,
        canAct && files.length ? h("button", { class: "primary", data: { wsact: "check", aiwait: "check|" + id } }, done ? "🤖 Check again" : "✅ Check now") : null,
        isDad ? h("button", { data: { wsact: "fix" } }, done ? "✏️ Change the total mark" : "✏️ Add the total mark") : null),
      aiFailFor("check|" + id) ? h("p", { class: "ai-failnote" }, aiFailFor("check|" + id)) : null,   // (⚠️ why the last check didn't work)
      isDad && wsFix ? fixFormNode(w) : null);
  // (v274 Broo2a, PARENTS on a checked worksheet: 1 what the kid asked them to check · 2 the mistakes one by one ·
  //  3 the marked homework (mark, notes, photos, buttons) · 4 the worksheet paper with its buttons. Kids: paper first, like before.)
  const paper = [h("div", { class: "ai-toolbar" },
      // (🔒 a kid before the check: the button is there, a tap says why)
      // (v274 Broo2a: no Show answers / Make another for a parent on a checked worksheet: the mistakes and See all answers show them)
      parentFirst ? null : h("button", { class: show ? "primary" : null, "aria-pressed": String(show), data: { wsact: "answers" } }, show ? "🔑 Hide answers" : open ? "🔑 Show answers" : "🔒 Show answers"),
      // (📄 worksheets are PDF only, no printing from the app)
      h("button", { data: { wsact: "pdf" } }, "📄 Download PDF"),
      h("button", { data: { wsact: "key" } }, open ? "📄 Answer key PDF" : "🔒 Answer key PDF"),
      parentFirst ? null : h("button", { data: { wsact: "again" } }, "🔁 Make another"),
      h("button", { data: { aireport: "worksheet|" + id } }, "🚩 Report"),
      isDad ? h("button", { class: "danger-text", data: { wsact: "delete" } }, "🗑️ Delete") : null),
    wsLevelNode(w),
    wsSheetNode(w, show)];
  return parentFirst
    ? h("div", null, h("div", { class: "ws-asktop" }, wsAskedNode(w, w.check)),
        w.check.questions.length ? h("div", { class: "ws-misttop" }, mistakesNode(w, w.check)) : null,
        checkCard, h("div", { class: "ws-papertop" }, paper), sessionBarNode(w, id), aiLinksNode(w))
    : h("div", null, paper, checkCard, sessionBarNode(w, id), aiLinksNode(w), done && !isParentDevice() ? wsNotesTopNode(w) : null);
}
// 📚 A study session's worksheet while the session lasts: 🙋 I'm done, then ➕ More questions (the minutes left, nothing repeated)
function sessionBarNode(w, id) {
  const x = w.session && sessionByKey(w.session);
  if (!x || x.ended || x.date !== todayYmd()) return null;
  return h("div", { class: "card bd-card ai-narrow sess-bar" },
    h("p", { class: "hint" }, `📚 ${x.subject} session · until ${clock(x.end, true)}`),
    h("div", { class: "btnrow" }, w.answers.length || w.check || w.done
      ? h("button", { class: "primary", data: { sessmore: w.session, aiwait: "more|" + w.session } }, "➕ More questions")
      : h("button", { data: { sessdone: id } }, "🙋 I'm done")));
}
// ❌ MISTAKES ONE BY ONE (after the check): the score card first, then each wrong answer in its own card — the question,
// "Your answer", "Correct answer", a short explanation — with "Next mistake ➡️ (2 of 5)" and "Done". Right answers aren't repeated.
// 👨‍👩‍👧 Parents also have "See all answers" (every question with ✓ / ✗).
let wsMist = { id: null, i: 0, done: false, show: false }, wsAllAns = false;
function mistakesNode(w, c) {
  const wrong = c.questions.filter(q => !q.correct);
  if (wsMist.id !== schoolDoc) { wsMist = { id: schoolDoc, i: 0, done: false, show: true }; wsAllAns = false; }
  // (✍️ v317 QA report: a mark typed by hand has no answers to list · 🟡 all "right" but some with part marks: never "No mistakes" below full marks)
  if (!c.questions.length) return h("p", { class: "ai-note mist-none" }, "✍️ Marked by hand, so there's no list of mistakes.");
  if (!wrong.length) return h("p", { class: "ai-note mist-none" }, c.score >= c.max_score ? "🌟 No mistakes! Every answer is right." : "🟡 Some answers got part marks.");
  // (v255 Broo2a: the mistakes show straight away, one by one, like before; Done folds them away)
  if (!wsMist.show) return h("div", { class: "btnrow" }, h("button", { data: { wsact: "mistagain" } }, `❌ See the mistakes again (${wrong.length})`));
  const i = Math.min(wsMist.i, wrong.length - 1), q = wrong[i], wq = w.questions.find(x => x.number === q.number) || {}, rtl = isArabicWs(w);
  // (🎨 v281 Broo2a's design: pink card, a round red ✕ (yellow for Almost!), "Question 8" in a white pill, the why in a white box with ⭐, green Done)
  return h("div", { class: "card mist-card wm9" + (q.points > 0 ? " wm9-part" : "") + (rtl ? " ws-rtl" : ""), dir: rtl ? "rtl" : null },
    h("div", { class: "mist-head", dir: "ltr" }, h("span", { class: "wm9-x", "aria-hidden": "true" }, q.points > 0 ? "½" : "✕"),
      h("b", null, q.points > 0 ? `Almost! ${i + 1} of ${wrong.length}` : `Mistake ${i + 1} of ${wrong.length}`),
      h("small", null, `Question ${q.number}${q.points > 0 && wq.points ? ` · ${num(q.points)}/${num(wq.points)}` : ""}`)),
    h("p", { class: "mist-q" }, wq.prompt || `Question ${q.number}`),
    wq.question_ar && !rtl ? h("p", { class: "ws-ar", dir: "rtl", lang: "ar" }, wq.question_ar) : null,
    wq.picture && typeof wsPicNode === "function" ? wsPicNode(wq.picture) : null,
    h("div", { class: "mist-row bad" }, h("span", null, "Your answer"), h("b", null, q.your_answer || "—")),
    h("div", { class: "mist-row ok" }, h("span", null, "Correct answer"), h("b", null, mistKeyLines(wq.answer).map(x => h("span", { class: "mist-line" }, x)))),
    q.explanation || q.note ? h("p", { class: "mist-why" }, h("span", { class: "wm9-star", "aria-hidden": "true" }, "⭐"), h("span", null, mistWhyLines(q.explanation || q.note).map(x => h("span", { class: "mist-line" }, x)))) : null,
    q.fixed ? h("p", { class: "ws-fixed" }, `✓ Checked by ${fixerName(q)}`)
      : isParentDevice() ? null : q.ask ? h("p", { class: "ws-fixed" }, wsAskLine(q))
      : askButtonsNode(q.number),
    h("div", { class: "btnrow", dir: "ltr" },
      i < wrong.length - 1 ? h("button", { class: "primary", data: { wsact: "mistnext" } }, `Next mistake ➡️ (${i + 2} of ${wrong.length})`) : null,
      h("button", { class: "wm9-done", data: { wsact: "mistdone" } }, "Done")));
}
// 🧾 v302 (Broo2a: "not clear"): the right answer with each key idea on its own line ("23 + 12 = 35 · So 23 is right" → 2 lines),
// and the why in at most 3 short lines (its own lines, else its first 3 sentences)
const mistKeyLines = t => String(t || "—").split(/\s+·\s+/).map(x => x.trim()).filter(Boolean);
function mistWhyLines(t) {
  const lines = String(t || "").split(/\n+/).map(x => x.trim()).filter(Boolean);
  const parts = lines.length > 1 ? lines : String(t || "").split(/(?<=[.!?])\s+(?=\S)/).map(x => x.trim()).filter(Boolean);
  return parts.slice(0, 3);
}
// ✏️ Words to spell right (from the check notes "Spelling: wrong → right"): shown with the result; no marks were taken off
const spellsOf = (c, tag = "Spelling") => c.questions.flatMap(q => [...String(q.note || "").replace(/->/g, "→").matchAll(new RegExp(tag + ":\\s*([^.;\\n]+)", "gi"))].flatMap(m => m[1].split(/,\s*(?=[^,]*→)/)))
  .map(x => x.trim()).filter(x => x.includes("→")).filter((x, i, a) => a.indexOf(x) === i).slice(0, 12);
// 🔤 Also "Word: wrong → right" (a wrong subject word, right idea): full marks, the right word to learn
function spellingNode(c) {
  const list = spellsOf(c), words = spellsOf(c, "Word");
  if (!list.length && !words.length) return null;
  const ul = l => h("ul", null, l.map(x => { const [bad, good] = x.split("→").map(t => t.trim()); return h("li", null, h("s", null, bad), " → ", h("b", null, good)); }));
  return h("div", { class: "card spell-card" },
    list.length ? [h("b", null, "✏️ Spelling to practise"), h("small", null, "No marks were taken off. Learn these words:"), ul(list)] : null,
    words.length ? [h("b", null, "🔤 Right word to use"), h("small", null, "Your idea was right, so no marks were taken off. Next time use:"), ul(words)] : null);
}
// 🎚️ The worksheet's level (chosen by the parents) + ⭐ the Hard bonus (a kid's own extra worksheet)
const HARD_BONUS = 5;
function wsLevelNode(w) {
  const k = w.pick || "normal", name = { easy: "Easy", normal: "Normal", hard: "Hard" }[k];
  if (["placement", "level_check"].includes(w.purpose)) return null;
  return h("div", { class: "card ws-level ws-level-" + k }, h("b", null, w.lvl ? `🎚️ Level ${w.lvl}/10 · ${name}` : `🎚️ Level: ${name}`), h("span", null, w.pick && !w.lvl ? " · chosen by your parents" : ""),
    k === "hard" && isFreeStudy(w) && !w.check ? h("p", null, `⭐ Bonus! Get 50% or more on this Hard worksheet for +${HARD_BONUS} extra points.`) : null);
}
// 🚀 After a good mark (85%+): go up a level for more points (the parents choose it) · ⭐ the Hard bonus that came
function levelUpNode(w, pct) {
  const k = w.pick || "normal";
  if (["placement", "level_check"].includes(w.purpose)) return null;
  if (k === "hard") return pct >= 50 && isFreeStudy(w) ? h("p", { class: "ai-note ws-lvl-tip" }, `⭐ Hard level bonus: +${HARD_BONUS} points!`) : null;
  const lv = levelNow(learnRead(w.kid, w.subject));
  if (pct < 85 || wsPickOf(w.kid, w.subject) !== k || lv >= 10) return null;
  return h("p", { class: "ai-note ws-lvl-tip" }, isParentDevice() ? `🚀 ${kidNameOf(w.kid)} got ${pct}%! Time to move the ${w.subject} level up to ${lv + 1}? (🎚️ Worksheet level)`
    : `🚀 Great mark! You're ready for harder work. Ask your parents to move your ${w.subject} level up${k === "normal" && lv >= 6 ? ": Hard worksheets give bonus points!" : " to earn more points!"}`);
}
// 🎨 v233 (Broo2a's picture): the buddy says the mark ("4 of 5, Bana! One little fix and it is perfect."),
// a ring with the score, then every question in a numbered list with ✓ / ½ / ✕ (v255: no "Why?" button, the mistakes show below)
function wsResTopNode(w, c, pct) {
  const u = userById(w.kid), name = kidNameOf(w.kid), wrong = c.questions.filter(q => !q.correct).length;
  const mood = pct >= 80 ? "proud" : pct >= 50 ? "happy" : "think", src = charPic(u, mood);   // (🎭 v241 Broo2a: 80%+ proud · 50-79 happy · under 50 think)
  const say = !c.questions.length ? (pct >= 85 ? "Brilliant work!" : pct >= 60 ? "Good work! Keep going." : "Let's practise this together.")
    : !wrong ? (c.score >= c.max_score ? "Every answer is right!" : "Some answers got part marks. Nearly perfect!") : wrong === 1 ? "One little fix and it is perfect." : pct >= 60 ? `${wrong} little fixes and it is perfect.` : "Let's fix them together, one by one.";
  const col = pct >= 70 ? "#6cc070" : pct >= 40 ? "#f2b84b" : "#ee8a7d";
  // (🎨 v281 Broo2a's design: ONE card: the ring, "Checked!" big with the %, the kid's round face on the right; a kid also gets the buddy's line)
  const face = charPic(u, "happy") || src, tone = pct >= 70 ? "ok" : pct >= 40 ? "mid" : "low";
  return [isParentDevice() ? null : h("div", { class: "ws-buddy3" }, src ? h("img", { src, alt: "" }) : h("span", { class: "ws-bud-e" }, letterOf(u)),
      h("p", null, `${num(c.score)} of ${num(c.max_score)}, ${name}! ${say}`)),
    h("div", { class: "ws-ring3 wr9-top wr9-" + tone }, h("div", { class: "ws-ring", style: `--p:${pct};--rc:${col}` }, h("b", null, `${num(c.score)}/${num(c.max_score)}`)),
      h("div", { class: "wr9-txt" }, h("b", null, "Checked!"), h("small", null, `${pct}%. ${!c.questions.length ? "✍️ Marked by hand, so there's no list of mistakes." : !wrong ? (c.score >= c.max_score ? "No mistakes at all." : "Some answers got part marks.") : isParentDevice() ? "" : "Your mistakes are below."}`)),
      face ? h("span", { class: "wr9-face" }, h("img", { src: face, alt: "" })) : h("span", { class: "wr9-face" }, letterOf(u)))];
}
// 🙋 v260 (Broo2a): on the question itself, for the kid AND the parents: who was asked to check it and when, then who checked it
// "⏳ Waiting for Bro2a to check · asked Fri 4 Dec · 12:06 PM" → "✓ Bro2a checked Q5: right"
function wsAskLine(q) {
  if (q.ask && !q.fixed) { const who = askedMe(q) && isParentDevice() ? "you" : askNames(q), at = whenText(q.askAt);
    return `⏳ Waiting for ${who} to check${at ? " · asked " + at : ""}`; }
  if (q.fixed) return `✓ ${q.fixedBy === me ? "You" : fixerName(q)} checked Q${q.number}: ${q.fixed === "part" ? `${num(q.points)} ${q.points === 1 ? "point" : "points"} (part marks)` : q.fixed === "right" ? "right" : "wrong"}`;
  return "";
}
function wsAnsListNode(w, c) {
  return h("div", { class: "ws-alist" }, c.questions.map(q => {
    const wq = w.questions.find(x => x.number === q.number) || {}, t = String(wq.prompt || `Question ${q.number}`), part = !q.correct && q.points > 0;
    return h("div", { class: "ws-arow" }, h("span", { class: "ws-anum" }, String(q.number)),
      h("div", { class: "ws-atxt" }, h("b", null, t.length > 70 ? t.slice(0, 68) + "…" : t), h("small", null, "Your answer: " + (q.your_answer || "—")),
        wsAskLine(q) ? h("small", { class: "ws-askline" + (q.fixed ? " done" : "") }, wsAskLine(q)) : null),
      h("span", { class: "ws-amk " + (q.correct ? "ok" : part ? "part" : "no"), "aria-label": q.correct ? "Right" : part ? "Part marks" : "Not right yet" }, q.correct ? "✓" : part ? "½" : "✕"));
  }));
}
// 🙋 v255: the questions the kid asked a parent to check, together at the end (parents: Mark right / part marks / Keep it wrong)
function wsAskedNode(w, c) {
  const list = c.questions.filter(q => q.ask && !q.fixed);
  if (!list.length) return null;
  const most = Object.fromEntries(w.questions.map(q => [q.number, q.points])), parent = isParentDevice();
  // (🎨 v281 Broo2a's design: a yellow card, the kid's round face + 🤝 + the line, each question in a white box with a Q tag,
  //  then a green ✓ Mark right, the part marks, a pink ✕ Keep it wrong)
  const ku = userById(w.kid), face = charPic(ku, "happy");
  return h("div", { class: "card ws-askbox wa9" },
    h("div", { class: "wa9-head" }, h("span", { class: "wr9-face wa9-face" }, face ? h("img", { src: face, alt: "" }) : letterOf(ku)),
      h("span", { class: "wa9-hand", "aria-hidden": "true" }, "🤝"),
      h("b", null, parent ? (list.every(askedMe) ? `${kidNameOf(w.kid)} asks you to check` : `${kidNameOf(w.kid)} asked ${[...new Set(list.map(askNames))].join(" and ")} to check`)
        : `You asked ${[...new Set(list.map(askNames))].join(" and ")} to check`)),
    list.map(q => { const wq = w.questions.find(x => x.number === q.number) || {}, t = String(wq.prompt || `Question ${q.number}`);
      return h("div", { class: "ws-askq" },
        h("div", { class: "wa9-q" }, h("p", null, h("b", { class: "wa9-tag" }, `Q${q.number}`), " ", t.length > 140 ? t.slice(0, 138) + "…" : t),
          h("small", null, `Answer: ${q.your_answer || "—"} · Key: ${wq.answer || "—"}`)),
        parent ? (askedMe(q) ? h("div", { class: "btnrow wa9-btns" },
            h("button", { class: "pill wa9-right", data: { wsqfix: `${q.number}|right` } }, "✓ Mark right"),
            partMarksNode(q, most[q.number]),
            h("button", { class: "pill wa9-wrong", data: { wsqfix: `${q.number}|wrong` } }, "✕ Keep it wrong"))
          : h("small", null, `${askNames(q)} will check this.`))
        : h("small", null, wsAskLine(q))); }));
}
// 🎨 v281 a note card: colour, a picture on the left, the text
const wr9Note = (tone, ic, text) => h("div", { class: "ai-note wr9-note wr9-" + tone }, h("span", { class: "wr9-ic", "aria-hidden": "true" }, ic), h("p", null, text));
// 📝 v301 (Broo2a): the notes of a checked worksheet: a kid sees them LAST on the page (under everything); a parent where they always were (each note its own colour card)
function wsNotesTopNode(w) {
  const c = w.check;
  if (!c) return null;
  const notes = [c.overall_note ? wr9Note("blue", "🎉", c.overall_note) : null,
    c.dadNote ? h("p", { class: "ai-note dad" }, `${dadName()}: ${c.dadNote}`) : null,
    c.strong_points && c.strong_points.length ? wr9Note("green", "⭐", "Strong: " + c.strong_points.join(" · ")) : null,
    c.weak_points && c.weak_points.length ? wr9Note("pink", "💪", "Practise: " + c.weak_points.join(" · ")) : null,
    coachTipOf(w) ? wr9Note("yellow", "🎯", "Coach tip: " + coachTipOf(w)) : null].filter(Boolean);
  return notes.length ? h("div", { class: "ws-notestop ai-narrow" }, notes) : null;
}
// The score big, the notes, then the mistakes one by one (parents: "See all answers" for ✓ / ✗ on every question)
function resultNode(w) {
  const c = w.check, most = Object.fromEntries(w.questions.map(q => [q.number, q.points])), pct = Math.round(c.score / c.max_score * 100), parent = isParentDevice();
  if (wsMist.id !== schoolDoc) { wsMist = { id: schoolDoc, i: 0, done: false, show: true }; wsAllAns = false; }
  // (v255 Broo2a's order: 1 the result · 2 the notes · 3 every checked question · 4 the mistakes one by one · 5 the questions the kid asked a parent to check)
  return h("div", { class: "ws-res3" },
    wsResTopNode(w, c, pct),
    // (🎨 v281 Broo2a's design: each note its own colour card with a picture on the left)
    // (🎨 v301 Broo2a: on a KID's phone the notes — Well done / Strong / Practise / Coach tip — go LAST on the page (wsNotesTopNode); parents: here, as before)
    parent ? wsNotesTopNode(w) : null,
    levelUpNode(w, pct),
    spellingNode(c),
    // (v274 Broo2a: no ✓ / ✕ question list for parents: "See all answers" has every question with its buttons;
    //  a parent's mistakes are at the top of the page)
    c.questions.length && !parent ? wsAnsListNode(w, c) : null,
    c.questions.length && !parent ? mistakesNode(w, c) : null,
    parent ? null : wsAskedNode(w, c),
    parent && c.questions.length ? h("div", { class: "btnrow" }, h("button", { class: "wr9-all", data: { wsact: "allans" }, "aria-expanded": String(wsAllAns) }, h("span", { class: "wr9-ic", "aria-hidden": "true" }, "📚"), wsAllAns ? "Hide all answers" : "See all answers")) : null,
    fixedNode(c),
    parent && wsAllAns && c.questions.length ? h("ul", { class: "list" }, c.questions.map(q => h("li", { class: q.ask && !q.fixed ? "ws-asked" : null },
      h("span", { class: "ai-mk " + (q.correct ? "ok" : "no"), "aria-label": q.correct ? "Right" : q.points > 0 ? "Part marks" : "Not right yet" }, q.correct ? "✓" : q.points > 0 ? "🟡" : "✗"),
      h("div", { class: "what" }, `Question ${q.number}`,
        h("small", null, `${q.ask && !q.fixed ? `🙋 ${kidNameOf(w.kid)} asks ${askedMe(q) ? "you" : askNames(q)} to check this · ` : ""}${num(q.points)}${most[q.number] != null ? "/" + num(most[q.number]) : ""} pts${q.your_answer ? ` · wrote: ${q.your_answer}` : ""}${q.note ? " · " + q.note : ""}${q.fixed ? ` · ✓ changed by ${q.fixedBy === me ? "you" : fixerName(q)}` : ""}`),
        partMarksNode(q, most[q.number])),
      h("button", { class: "pill", data: { wsqfix: `${q.number}|${q.correct ? "wrong" : "right"}` } }, q.correct ? "Mark wrong" : "Mark right")))) : null);
}
// 👨‍👩‍👧 What a parent changed (the kid sees it too): "✓ Dad checked Q4: right"
function fixedNode(c) {
  const list = c.questions.filter(q => q.fixed);
  return list.length ? h("p", { class: "ai-note ws-fixed" }, list.map(q => `✓ ${fixerName(q)} checked Q${q.number}: ${q.fixed === "part" ? `${num(q.points)} ${q.points === 1 ? "point" : "points"} (part marks)` : q.fixed === "right" ? "right" : "wrong"}`).join(" · ")) : null;
}
// 🟡 v188: PART MARKS (Broo2a): a parent gives some of a question's points ("Part marks: 1 · 2 …"), for a question worth 2 or more
// (the buttons are the points between 0 and full: 0 = Mark wrong, full = Mark right)
function partMarksNode(q, full) {
  const top = Math.ceil(Number(full) || 0) - 1;
  if (top < 1) return null;
  const vals = Array.from({ length: Math.min(top, 9) }, (_, k) => k + 1);
  return h("div", { class: "ws-partrow" }, h("span", null, `Part marks (out of ${num(full)}):`),
    vals.map(v => h("button", { class: "pill" + (q.fixed === "part" && q.points === v ? " on" : ""), data: { wsqfix: `${q.number}|part:${v}` },
      "aria-label": `Give ${v} of ${num(full)} points` }, `${v}`)));
}
// ✓ / ✗ A parent marks ONE question right or wrong (the AI's check stays as it is everywhere else) → the score, %, mark and learning update
function fixQuestion(wsId, number, to) {
  const w = aiDocs.worksheets[wsId];
  if (!w || !w.check || !isParentDevice()) return;
  const wq = w.questions.find(x => x.number === number), full = wq ? wq.points : 0;
  const qs = w.check.questions.map(q => ({ ...q })), q = qs.find(x => x.number === number);
  if (!q) return;
  const part = /^part:/.test(to) ? Math.max(0, Math.min(full, Number(to.slice(5)) || 0)) : null;   // (🟡 part marks: "part:2" → 2 points)
  if (part != null && (part <= 0 || part >= full)) to = part >= full ? "right" : "wrong";
  const pts = to === "right" ? full : part != null && to.startsWith("part") ? part : 0;
  if (to.startsWith("part")) to = "part";
  const score = Math.max(0, Math.min(w.check.max_score, w.check.score + pts - (q.points || 0)));
  Object.assign(q, { correct: to === "right", points: pts, fixed: to, fixedBy: me });
  delete q.ask; delete q.askTo;
  const c = { ...w.check, questions: qs, score };
  aiSave("worksheets", wsId, { ...w, check: c, status: "Checked ✓" });
  learnAfterCheck(w, c, wsId);   // 🧠 (its % in the history)
  saveWsMark(w.kid, wsId, w, c);
  sessionFromWs(w, wsId, c);   // 📚 the session's % too
  schoolFresh = true;
  render();
  toast(`✓ Q${number} is now ${to === "part" ? `${num(pts)} of ${num(full)} points` : to}. Score: ${num(score)} / ${num(c.max_score)}`, 3000);
}
// 🙋 A kid asks a parent to check one answer (the parent sees it in "Needs you")
// (to = one parent's id, or "all": the kid picks who checks it)
function askQuestion(wsId, number, to) {
  const w = aiDocs.worksheets[wsId];
  if (!w || !w.check) return;
  const ids = to && to !== "all" && isParentId(to) ? [to] : parentsList().map(u => u.id);
  const qs = w.check.questions.map(q => q.number === number ? { ...q, ask: true, askTo: ids, askAt: new Date().toISOString() } : q);
  aiSave("worksheets", wsId, { ...w, check: { ...w.check, questions: qs } });
  pushNow([{ title: `${kidNameOf(w.kid)} asks you to check Q${number}`, body: `${w.subject}: tap to check it.`, tag: "ask-" + wsId, to: ids }]);   // 📲 v280
  schoolFresh = true;
  render();
  toast(`🙋 Sent! ${askNames({ askTo: ids })} will check Q${number}.`, 3000);
}
// 🙋 The buttons on a mistake: "Ask Dad" · "Ask Mum" · "Ask both" (one button when there's only one parent)
function askButtonsNode(number) {
  const ps = parentsList();
  return h("div", { class: "btnrow ws-askrow", dir: "ltr" }, h("span", { class: "ws-askq" }, "🙋 Not fair? Ask a parent to check:"),
    ps.map(u => h("button", { data: { wsqask: `${number}|${u.id}` } }, `Ask ${u.name}`)),
    ps.length > 1 ? h("button", { data: { wsqask: `${number}|all` } }, "👨‍👩‍👧 Ask both") : null);
}
const askNames = q => { const ids = q.askTo && q.askTo.length ? q.askTo : parentsList().map(u => u.id);
  return ids.map(id => (userById(id) || {}).name).filter(Boolean).join(" or ") || dadName(); };
const fixerName = q => (q.fixedBy && userById(q.fixedBy) && userById(q.fixedBy).name) || dadName();
// Is this question waiting for ME (a parent)? (no list = asked before v161: every parent)
const askedMe = q => q.ask && !q.fixed && (!q.askTo || !q.askTo.length || q.askTo.includes(me));
// 🙋 Worksheets with an answer a kid asked about (for the parents' "Needs you") → [{ id, w, nums }]
const askedWs = () => Object.entries(aiDocs.worksheets).filter(([, w]) => w && w.check && w.check.questions.some(askedMe))
  .map(([id, w]) => ({ id, w, nums: w.check.questions.filter(askedMe).map(q => q.number),
    at: w.check.questions.filter(askedMe).map(q => q.askAt || "").sort().pop() || "" }));   // (🕘 v253 the newest ask)
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-wsqfix], [data-wsqask], [data-wsaskopen]");
  if (!b) return;
  if (b.dataset.wsqfix) { const [n, to] = b.dataset.wsqfix.split("|"); return fixQuestion(schoolDoc, Number(n), to); }
  if (b.dataset.wsqask) { const [n, to] = b.dataset.wsqask.split("|"); return askQuestion(schoolDoc, Number(n), to); }
  if (b.dataset.wsaskopen) { openAiDoc("worksheet", b.dataset.wsaskopen); return; }   // (v274: the check box is at the top; no long "all answers" list)
});
// ✕ v180: a parent removes a "please check" alert (the AI's mark stays as it is; the kid's question is closed)
function askDismiss(which) {
  if (!isParentId(me) || isKidDevice()) return;
  const list = askedWs().filter(x => which === "all" || x.id === which);
  list.forEach(x => {
    const w = aiDocs.worksheets[x.id];
    if (!w || !w.check) return;
    const questions = w.check.questions.map(q => { if (!askedMe(q)) return q; const { ask, askTo, askAt, ...rest } = q; return rest; });
    aiSave("worksheets", x.id, { ...w, check: { ...w.check, questions } });
  });
  if (list.length) toast(list.length === 1 ? "✕ Alert removed." : `✕ ${list.length} alerts removed.`, 2500);
  render();
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-wsaskx]");
  if (b) askDismiss(b.dataset.wsaskx);
});
// ✏️ Bro2a changes the score / adds his own note
function fixFormNode(w) {
  const c = w.check;
  return h("div", { class: "sc-form" },
    h("b", null, "Your mark for the whole worksheet"),   // (v274 Broo2a: clear wording)
    h("p", { class: "hint" }, "Use this if you marked the paper yourself. To fix one question, use See all answers."),
    h("div", { class: "row" },
      h("div", null, h("label", { class: "small", for: "wsfScore" }, "Mark"), h("input", { type: "number", id: "wsfScore", min: 0, step: "any", value: c ? c.score : "" })),
      h("div", null, h("label", { class: "small", for: "wsfMax" }, "Out of"), h("input", { type: "number", id: "wsfMax", min: 1, step: "any", value: c ? c.max_score : wsTotal(w) || 10 }))),
    h("div", { class: "row" }, h("div", null, h("label", { class: "small", for: "wsfNote" }, `${dadName()}'s note`),
      h("input", { type: "text", id: "wsfNote", maxlength: 400, value: (c && c.dadNote) || "", placeholder: "Great work! Practise question 4 again." }))),
    h("div", { class: "btnrow" }, h("button", { class: "primary", data: { wsact: "fixsave" } }, "💾 Save"), h("button", { data: { wsact: "fixcancel" } }, "Cancel")),
    h("div", { class: "err", id: "wsfErr" }));
}
function wsAction(act) {
  const id = schoolDoc, w = aiDocs.worksheets[id];
  if (!w) return;
  if ((act === "answers" || act === "key") && !answersOpen(w)) { wsAnswers = false; return answersLocked(id); }   // 🔒 a kid before the check
  // ❌ the mistakes one by one · 📋 all answers (parents)
  if (act === "mistnext") { wsMist.i++; schoolFresh = true; return render(); }
  if (act === "mistdone") { wsMist.show = false; schoolFresh = true; return render(); }
  if (act === "mistagain" || act === "mistfix") { wsMist = { id: id, i: 0, done: false, show: true }; schoolFresh = true; return render(); }
  if (act === "allans" && isParentDevice()) { wsAllAns = !wsAllAns; schoolFresh = true; return render(); }
  if (act === "answers") { wsAnswers = !wsAnswers; return render(); }
  if (act === "pdf") return worksheetPdf(w);                     // (never with the answers, even when 🔑 is open)
  if (act === "key") return answerKeyPdf(w);                     // (🔒 a kid: only after the check, see above)
  if (act === "again") return openWsOpts(w.kid, w.subject, w.topics, w.count, w.work, w.part);
  if (act === "upload") {
    if (w.check && !isDadNow()) return toast(`It's checked already. Ask ${dadName()} 🙂`);
    aiPick = { ws: id };
    $("aiFile").value = "";
    return $("aiFile").click();
  }
  if (act === "check") return checkWorksheet(id);
  if (act === "fix" && isDadNow()) { wsFix = !wsFix; schoolFresh = true; render(); if ($("wsfScore")) $("wsfScore").focus(); return; }
  if (act === "fixcancel") { wsFix = false; schoolFresh = true; return render(); }
  if (act === "fixsave") return saveWsFix(id);
  if (act === "delete") return deleteWorksheet(id);
}
// ⬆ Upload my answers: photos (1600px JPEG) or a PDF, kept in the School files, linked to the worksheet
async function addAnswerFiles(wsId, files) {
  const w = aiDocs.worksheets[wsId];
  if (!w || (w.check && !isDadNow())) return;
  const s = schoolFor(w.kid), ids = [];
  toast("⬆ Getting your answers ready…", 2500);
  for (const file of files) {
    let r;
    try { r = await readSchoolFile(file, 1600); }
    catch (err) {
      toast(err.message === "big" ? "That file is too big (a PDF can be 700 KB at most). Try photos instead."
        : err.message === "type" ? TYPE_TEXT : "Couldn't read that file. Please try another one.", 5000);
      continue;
    }
    const id = newId(), n = (w.answers.length + ids.length + 1);
    s.files[id] = { subject: w.subject, name: (`Answers – ${w.title}` + (n > 1 ? ` (${n})` : "")).slice(0, 60), kind: r.kind, size: r.size,
                    date: todayYmd(), by: me, worksheet: wsId };
    storeFileData(id, w.kid, r.url);
    ids.push(id);
  }
  if (!ids.length) return;
  writeData();
  const now = aiDocs.worksheets[wsId] || w;
  aiSave("worksheets", wsId, { ...now, answers: [...new Set([...answerIdsOf(now, wsId, s), ...ids])].slice(0, 20), status: now.check ? "Checked ✓" : "Answers uploaded" });
  // ⭐ Free study (outside a planned session): +2 +15 instead of 📤 +5 (once a worksheet; the first 3 a day for each subject)
  if (isFreeStudy(now)) {
    const free = giveFreeUp(now, wsId);
    if (free) writeData();
    render();
    if (free > 0) return toast("📎 The answers are uploaded! Now tap ✅ Check now: your points come with the check ⭐", 4000, colorsOf(userById(w.kid)).color);
    if (free < 0) return toast(freeCapText(now.subject), 6000);
    return toast("📎 The answers are uploaded! Now tap ✅ Check now.", 3500);
  }
  const got = giveStudy(w.kid, "up", wsId);   // 📤 +5 ⭐ (once a worksheet)
  render();
  toast(`📎 The answers are uploaded!${got ? ` +${STUDY_POINTS.up} ⭐` : ""} Now tap ✅ Check now.`, 3500);
}
// 📸 The thumbnails: each answer photo, from this device or the cloud (after the page is drawn)
function fillAnswerThumbs(root) {
  root.querySelectorAll("img[data-ansimg]").forEach(img => fileUrl(img.dataset.ansimg).then(url => {
    if (!url) return;
    if (url.startsWith("data:image/")) img.src = url; else img.replaceWith(h("span", { class: "e" }, FILE_EMOJI.pdf));
    mendAnswerMeta(img.dataset.ansimg, url);
  }).catch(() => {}));
}
// 🩹 v199: the worksheet's answers = the ones it lists + every answer file in 🎒 School files that says it belongs to this worksheet
// (the photo was taken, but the worksheet's own list came back from the cloud without it a few seconds later: it stays)
function answerIdsOf(w, wsId, s) {
  const own = (w.answers || []).filter(okId);
  const more = Object.keys(s.files).filter(fid => s.files[fid].worksheet === wsId && !own.includes(fid))
    .sort((a, b) => String(s.files[a].date).localeCompare(String(s.files[b].date)));
  return [...own, ...more].slice(0, 20);
}
// 🩹 v198: an answer photo the worksheet lists, but whose details (name, kind …) are missing in 🎒 School files on this device
// (e.g. a cloud change that came in a moment later without them): still shown and checked, never "gone"
function answerMeta(w, s, fid) {
  return s.files[fid] || { subject: w.subject, name: `Answers – ${w.title}`.slice(0, 60), kind: "image", size: 0, date: w.date || todayYmd(), by: w.kid };
}
// (the photo itself is there: its details go back into 🎒 School files, so it's in the folder again on every phone)
function mendAnswerMeta(fid, url) {
  const wsId = Object.keys(aiDocs.worksheets).find(id => (aiDocs.worksheets[id].answers || []).includes(fid));
  const w = wsId && aiDocs.worksheets[wsId];
  if (!w || !exists(w.kid)) return;
  const s = schoolFor(w.kid);
  if (s.files[fid]) return;
  if (isKidDevice() && w.kid !== kidDeviceId()) return;
  const n = w.answers.indexOf(fid) + 1, kind = url.startsWith("data:application/pdf") ? "pdf" : "image";
  s.files[fid] = { subject: w.subject, name: (`Answers – ${w.title}` + (n > 1 ? ` (${n})` : "")).slice(0, 60), kind, size: bytesOf(url),
                   date: /^\d{4}-\d{2}-\d{2}$/.test(w.date || "") ? w.date : todayYmd(), by: w.kid, worksheet: wsId };
  console.warn("🩹 Answer file details put back:", fid);
  writeData("auto");
  if (screen === "school") render();
}
// 🗑 An answer photo may go before the check: the kid (their own worksheet, also on their own device) or a parent. After the check: locked.
const canRemoveAnswer = (w, f) => !w.check && canChange(f) && (!isKidDevice() || w.kid === kidDeviceId());
async function removeAnswerFile(fid) {
  const w = aiDocs.worksheets[schoolDoc], s = schoolFor(schoolKid), f = s.files[fid];
  if (!w || !f || !canRemoveAnswer(w, f)) return;
  if (!await askSure(`Remove “${f.name}”? Then you can take it again.`)) return;
  deleteFileData(fid);
  delete s.files[fid];
  writeData();
  const answers = answerIdsOf(w, schoolDoc, s).filter(x => x !== fid);
  aiSave("worksheets", schoolDoc, { ...w, answers, status: w.check ? "Checked ✓" : answers.length ? "Answers uploaded" : "To do" });
  render();
}
// 🤖 Check: the answer photos + the answer key → the score. Saved on the worksheet AND as a "Worksheet" mark (+10 ⭐ the first time).
// ✅ Check: any problem (also an unexpected one) is kept and shown under the button (see aiFailFor)
async function checkWorksheet(wsId) {
  try { await checkWorksheetNow(wsId); }
  catch (err) {
    console.error("Check:", err);
    aiFail = { key: "check|" + wsId, text: isKidDevice() ? "😴 The checking didn't work. Ask your parent." : "⚠️ Something went wrong while checking. Please try again later.", at: Date.now() };   // (v317: the detail is in ⚙️ App problems via console.error)
    schoolFresh = true; render();
  }
}
// ✅ A safety net after the AI check: an answer the AI wrote down EXACTLY like the key (the same matching letters, the same order
// letters, the same choice letter or text) is always right, even if the AI said wrong. (Never the other way: it only ever adds marks.)
const wsPairs = t => { const p = {}; String(t || "").replace(/(\d+)\s*[-–—:→=.)]?\s*([A-Za-zء-ي])(?!\p{L})/gu, (m, n, l) => { p[n] = /[a-z]/i.test(l) ? l.toUpperCase() : l; }); return p; };
const wsLetters = t => (String(t || "").match(/(?<!\p{L})[A-Ja-j](?!\p{L})/gu) || []).map(x => x.toUpperCase()).join("");
function wsSameAsKey(w, wq, said) {
  if (!wq || !String(said || "").trim()) return false;
  if (wq.kind === "matching") {
    const m = matchCols(wq, isArabicWs(w)), key = m ? m.key : wsPairs(wq.answer), got = wsPairs(said), ks = Object.keys(key);
    return ks.length > 0 && ks.length === Object.keys(got).length && ks.every(k => got[k] === key[k]);
  }
  if (isOrderQ(wq)) { const k = orderKey(wq); return !!k && (wsLetters(said) === k.join("") || wsOrderSeq(said, k.length).join("") === k.join("")); }
  if (isChoiceQ(wq)) { const i = optFind(wq.options, wq.answer);
    if (i < 0) return wsSameText(said, wq.answer);   // (the key isn't one of the choices: the same text is right)
    // (v185: 1. the same words as a choice decide · 2. else the letter the kid wrote, also said in a longer way: "A (30 cm)", "A ✓",
    //  "(A)", "Q3 A", "أ" · 3. else the old near match. E.g. "A cat" with the choices "A dog" / "A cat" is the words "A cat", not the letter A)
    const ex = wq.options.findIndex(o => String(o).trim() === String(said).trim());   // (v299: the exact words of a choice decide first)
    if (ex >= 0) return ex === i;
    const byText = wsTextIdx(wq.options, said);
    if (byText >= 0) return byText === i;
    const L = wsKidLetter(wq.options, said);
    if (L) return L === (OPT_LETTERS[i] || "");
    return optFind(wq.options, said) === i;
  }
  // (any other question: the kid's answer is the key itself, e.g. "A" = "A", "30cm" = "30 cm")
  // (v191: also the final answer after the working: "475 - 150 = 325" = "325 (475 − 150)")
  const ends = x => [x, String(x || "").replace(/\s*\([^)]*\)\s*$/, ""), String(x || "").split("=").pop()];
  if (ends(said).some(a => a.trim() && ends(wq.answer).some(k => wsSameText(a, k) || wsSameWithUnit(a, k)))) return true;
  // (v210: the key asks for 2 things with the SAME number, e.g. "Biggest number 40 · top of the scale 40": the kid's one number 40 is right)
  const kn = String(wq.answer || "").match(/-?\d+(?:[.,]\d+)?/g) || [], said1 = wsPlain(said).match(/^(-?\d+(?:[.,]\d+)?)[a-z°%]*$/);
  return kn.length > 1 && !!said1 && kn.every(n => n === said1[1]);
}
// (v191: the key is just a number and the kid wrote that number + its unit: "3 V" = "3", "25 cm" = "25", "40°C" = "40".
//  Only real units count, so "3x" ≠ "3" and "34" ≠ "3")
const WS_UNITS = new Set(("v volt volts a amp amps ampere amperes w watt watts ω ohm ohms j joule joules n newton newtons hz kw kwh " +
  "mm cm m km in ft mi g kg mg t l ml cl s sec secs second seconds min mins minute minutes h hr hrs hour hours day days week weeks " +
  "° °c °f c f k % percent cm² cm2 m² m2 km² km2 mm² mm2 cm³ cm3 m³ m3 mm³ mm3 m/s km/h kmh kph mph aed dhs dh dirham dirhams $ fils " +
  "unit units sq.cm squarecm squarem cubiccm").split(" "));
function wsSameWithUnit(said, key) {
  const k = wsPlain(key), a = wsPlain(said);
  if (!/^-?\d+(?:[.,]\d+)?$/.test(k) || !a.startsWith(k)) return false;
  const u = a.slice(k.length).replace(/\.$/, "");
  return WS_UNITS.has(u);
}
// (the same answer, only spaces, capitals or a full stop at the end different: "30cm" = "30 cm", "Paris." = "paris";
//  signs stay: "-5" ≠ "5", "3/4" ≠ "34", "1.5" ≠ "15")
const wsPlain = x => String(x || "").toLowerCase().replace(/[“”„«»]/g, '"').replace(/[‘’]/g, "'").replace(/[\s.!?,;:]+$/, "").replace(/\s+/g, "");
const wsSameText = (a, b) => !!wsPlain(a) && wsPlain(a) === wsPlain(b);
// 🔤 The letter the kid wrote for a choice question, said in a longer way → "A" … or "" (not sure). OK: "A", "a)", "(A)", "A ✓",
// "A (circled)", "Q3: A", "3 - A", "أ", or the letter + its own choice's words ("A) 30 cm", "A (30 cm)"). Not OK: "a dog" (words, not a letter).
const WS_AR_ABC = { "أ": "A", "ا": "A", "ب": "B", "ج": "C", "د": "D" };
function wsKidLetter(opts, said) {
  let t = String(said || "").trim();
  const n = t.match(/^q?\s*\d+\s*[).:\-–—=]?\s*(\(?(?:[A-Ja-j]|[أابجد])\)?\.?)$/iu);   // ("Q3 A", "3-A": only a number + one letter)
  if (n) t = n[1];
  const m = t.match(/^\(?([A-Ja-j]|[أابجد])(?![\p{L}\p{N}])\)?\s*[).:\-–—=]?\s*(.*)$/su);
  if (!m) return "";
  const L = WS_AR_ABC[m[1]] || m[1].toUpperCase();
  if (!(OPT_LETTERS.indexOf(L) < opts.length)) return "";   // (not a letter on the paper: "F" for False, "T" for True …)
  const rest = m[2].replace(/\b(circled|ticked|chosen|written|picked|in the box)\b/gi, "");
  if (!/[\p{L}\p{N}]/u.test(rest)) return L;
  return optFind(opts, rest) === OPT_LETTERS.indexOf(L) ? L : "";   // (the words after the letter are that letter's choice)
}
// (which choice has the SAME words as the kid's answer, with or without "A)" in front: no guessing) → its index or -1
function wsTextIdx(opts, said) {
  const a = optNorm(said), ex = opts.map(optExact).indexOf(optExact(said));
  if (ex >= 0) return ex;
  const same = opts.map(optNorm).reduce((l, x, k) => a && x === a ? [...l, k] : l, []);
  return same.length === 1 ? same[0] : -1;
}
// (v259: for matching / ordering / choice the checker first writes "My own answer: 1-C, 2-A, 3-B." in the note, solved from the
//  printed words. The kid's answer equal to THAT is right too, even when the key (made by the AI with the worksheet) was wrong,
//  e.g. Caterpillar / Tadpole / Chick: the key said Chick = "young mammal", the kid's 3-B "young bird" was right but got 2/3.
//  The "My own answer" part is taken off the note the kid sees.)
const WS_OWN = /^\s*my own answer\s*:\s*([^\n]*?)\s*(?:\.(?=\s|$)|\n|$)\s*/i;
// (v266: the checker sometimes says it in the MIDDLE of its note: "… Wait, check: the key says 2-C, 3-A, but my own answer is 2-A
//  (gathering = …), 3-C (…). So the key was wrong." → its pairs, over the key's pairs for the numbers it didn't say)
const WS_OWN_MID = /my own answer (?:is|would be|was)?\s*:?\s*([^\n]*?)(?:\.(?=\s|$)|\n|$)/i;
function wsOwnSame(w, wq, own, said) {
  if (!wq || !own || !String(said || "").trim()) return false;
  if (isOrderQ(wq)) { const a = wsLetters(own); return a.length > 1 && a === wsLetters(said); }
  return wsSameAsKey(w, { ...wq, answer: own }, said);
}
function wsSureRight(w, c) {
  let score = c.score;
  c.questions.forEach(q => {
    const wq = w.questions.find(x => x.number === q.number), m = String(q.note || "").match(WS_OWN), mid = !m && String(q.note || "").match(WS_OWN_MID);
    let own = m ? m[1] : mid ? mid[1] : "";
    if (m) q.note = String(q.note).slice(m[0].length);
    if (own && wq && wq.kind === "matching") { const key = matchCols(wq, isArabicWs(w)), mix = { ...(key ? key.key : wsPairs(wq.answer)), ...wsPairs(own) };
      own = Object.keys(mix).sort((a, b) => a - b).map(n => `${n}-${mix[n]}`).join(", "); }
    const byKey = wsSameAsKey(w, wq, q.your_answer), byOwn = !byKey && wq && (wq.kind === "matching" || isOrderQ(wq) || isChoiceQ(wq)) && wsOwnSame(w, wq, own, q.your_answer);
    // ❌ v299 (Broo2a: Bana wrote A, the right answer was D, she got the marks): a choice question the AI called right, but the
    // kid's letter is clearly ANOTHER choice than the key (and than the checker's own answer, if it gave one) → wrong, 0 marks
    if (q.correct && !q.fixed && wq && isChoiceQ(wq) && !byKey && !byOwn) {
      const said = String(q.your_answer || "").trim(), ex = wq.options.findIndex(o => String(o).trim() === said);   // (the exact words of a choice first: capitals matter)
      const ki = optFind(wq.options, wq.answer), t = ex >= 0 ? ex : wsTextIdx(wq.options, said), L = t >= 0 ? OPT_LETTERS[t] : wsKidLetter(wq.options, said);
      const li = L ? OPT_LETTERS.indexOf(L) : -1;
      if (ki >= 0 && li >= 0 && li < wq.options.length && li !== ki) {
        score = Math.max(0, score - (q.points || 0));
        Object.assign(q, { correct: false, points: 0, note: `You wrote ${L}. The right answer is ${OPT_LETTERS[ki]}: ${wq.options[ki]}${/[.!?]$/.test(String(wq.options[ki]).trim()) ? "" : "."}` });
      }
      return;
    }
    if (q.correct || !(byKey || byOwn)) return;
    const full = wq.points || 0;
    score = Math.min(c.max_score, score + Math.max(0, full - (q.points || 0)));
    Object.assign(q, { correct: true, points: Math.max(q.points || 0, full), note: byOwn ? "Right ✓ The answer key was wrong. Your answer is right." : "Right ✓" }, byOwn ? { explanation: "" } : {});
  });
  c.score = score;
  return c;
}
// 🔢 v266 (Broo2a: one wrong step cost 3 marks): PUT IN ORDER is marked by the APP: each step in its right place earns its share of
// the marks (4 steps, 3 marks, 3 right → 2.5). Only ever ADDS marks to the AI's, never takes any away.
// The kid's answer as the letters in order: "A-2, B-1, C-4, D-3" (numbers in boxes) · "1st C, 2nd A …" / "C, A, B, D" (old style)
function wsOrderSeq(said, n) {
  const t = String(said || ""), L = OPT_LETTERS.slice(0, n).split("");
  // (v297 Broo2a: the kids often write LETTERS in the boxes: "A-C, B-A, C-D, D-B" = box A holds C = C is 1st → C, A, D, B)
  const lb = {}; t.replace(/(?<!\p{L})([A-Ja-j])\s*[-–:=→)]\s*([A-Ja-j])(?!\p{L})/gu, (m, a, b) => { lb[a.toUpperCase()] = b.toUpperCase(); });
  if (L.every(l => lb[l])) return L.map(l => lb[l]);
  if (!/\d\s*(?:st|nd|rd|th)\b/i.test(t)) {
    const pos = {}; t.replace(/(?<!\p{L})([A-Ja-j])\s*[-–:=→)]?\s*(\d{1,2})(?!\d)/gu, (m, l, d) => { pos[l.toUpperCase()] = Number(d); });
    if (L.every(l => pos[l] >= 1 && pos[l] <= n)) { const seq = []; L.forEach(l => { seq[pos[l] - 1] = seq[pos[l] - 1] ? "?" : l; }); return seq.map(x => x || "?"); }
    const nums = t.match(/\d{1,2}/g);   // (only the numbers, in letter order: "2, 1, 4, 3")
    if (nums && nums.length === n && !/[A-Ja-j](?!\p{L})/u.test(t.replace(/\d+/g, ""))) { const seq = []; nums.forEach((d, i) => { const k = Number(d) - 1; seq[k] = seq[k] ? "?" : L[i]; }); return seq.map(x => x || "?"); }
  }
  return wsLetters(t).split("");
}
function wsOrderMarks(w, c) {
  c.questions.forEach(q => {
    const wq = w.questions.find(x => x.number === q.number), k = wq && isOrderQ(wq) && orderKey(wq);
    if (!k || q.correct || q.fixed) return;
    const seq = wsOrderSeq(q.your_answer, k.length), right = k.filter((l, i) => seq[i] === l).length;
    const pts = Math.round(wq.points * right / k.length * 2) / 2;
    if (right === k.length) Object.assign(q, { correct: true, points: wq.points, note: "Right ✓" });
    else if (pts > (q.points || 0)) Object.assign(q, { points: pts, note: `${right} of ${k.length} steps in the right place. ${q.note || ""}`.trim() });
  });
  return c;
}
// 📦 v297 (Broo2a: Mody wrote all 4 word-box answers like the key and got 2/4): a FILL-IN with parts a) b) c) … is marked
// part by part by the APP: each part the same as the key's part earns its share. Only ever ADDS marks to the AI's, like put in order.
function wsBoxParts(t) {
  const out = {};
  String(t || "").replace(/(?:^|[\s;,])([a-h])\)\s*([\s\S]*?)(?=[\s;,]+[a-h]\)|$)/g, (m, l, v) => { out[l] = v.trim(); return m; });
  return out;
}
function wsBoxMarks(w, c) {
  c.questions.forEach(q => {
    const wq = w.questions.find(x => x.number === q.number);
    if (!wq || !["fill_blank", "short_answer"].includes(wq.kind) || q.correct || q.fixed) return;
    const key = wsBoxParts(wq.answer), got = wsBoxParts(q.your_answer), ls = Object.keys(key);
    if (ls.length < 2) return;
    // (✂️ v299 Broo2a point 5: also questions with parts a) b) …: "a) He fills 7 cards. b) …" · a part = its key, or its one number,
    //  or an "(or …)" / "(accept: …)" answer in brackets)
    const nums = x => String(x || "").match(/-?\d+(?:[.,]\d+)?(?:\/\d+)?/g) || [];
    const same = (a, k) => {
      if (!a) return false;
      const alts = [k, k.replace(/\s*\([^)]*\)\s*$/, ""), ...[...k.matchAll(/\((?:or|accept:?)\s*([^)]*)\)/gi)].flatMap(m => m[1].split(/\s+\/\s+|,?\s+or\s+/))];
      return alts.some(x => x.trim() && (wsSameText(a, x) || wsSameWithUnit(a, x) || wsSameAsKey(w, { kind: "short_answer", options: [], answer: x }, a)))
        || (wq.kind === "short_answer" && nums(k).length === 1 && nums(a).length === 1 && nums(a)[0] === nums(k)[0]);
    };
    const right = ls.filter(l => same(got[l], key[l])).length, pts = Math.round(wq.points * right / ls.length * 2) / 2;
    if (right === ls.length) Object.assign(q, { correct: true, points: wq.points, note: "Right ✓" });
    else if (pts > (q.points || 0)) Object.assign(q, { points: pts, note: `${right} of ${ls.length} parts right. ${q.note || ""}`.trim() });
  });
  return c;
}
// 🔢 v191 the check's total is ALWAYS the worksheet's own total (the "Total: __ / N" on the paper), and the score is the sum of
// the questions' points, each between 0 and that question's marks (a right one = full marks). Before, the AI's own sums could differ.
function wsSameTotal(w, c) {
  const max = wsTotal(w);
  if (!(max > 0) || !c.questions.length) return c;
  c.questions.forEach(q => {
    const wq = w.questions.find(x => x.number === q.number);
    if (!wq) return;
    q.points = q.correct ? wq.points : Math.max(0, Math.min(wq.points, Number(q.points) || 0));
  });
  c.max_score = max;
  c.score = Math.min(max, c.questions.filter(q => w.questions.some(x => x.number === q.number)).reduce((n, q) => n + q.points, 0));
  return c;
}
async function checkWorksheetNow(wsId) {
  const w = aiDocs.worksheets[wsId];
  if (!w) return;
  if (w.check && !isDadNow()) return toast(`It's checked already. Ask ${dadName()} 🙂`);
  const s = schoolOf(w.kid), ids = answerIdsOf(w, wsId, s);
  if (!ids.length) return toast("⬆ Upload your answers first.", 3000);
  if (!aiReady()) return toast("🔌 " + AI_OFF, 4500);
  let urls = [];
  try { urls = await Promise.all(ids.map(fileUrl)); } catch (e) {}
  if (urls.length !== ids.length || urls.some(u => !u)) return toast("📎 The answer files aren't on this device yet. Please try again in a moment.", 4500);
  const total = urls.reduce((n, u) => n + bytesOf(u), 0);
  if (total > AI_MAX) return toast(tooBigText(total), 6000);
  let files;
  try { files = await aiFilesFor(ids.map((f, i) => ({ name: answerMeta(w, s, f).name, url: urls[i] }))); }
  catch (err) { return toast(aiFileError(err), 6000); }
  const lv = learnRead(w.kid, w.subject);   // (🧠 each question's skill and difficulty, and the level before this worksheet)
  // (✏️ the PDF's ANSWER SHEET: the kid writes the question number + the letter of a choice, so the key says the letter too)
  // (each choice question also sends its choices WITH the letters printed on the paper, so the checker never has to guess them)
  const lettered = q => q.options.map((o, i) => `${OPT_LETTERS[i] || i + 1}) ${o}`);
  const keyOf = q => { if (isOrderQ(q)) { const k = orderKey(q);
      if (k && q.numbox) return `${q.options.map((_, i) => `${OPT_LETTERS[i]}-${k.indexOf(OPT_LETTERS[i]) + 1}`).join(", ")} (the child writes a NUMBER by each letter, 1 = first; give your_answer the same way, e.g. "A-2, B-1, C-4, D-3". In order: ${q.answer})`;
      return k ? `${k.join(", ")} (letters in order: ${q.answer})` : q.answer; }
    if (q.kind === "matching") { const m = matchCols(q, isArabicWs(w)), ks = m ? Object.keys(m.key) : [];   // (🔗 the letters printed on the paper)
      // (v249: also the WORDS of both columns as printed, so the checker can solve the pairs itself and spot a wrong key:
      //  before, it only saw letters, e.g. Arabic 1. سعيد … أ. فرحان with a key that had 1 and 2 swapped → a right kid got 2/4)
      const cols = m ? ` Column 1 on the paper: ${m.left.map((x, i) => `${i + 1}. ${x}`).join("; ")}. Column 2 on the paper: ${m.right.map((x, i) => `${m.letters[i]}. ${x}`).join("; ")}.` : "";
      return ks.length ? `${ks.map(n => `${n}-${m.key[n]}`).join(", ")} (${q.answer})${cols}` : q.answer; }
    if (!isChoiceQ(q)) return q.answer; const i = optFind(q.options, q.answer);
    return i >= 0 ? `${OPT_LETTERS[i] || i + 1}) ${q.options[i]}` : q.answer; };
  const extraOf = q => { if (!isChoiceQ(q) && !isOrderQ(q)) return {};
    const i = isChoiceQ(q) ? optFind(q.options, q.answer) : -1;
    return { choices_on_paper: lettered(q), ...(i >= 0 ? { correct_letter: OPT_LETTERS[i] || String(i + 1) } : {}) }; };
  const r = await callAi("check", { ...kidInfo(w.kid), ...(lv ? { level: lv.level } : {}), subject: w.subject, lang: isArabicWs(w) ? "ar" : "en",   // (v255: the notes' language, never guessed)
    ...(typeof arCheckBody === "function" ? arCheckBody(w) : {}),   // (🇦🇪 v331 ADROS Arabic course: its marking rules + the family's harakat setting)
    title: `${w.title} (the child may answer on an ANSWER SHEET page instead: each question's number with the answer, the letter A, B, C … written in a box for a choice question (older sheets: a circled or filled circle), for matching a small table with the numbers 1, 2, 3 … on top and the letter the child wrote under each number, and for ordering the step letters A, B, C … written in order next to 1st, 2nd, 3rd …. IMPORTANT: the letters in choices_on_paper are EXACTLY the letters printed on the child's paper. For a choice question, the child is right when the letter they wrote or circled equals correct_letter. Never re-letter the choices yourself). ${CHECK_RULES}${wsWordsCheck(w.kid, w.subject)}${isArabicWs(w) ? "" : " LANGUAGE: this worksheet is in ENGLISH, so write overall_note, every question's note and explanation, strong_points, weak_points and coach_tip in simple English, even if some Arabic appears on the paper."}`,
    answerKey: w.questions.map(q => ({ number: q.number, answer: keyOf(q), ...extraOf(q), points: q.points,
                                       ...(isChoiceQ(q) || isOrderQ(q) || q.kind === "matching" ? {} : { marking: wsPartOf(q) === "C" ? MARK_EXPLAIN : MARK_SHORT }),
                                       ...(q.skill ? { skill: q.skill } : {}), ...(q.difficulty ? { difficulty: q.difficulty } : {}),
                                       ...(q.picture ? { picture: q.picture.alt || q.picture.title || q.picture.type } : {}) })), files }, "check|" + wsId);
  if (!r) { schoolFresh = true; return render(); }   // (⚠️ the reason shows under the button)
  // 📷 v317 (QA report): the photo isn't this worksheet → no mark, no 0%, no stars: ask for a new photo
  if (r.wrong_paper === true) {
    const say = "📷 This photo doesn't look like this worksheet. Please take a new photo of the right worksheet.";
    aiFail = { key: "check|" + wsId, text: say, at: Date.now() }; schoolFresh = true; render(); return toast(say, 6000);
  }
  const c = cleanCheck({ ...r, at: todayYmd() }, wsTotal(w));
  if (c) { wsSureRight(w, c); wsOrderMarks(w, c); wsBoxMarks(w, c); wsSameTotal(w, c); if (typeof arHrMark === "function") arHrMark(w, c); }   // (✅ an answer exactly like the key is right · 🔢 the total = the paper's total)
  if (!c) { aiFail = { key: "check|" + wsId, text: "🤖 The check came back empty. Please try again.", at: Date.now() }; schoolFresh = true; render(); return toast("🤖 The check came back empty. Please try again.", 4000); }
  c.aiScore = c.score;
  const now = aiDocs.worksheets[wsId] || w;
  aiSave("worksheets", wsId, { ...now, answers: answerIdsOf(now, wsId, s), check: c, status: "Checked ✓" });   // (with its subject and part, and 💪 🎯 🦉)
  sessionFromWs(now, wsId, c);
  learnAfterCheck(now, c, wsId);   // 🧠 skills, level and history (saved with the mark just below)
  const first = saveWsMark(now.kid, wsId, now, c);
  // (👨‍👩‍👧 no school points for a parent who checks it: the kid earns them)
  notifyCheck(now, c);
  if (now.purpose === "placement") afterPlacement(now.kid, wsId, c, first);   // 🧪 → the level (and 📋 the brief when all are checked)
  if (now.purpose === "level_check") afterLevelCheck(now.kid, now, c);       // 🧭 the subject's first level check → its level (saved once)
  render();
  const color = colorsOf(userById(now.kid)).color;
  if (first) {
    celebrate(innerWidth / 2, innerHeight / 3, color, true);
    if (!isParentPhone()) pointPop(POINTS_EACH, color);   // ✏️ +10 ⭐ points (homeworkPoints: every checked worksheet; the weekly 🎯 score follows the mark)
    toast(`🎉 ${num(c.score)}/${num(c.max_score)}! Worksheet done +${POINTS_EACH} ⭐`, 3500, color,
      [now.kid, (p => p >= 0.8 ? "wow" : p >= 0.5 ? "thumbs" : "oops")(Number(c.max_score) ? Number(c.score) / Number(c.max_score) : 1)]);   // (🧒 v227 the feeling follows the mark)
  } else toast(`✅ Checked again: ${num(c.score)}/${num(c.max_score)}`, 3000);
}
// 🔔 "🦉 Mody · Math: 5/6" + the coach's tip, in the family's What's new (it pops up on the parents' devices)
function notifyCheck(w, c) {
  const text = `🦉 ${kidNameOf(w.kid)} · ${w.subject}: ${num(c.score)}/${num(c.max_score)}${coachTipOf({ ...w, check: c }) ? " — " + coachTipOf({ ...w, check: c }) : ""}`;
  addNews([newsItem("school", text.slice(0, 700), "", w.kid)]);
}
// 📚 The study session's result: all its worksheets together (weighted by their points), 🔁 a swapped subject too.
// Also after a parent fixes an answer (✓ / ✗ / part marks) or the mark by hand, so the session's % follows the new score.
function sessionFromWs(w, wsId, c) {
  if (!w || !w.session || !(c && c.max_score > 0)) return;
  const all = sessionWsIds(w.session).map(id => id === wsId ? { ...w, check: c } : aiDocs.worksheets[id]).filter(x => x && x.check);
  const got = all.reduce((n, x) => n + x.check.score, 0), most = all.reduce((n, x) => n + x.check.max_score, 0), swap = all.map(x => x.swap).find(Boolean);
  const { pct, by, at, ...old } = data.points.sessions[w.session] || {};   // (keeps a 🔁 swap or a note already there)
  saveSession(w.session, most ? got / most * 100 : c.score / c.max_score * 100, { ...old, ws: old.ws || wsId, ...(swap ? { swap } : {}) });
}
// The worksheet's mark in its subject (type "Worksheet"). true = the first time (that's when the +10 ⭐ come)
function saveWsMark(kid, wsId, w, c) {
  if (newWeek()) keepNow();
  const s = schoolFor(kid), key = "w" + wsId, old = s.grades[key];
  s.grades[key] = { subject: w.subject, date: old ? old.date : todayYmd(), type: "worksheet", score: c.score, max: c.max_score, worksheet: wsId };
  keepWsScore(s, wsId, w, c);   // 📝 (the score stays in 📝 All my worksheets, even if the worksheet's document goes)
  const free = giveFreeBonus(w, wsId, c);   // ⭐ free study: +10 / +5 after its first check
  writeData();
  if (free && free.bonus) setTimeout(() => toast(`⭐ +${free.bonus} bonus for ${free.pct}%!`, 3200, colorsOf(userById(kid)).color), 2600);   // (after the check's own message)
  return !old;
}
function saveWsFix(wsId) {
  const w = aiDocs.worksheets[wsId];
  if (!w || !isDadNow()) return;
  const score = Number($("wsfScore").value), max = Number($("wsfMax").value), note = $("wsfNote").value.trim().slice(0, 400);
  if ($("wsfScore").value.trim() === "" || !Number.isFinite(score) || score < 0) return $("wsfErr").textContent = "Please type the score.";
  if (!(max > 0)) return $("wsfErr").textContent = "“Out of” must be more than 0.";
  if (score > max) return $("wsfErr").textContent = "The score can't be more than “Out of”.";
  const c = { ...(w.check || { overall_note: "", questions: [], at: todayYmd() }), score, max_score: max };
  if (note) c.dadNote = note; else delete c.dadNote;
  aiSave("worksheets", wsId, { ...w, check: c, status: "Checked ✓" });
  learnAfterCheck(w, c, wsId);   // 🧠 (a mark fixed by hand: its % in the history)
  const first = saveWsMark(w.kid, wsId, w, c);
  sessionFromWs(w, wsId, c);   // 📚 the session's % too
  if (w.purpose === "placement") afterPlacement(w.kid, wsId, c, first);
  if (w.purpose === "level_check") afterLevelCheck(w.kid, w, c);
  wsFix = false; schoolFresh = true;
  render();
  toast("✓ Saved, and the mark too");
}
async function deleteWorksheet(id) {
  const w = aiDocs.worksheets[id];
  if (!w) return;
  if (!isDadNow()) return toast(`Ask ${dadName()} 🙂`);
  if (!await askSure(`Delete this worksheet?\n\n“${w.title}”\n\nIt goes out of the lists, but it stays saved: you can bring it back from “All the worksheets”.`)) return;
  // 🙈 Never really deleted: kept in the cloud with hidden = true (its answer files keep pointing to it)
  const doc = { ...w, hidden: true };
  aiSave("worksheets", id, doc);
  delete aiDocs.worksheets[id];
  aiDocs.hiddenWs[id] = doc;
  leaveAiDoc();
}
// ♻️ Bring a hidden worksheet back
function unhideWorksheet(id) {
  const w = aiDocs.hiddenWs[id];
  if (!w) return;
  if (!isDadNow()) return toast(`Ask ${dadName()} 🙂`);
  const { hidden, ...back } = w;
  delete aiDocs.hiddenWs[id];
  aiSave("worksheets", id, back);
  schoolFresh = true;
  render();
  toast("♻️ The worksheet is back.", 2500);
}

// ---------- 📖 Explain ----------
function exFromWork(v) {
  const [wid, i] = v.split("|"), w = schoolOf(schoolKid).work[wid];
  if (!w) return;
  const topic = i !== undefined ? w.topics[Number(i)] : (w.title + (w.topics.length ? ` (${w.topics.join(", ")})` : "")).slice(0, 200);
  if (topic) explainTopic(schoolKid, w.subject, topic, "ex|" + v, wid);
}
async function explainTopic(kid, subject, topic, key, work) {
  const r = await callAi("explain", { ...kidInfo(kid), subject, topic, profile: profileText(kid, subject), ...schoolSystemOf(kid) }, key);
  if (!r) return;
  const x = cleanExplain({ ...r, kid, subject, topic, date: todayYmd(), by: me, at: new Date().toISOString(), ...(work ? { work } : {}) });
  if (!x) return toast("🤖 The explanation came back empty. Please try again.", 4000);
  const id = newId();
  aiSave("explanations", id, x);
  openAiDoc("explain", id);
}
function schoolExplainHtml(s, isDad) {
  const x = aiDocs.explanations[schoolDoc];
  return x && x.kid === schoolKid ? aiMount(() => h("div", null,
    h("div", { class: "ai-toolbar" },
      h("button", { class: "primary", data: { exact: "print" } }, "🖨️ Print"),
      h("button", { data: { exact: "ws" } }, "📝 Worksheet on this"),
      h("button", { data: { aireport: "explanation|" + schoolDoc } }, "🚩 Report"),
      isDad ? h("button", { class: "danger-text", data: { exact: "delete" } }, "🗑️ Delete") : null),
    (src => src ? h("div", { class: "char-note" }, h("img", { src, alt: "" }), h("p", null, h("b", null, "Stuck? That's OK!"), " Let's read it together, step by step.")) : null)(charPic(userById(x.kid), "think")),   // 🧒 v227
    exSheetNode(x), gotItNode(x), aiLinksNode(x))) : notHere();
}
// 👍 "I got it" at the end of an explanation: +5 ⭐ for the kid, once a topic a day (on their own device)
function gotItNode(x) {
  if (!canEarnStudy(x.kid)) return null;
  const done = studyEarned(x.kid, "ex", topicRef(x.topic || x.title));
  return h("div", { class: "btnrow ex-gotit" }, done ? h("p", { class: "hint" }, `👍 Got it! +${STUDY_POINTS.ex} ⭐ for this topic today.`)
    : h("button", { class: "primary", data: { exact: "gotit" } }, `I got it 👍 (+${STUDY_POINTS.ex} ⭐)`));
}
// The reading page (on screen, and the same on paper)
function exSheetNode(x) {
  return h("div", { class: "ex-sheet" },
    h("div", { class: "ws-sub" }, `${x.subject} · ${kidNameOf(x.kid)} · ${longDate(x.date)}`),
    h("h1", { class: "ex-title" }, "📖 " + x.title),
    x.sections.map(sec => h("section", { class: "ex-sec" }, sec.heading ? h("h3", null, sec.heading) : null, sec.text ? h("p", null, sec.text) : null)),
    x.key_words.length ? h("section", { class: "ex-sec" }, h("h3", null, "🔑 Key words"),
      h("div", { class: "ex-words" }, x.key_words.map(k => h("div", { class: "ex-word" }, h("b", null, k.word), k.meaning ? h("span", null, k.meaning) : null)))) : null,
    x.try_this.length ? h("section", { class: "ex-sec" }, h("h3", null, "🧪 Try this"), h("ul", { class: "ex-try" }, x.try_this.map(t => h("li", null, t)))) : null);
}
async function exAction(act) {
  const id = schoolDoc, x = aiDocs.explanations[id];
  if (!x) return;
  if (act === "print") return printAi(exSheetNode(x));
  if (act === "gotit") {
    const got = giveStudy(x.kid, "ex", topicRef(x.topic || x.title));
    render();
    return toast(got ? `👍 Great! +${STUDY_POINTS.ex} ⭐` : "👍 Great! (Points for this topic come once a day.)", 2600, colorsOf(userById(x.kid)).color, [x.kid, "proud"]);
  }
  if (act === "ws") return openWsOpts(x.kid, x.subject, [x.topic || x.title], 10, x.work);
  if (act === "delete") {
    if (!isDadNow()) return toast(`Ask ${dadName()} 🙂`);
    if (!await askSure(`Delete this explanation?\n\n“${x.title}”`)) return;
    aiDelete("explanations", id);
    leaveAiDoc();
  }
}

// ---------- 🧭 v239 CURRICULUM GAPS (Broo2a's design, 28 Nov): one page per kid, a card per subject ----------
// Each subject: a bar (its average score, else how much of the official list is practised) + a chip
// 🟢 Strong (80 %+) · 🟡 Growing · 🔴 Needs work (under 60 %, or a 🔴 topic) · ⚪ Not started. The thinking character says the weakest
// and the strongest subject. "Suggested this week": the weakest subject's 🔴 (else not-practised) topics. (v270: no 🎯 weekly goal any more)
const GAP_CHIP = { strong: ["Strong", "cg-ok"], growing: ["Growing", "cg-mid"], needs: ["Needs work", "cg-low"], none: ["Not started", "cg-none"] };
function gapStats(kid, s, f) {
  const rows = topicRows(kid, s, f), avgOf = t => meanPct(t.info.results.slice(-3).map(x => x.pct));
  const done = rows.filter(t => t.info.results.length), avg = done.length ? meanPct(done.map(avgOf)) : null;
  const needs = rows.filter(t => t.st === "needs").sort((a, b) => avgOf(a) - avgOf(b));
  let cover = rows.length ? Math.round(rows.filter(t => t.st !== "new").length / rows.length * 100) : 0, missed = [];
  const m = mapOf(s, f.id);
  if (m && m.list.length) {
    const all = compareRows(kid, s, f).units.flatMap(u => u.parts);
    if (all.length) cover = Math.round(all.filter(p => p.n).length / all.length * 100);
    missed = all.filter(p => (p.taught || p.unitTaught) && !p.n).map(p => p.title);
  }
  const st = avg == null ? "none" : avg < 60 || needs.length ? "needs" : avg >= 80 ? "strong" : "growing";
  const worst = done.length ? Math.min(...done.map(avgOf)) : 101;
  return { f, rows, avg, needs, cover, missed, st, worst, bar: avg != null ? avg : cover };
}
function schoolGapsHtml(s, isDad, u) {
  const kid = schoolKid, name = safe(u.name), list = subjectList(s).map(f => gapStats(kid, s, f));
  if (!list.length) return `<div class="card"><p class="sc-empty">No subjects yet. Add them in 🏫 School settings.</p></div>`;
  const scored = list.filter(x => x.avg != null).sort((a, b) => a.avg - b.avg);
  const weak = [...list].filter(x => x.needs.length).sort((a, b) => a.worst - b.worst)[0] || scored.find(x => x.st !== "strong") || list.find(x => x.missed.length) || null;
  const best = scored.length ? scored[scored.length - 1] : null, wName = weak && (weak.needs.length ? topicShort(weak.needs[0].title) : weak.f.name);
  const say = [weak ? `<b>${safe(wName)} ${/s$/i.test(wName) && !/ss$/i.test(wName) ? "need" : "needs"} a little help</b>` : `<b>No gaps found so far</b>`,
    best && best !== weak ? `${safe(best.f.name)} is going great 🌟` : scored.length ? "" : `A few worksheets first, then I can tell you more.`].filter(Boolean).join("<br>");
  // (🎨 v281 Broo2a's design, picture 4: the kid's round face + a white bubble; each subject a soft colour card with its picture and a 3D chip)
  const pic = charPic(u, "happy") || charPic(u);
  const hero = `<div class="awl9-say cg9-say"><span class="wr9-face">${pic ? `<img src="${pic}" alt="">` : letterFace(u)}</span><p class="cg9-bub">${say}</p></div>`;
  const card = x => { const [label, cls] = GAP_CHIP[x.st], n = x.needs.length + x.missed.length, ic = subjectIcon3d(x.f.name), col = SUBJ_TILE_COL[ic] || ["#fbefdc", "#e9cfa6"];
    return `<button type="button" class="cg-row cg9-row" style="--aw-bg:${col[0]};--aw-edge:${col[1]}" data-cgsub="${safe(x.f.id)}"><span class="cg-top"><span class="awl9-ic">${ico3d(ic)}</span><b>${safe(x.f.name)}</b><span class="cg-chip ${cls}">${label}</span></span>
      <span class="cg-bar ${cls}"><i style="width:${Math.max(4, x.bar)}%"></i></span>
      <small>${x.avg != null ? `Average ${x.avg}%` : `${x.rows.length} ${x.rows.length === 1 ? "topic" : "topics"}`}${n ? ` · ${n} to practise` : ""}</small></button>`; };
  const low = x => x.rows.filter(t => t.info.results.length && t.st !== "mastered").sort((a, b) => meanPct(a.info.results.slice(-3).map(r => r.pct)) - meanPct(b.info.results.slice(-3).map(r => r.pct))).map(t => t.title);
  const pickT = weak ? (weak.needs.length ? weak.needs.map(t => t.title) : weak.missed.length ? weak.missed : low(weak)).slice(0, 3) : [];
  const sugg = weak && pickT.length ? `<div class="cg-sug"><span class="cg-sh">Suggested this week</span>
      <p><b>${safe(weak.f.name)}: ${safe(pickT.map(topicShort).join(", "))}</b></p><small>3 short worksheets this week</small></div>` : "";
  return `<div class="cg-page cg9">${hero}<h3 class="cg-h">Topics</h3><div class="cg-list">${list.map(card).join("")}</div>${sugg}
    <p class="hint cg-tip">Tap a subject to see each topic next to the official curriculum.</p></div>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-cgsub]");
  if (!b) return;
  const kid = schoolKid, s = schoolOf(kid);
  if (!s.subjects[b.dataset.cgsub]) return;   // → that subject's 📊 Compare (the old table)
  goSchool("subject", b.dataset.cgsub);
  stSub = b.dataset.cgsub; stSec = "topics"; stPick = []; stFilter = "all"; stOpen = null; stWs = false; stFiles = false; stMapPick = []; stCmp = true;
  render();
});
