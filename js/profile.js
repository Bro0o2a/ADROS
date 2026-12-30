// =====================================================================
//  👤 MY PROFILE: the Spark, name / colour / emoji, 🎂 birthday, 🎒 school, ❤️ things I love, this week, 🚪 sign out
//   A kid opens only their own; a parent everyone's (the chips at the top). Each person changes their own emoji, colour,
//   Spark name and ❤️ boxes; the birthday: themselves or a parent. (Saved on the person: u.emoji, u.color, u.sparkName,
//   u.birthday, u.loves.)
// =====================================================================
let meWho = null, meEdit = false;
// 👨‍👩‍👧 v301 (Broo2a): on a kid's phone, under Mum's name "Your mother", under Dad's "Your father" (from the picked mum / dad character,
// else the name, e.g. "Mum", "Mama", "Dad", "Baba"; a parent we can't tell: "Your parent")
function parentKind(u) {
  const a = String(u.avatar || ""), n = String(u.name || "").toLowerCase();
  if (/^mum/.test(a) || /\b(mum|mom|mommy|mummy|mama|mother|umm|ummi)\b/.test(n)) return "mother";
  if (/^dad/.test(a) || /\b(dad|daddy|papa|baba|father|abu|abi)\b/.test(n)) return "father";
  return "parent";
}
const famWordHtml = x => isParentId(x.id) && !isParentId(me) && x.id !== me ? `<em class="me-fam">Your ${parentKind(x)}</em>` : "";
function openProfile(id) {
  id = id || me;
  if (!exists(id)) return;
  // (👥 v213 Broo2a: everyone may LOOK at everyone's profile; only the owner or a parent can change it, see canEditProfile)
  meWho = id; meEdit = false;
  homeMore = false;
  go("me");
}
// 🎂 "23 days to go!" and the age (from "2016-03-14")
function birthdayInfo(b) {
  if (!b) return null;
  const now = new Date(), [y, m, d] = b.split("-").map(Number), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), m - 1, d);
  if (next < today) next = new Date(now.getFullYear() + 1, m - 1, d);
  const days = Math.round((next - today) / 86400000), age = next.getFullYear() - y - (days === 0 ? 0 : 1);
  return { days, age: age >= 0 && age < 120 ? age : null, label: `${d} ${MONTHS[m - 1]}` };
}
// This week: ✅ tasks done %, ⭐ habit ticks, 📔 the mood of each day (🧩 riddles: not here, just for fun)
function weekStats(id) {
  const from = data.points.week, to = weekEnd(), planned = plannedCount(id), done = (activityPointsByUser()[id] || 0) / POINTS_EACH;
  const ticks = Object.entries(data.habitMarks).filter(([k, v]) => { const [date, , who] = k.split("|"); return who === id && date >= from && date < to && v; }).length;
  const moods = Array.from({ length: weekIndex() + 1 }, (_, d) => { const e = diaryOf(id, ymd(dayDate(d))); return { day: SHORT[weekdayOf(ymd(dayDate(d)))], face: e ? moodFace(e.mood) : "" }; });
  return { pct: planned ? Math.min(100, Math.round(done / planned * 100)) : null, done, planned, ticks, moods };
}
// 🎨 v233 the Me card: things done today (activity ticks + habits done) · days in a row with a ⭐ (today counts once it has one)
const meDoneToday = id => { const t = todayYmd(); return tickLog().filter(x => x.user === id && x.date === t).length
  + habitsFor(id).filter(h => habitDone(h, data.habitMarks[habitKey(t, h.id, id)])).length; };
function dayStreak(id) {
  let n = 0, d = todayYmd();
  if (!dayStarPts(id, d)) d = addDaysYmd(d, -1);
  while (n < 60 && dayStarPts(id, d) > 0) { n++; d = addDaysYmd(d, -1); }
  return n;
}
// 🎨 v279 (Broo2a's design, 8 Dec): the Me page = a big character card · 🎂 a birthday countdown card · ❤️ "Things I love" chips ·
//   the My settings button. ⚙️ My settings is its OWN page (no more long box that jumped to the top): 5 tiles, each opens a small
//   page with its own Save (meEdit = "menu" | "name" | "birthday" | "loves" | "spark" | "school"; true = "menu", older callers).
let meBackTo = false, meLovesDraft = null, meSparkDraft = null, meSchoolKid = null, meSubAdds = [];
const LOVE_IDEAS = ["Pizza", "Reading", "Football", "Drawing", "Music", "Swimming"];
const mpPic = name => `<img class="mp9-pic" src="icons/3d/p-${name}.png" alt="" aria-hidden="true">`;
const mpChip = (t, i, extra = "") => `<span class="mp9-chip mp9-t${i % 6}">${safe(t)}${extra}</span>`;
function drawMe() {
  if (!exists(meWho)) meWho = me;
  const u = userById(meWho), c = colorsOf(u), mine = u.id === me, kid = !isParentId(u.id);
  const canEdit = canEditProfile(u.id);
  if (meEdit === true) meEdit = "menu";
  if (meEdit && !canEdit) meEdit = false;
  if (meEdit) return drawMeSettings(u);
  const p = lifetimePoints(u.id), L = levelOf(p), pct = levelPct(p), k = weekKinds(u.id), st = weekStats(u.id), bd = birthdayInfo(u.birthday);
  // 👥 v213 (Broo2a) FAMILY PROFILES: a card per person on top (picture, name, age, Spark level), for everyone
  const chips = `<div class="me-people" role="list">${familyOrder(data.users).map(x => { const xc = colorsOf(x), xb = birthdayInfo(x.birthday), xL = hasSpark(x.id) ? levelOf(lifetimePoints(x.id)) : null;
    return `<button class="me-person ${x.id === u.id ? "on" : ""}" role="listitem" data-mewho="${safe(x.id)}" aria-pressed="${x.id === u.id}" style="--soft:${xc.soft};--ink:${xc.ink}">
      <span class="me-pface">${faceHtml(x)}</span><b>${x.id === me ? "Me" : safe(x.name)}</b><small>${[xb && xb.age != null ? `${xb.age} yrs` : "", xL ? `Lv ${xL}` : ""].filter(Boolean).join(" · ") || (isParentId(x.id) && !famWordHtml(x) ? "Parent" : "")}</small>${famWordHtml(x)}</button>`; }).join("")}</div>`;
  // 👤 Who this device is signed in as (a parent on the family's main login can say "Not you?": the picker again; kids never)
  const notYou = !isKidDevice() && isParentId(me) && isMainLogin(cloudMeta().member) && parentsList().length > 1;
  const signedIn = exists(me) ? `<p class="me-signed">Signed in as: <b>${whoHtml(me)}</b>${notYou ? `<button class="linkbtn" data-menotyou>Not you?</button>` : ""}</p>` : "";
  // 🎂 the countdown: the big number, balloons, the character jumping, and a bar from the last birthday to the next
  const jump = charPic(u, "jump"), loves = loveItems(u), lname = mine ? "Things I love" : `Things ${safe(u.name)} loves`;
  const bday = `<div class="card mp9-card mp9-bday">${["a", "b", "c", "d", "e"].map(x => `<i class="mp9-conf mp9-c${x}" aria-hidden="true"></i>`).join("")}
    <div class="mp9-ch"><h2>Birthday</h2>${canEdit ? `<button class="mp9-edit" data-meedit="birthday">${bd ? "Edit" : "Add"}</button>` : ""}</div>
    ${bd ? `<div class="mp9-brow"><div class="mp9-count">${bd.days === 0 ? `<b>🎉</b><small>Happy birthday!</small>` : `<b>${bd.days}</b><small>${bd.days === 1 ? "day" : "days"} to go!</small>`}</div>
        <img class="mp9-bal" src="icons/3d/p-balloons.png" alt="" aria-hidden="true">
        <div class="mp9-jump">${jump ? `<img src="${jump}" alt="">` : `<span>${faceHtml(u)}</span>`}</div></div>
      <div class="mp9-bar" role="img" aria-label="${bd.days} days to go"><i style="width:${Math.max(3, Math.round((365 - bd.days) / 365 * 100))}%"></i></div>
      <div class="mp9-barl"><small>Last birthday</small><small>Next: ${bd.label}</small></div>
      <p class="mp9-age">${bd.label}${bd.age != null ? ` · ${bd.age} years old` : ""}</p>`
    : `<p class="mp9-sub">${canEdit ? "Add the birthday to see the countdown." : "Not added yet."}</p>`}</div>`;
  // ❤️ the chips (what they added) + ideas to tap (added straight away)
  const ideas = canEdit && loves.length < 4 ? LOVE_IDEAS.map((t, i) => [t, i]).filter(([t]) => !loves.some(x => x.toLowerCase() === t.toLowerCase())) : [];
  const lovesCard = `<div class="card mp9-card mp9-loves"><div class="mp9-ch"><h2>${lname}</h2>${canEdit ? `<button class="mp9-add" data-meedit="loves">+ Add</button>` : ""}</div>
    ${!loves.length ? `<p class="mp9-sub">${canEdit ? "Tap what fits, or add your own." : "Nothing yet."}</p>` : ""}
    <div class="mp9-chips">${loves.map((t, i) => mpChip(t, i)).join("")}${ideas.map(([t, i]) => `<button class="mp9-chip mp9-idea mp9-t${i}" data-melove="${safe(t)}">+ ${safe(t)}</button>`).join("")}</div></div>`;
  $("meBody").innerHTML = `${signedIn}${chips}
    <div class="mp9-head">${mpPic("star")}<div class="mp9-ht"><h1>${mine ? "Me" : safe(u.name)}</h1><small>${mine ? "Your profile" : famWordHtml(u) ? `Your ${parentKind(u)}` : `${safe(u.name)}'s profile`}</small></div></div>
    <div class="card me3 mp9-card mp9-top" style="--c:${c.color};--soft:${c.soft};--ink:${c.ink}">
      <div class="mp9-big">${charPic(u, "happy") ? `<img src="${charPic(u, "happy")}" alt="">` : `<span>${faceHtml(u)}</span>`}</div>
      <div class="mp9-name"><h2>${safe(u.name)}</h2>${stars().includes(u.id) ? `<span class="me3-star">STAR</span>` : ""}</div>
      ${kid ? `<div class="me3-stats mp9-stats"><span><b>${pointsByUser()[u.id] || 0}</b><small>stars</small></span><span><b>${meDoneToday(u.id)}</b><small>done today</small></span><span><b>${dayStreak(u.id)}</b><small>day streak</small></span></div>` : ""}
      ${hasSpark(u.id) ? `<button class="me-spark" ${canEdit ? "data-mespark" : "disabled"} aria-label="${sparkName(u, true)}: level ${L}, ${pct}% to level ${L + 1}">
        <span class="bu-ring bu-big" aria-hidden="true">${buddyRingSvg(pct)}<span class="bu-in"><span class="e">${buddyFace(u.id, L)}</span><b>Lv ${L}</b></span></span>
        <span class="bu-text"><b>${pct}% to Lv ${L + 1}</b><small>${u.buddy ? `✨ ${safe(sparkName(u, true))}` : "✨ Pick your Spark"}${kid ? ` · ⭐ ${plWord(p, "point")} in all` : ""}</small></span></button>` : ""}
      ${kid ? `<p class="me-kinds">This week: ${kindsText(k)}</p>` : ""}
      ${canEdit ? `<details class="mp9-pick me3-pick" id="mpPick"><summary>${mine ? "Choose my character" : `Choose ${safe(u.name)}'s character`}<span aria-hidden="true">›</span></summary>${avatarPickHtml(u)}</details>` : ""}
    </div>
    ${canEdit ? "" : `<p class="me-lock">🔒 ${isParentId(u.id) ? `Only ${safe(u.name)} can change this profile.` : `Only ${safe(u.name)} or a parent can change this profile.`}</p>`}
    ${lovesCard}
    ${canEdit ? `<h2 class="mp9-sech">${mine ? "My settings" : `Settings for ${safe(u.name)}`}</h2>${mpTilesHtml(u)}` : ""}
    ${kid ? schoolBasicsHtml(u.id, isParentDevice()) : ""}
    ${kid ? `<div class="card me-card"><h2>📅 This week</h2>${scoreBlockHtml(scoreOf(u.id))}<ul class="me-list">
      ${st.pct != null ? `<li><span>✅ Tasks done</span><b>${st.pct}% <small>(${st.done} of ${st.planned})</small></b></li>` : ""}
      <li><span>⭐ Habit ticks</span><b>${st.ticks}</b></li>
      ${(f => f.count ? `<li><span>⭐ Free study</span><b>${f.count} ${f.count === 1 ? "worksheet" : "worksheets"}, ${f.points} points</b></li>` : "")(freeStudy(u.id))}</ul>
      ${feat("diary") && canSeeMood(u.id) ? `<div class="me-moods">${st.moods.map(x => `<span><b>${x.face || "·"}</b><small>${x.day}</small></span>`).join("")}</div>` : ""}</div>${dayGraphHtml(u, colorsOf(u).color)}` : ""}
    ${bday}`;   // (🎂 v281 Broo2a: the birthday card with the character and balloons at the bottom of the page)   // (🚪 Sign out: top right of every screen)
}
// ⚙️ My settings (its own page) and its 5 small pages
const mpKids = () => data.users.filter(x => !isParentId(x.id));
const mpSchoolOk = u => isParentDevice() && (isParentId(u.id) ? mpKids().length > 0 : true);
function drawMeSettings(u) {
  const mine = u.id === me, bd = birthdayInfo(u.birthday), loves = loveItems(u);
  const face = charPic(u, "thumbs") ? `<img src="${charPic(u, "thumbs")}" alt="">` : `<span>${faceHtml(u)}</span>`;
  const head = (pic, title, sub, back = "") => `<div class="mp9-head">${mpPic(pic)}<div class="mp9-ht"><h1>${title}</h1><small>${sub}</small></div>
      <button class="mp9-back" data-meback${back}>← Back</button></div>`;
  const bub = text => `<div class="mp9-bub"><span class="mp9-bface">${face}</span><p>${text}</p></div>`;
  const btns = `<div class="err" id="meErr"></div><div class="mp9-btns"><button class="mp9-cancel" data-meback>Cancel</button><button class="mp9-save" data-mesave>Save</button></div>`;
  const page = meEdit;
  let html = "";
  if (page === "menu") {
    html = `${head("star", mine ? "My settings" : `Settings for ${safe(u.name)}`, "Pick one thing to change")}${bub("What do you want to change?")}${mpTilesHtml(u)}`;
  } else if (page === "name") {   // (🧒 v320 Broo2a: no emoji or photo here: everyone is their character, picked in "Choose my character")
    const my = mine ? "My" : `${safe(u.name)}'s`;
    html = `${head("palette", "Name and colour", "How you look in the app")}${bub(mine ? "Pick your name and colour!" : `Pick ${safe(u.name)}'s name and colour!`)}
      <div class="card mp9-panel mp9-butter">
        <label class="mp9-l" for="meName">Name</label><input type="text" id="meName" maxlength="30" value="${safe(u.name)}">
        <label class="mp9-l">${my} colour</label><div class="swatches me-colors">${Object.entries(PALETTE).map(([key, x]) => `<label title="${colourName(key)}"><input type="radio" aria-label="${colourName(key)}" name="meColor" value="${key}" ${u.color === key ? "checked" : ""}><span style="background:${x.color}"></span></label>`).join("")}</div>
      </div>${btns}`;
  } else if (page === "birthday") {
    html = `${head("balloons", "Birthday", "So we can count down to it")}${bub(mine ? "When is your birthday?" : `When is ${safe(u.name)}'s birthday?`)}
      <div class="card mp9-panel mp9-blue"><label class="mp9-l" for="meBirthday">Birthday</label><input type="date" id="meBirthday" value="${safe(u.birthday || "")}"></div>${btns}`;
  } else if (page === "loves") {
    if (!meLovesDraft) meLovesDraft = loveItems(u);
    const ideas = LOVE_IDEAS.map((t, i) => [t, i]).filter(([t]) => !meLovesDraft.some(x => x.toLowerCase() === t.toLowerCase()));
    html = `${head("heart", lovesTitle(u), "Tap to remove, add your own")}${bub(mine ? "Tell me what you love!" : `What does ${safe(u.name)} love?`)}
      <div class="card mp9-panel mp9-pink"><p class="mp9-l">My list</p>
        <div class="mp9-chips">${meLovesDraft.length ? meLovesDraft.map((t, i) => `<button class="mp9-chip mp9-t${i % 6}" data-melovex="${i}" aria-label="Remove ${safe(t)}">${safe(t)} <b aria-hidden="true">✕</b></button>`).join("") : `<span class="mp9-sub">Nothing yet.</span>`}</div>
        ${ideas.length ? `<p class="mp9-l">Ideas</p><div class="mp9-chips">${ideas.map(([t, i]) => `<button class="mp9-chip mp9-idea mp9-t${i}" data-meloveidea="${safe(t)}">+ ${safe(t)}</button>`).join("")}</div>` : ""}
        <label class="mp9-l" for="meLoveNew">Add something new</label>
        <div class="mp9-addrow"><input type="text" id="meLoveNew" maxlength="30" placeholder="Type here" enterkeyhint="done"><button class="mp9-add" data-meloveadd>+ Add</button></div>
      </div>${btns}`;
  } else if (page === "spark") {
    if (meSparkDraft == null) meSparkDraft = u.buddy || "";
    html = `${head("star", mine ? "My Spark" : `${safe(u.name)}'s Spark`, "Pick the Spark that is yours")}${bub(mine ? "Which Spark is you?" : `Which Spark is ${safe(u.name)}?`)}
      <div class="card mp9-panel mp9-lilac"><div class="mp9-sparks">${Object.entries(BUDDIES).map(([key, b]) => `<button class="mp9-sp ${key === meSparkDraft ? "on" : ""}" data-mesparkpick="${key}" aria-pressed="${key === meSparkDraft}">
          <span class="e">${b.stages[0]}</span><b>${safe(b.first)}</b><small>grows into ${b.stages[b.stages.length - 1]}</small></button>`).join("")}</div>
        <p class="hint">Change it any time: the level and points stay.</p>
        <label class="mp9-l" for="meSpark">Spark's name</label><input type="text" id="meSpark" maxlength="12" value="${safe(u.sparkName || "")}" placeholder="Zozo">
      </div>${btns}`;
  } else if (page === "school") {
    const kids = mpKids();
    if (!meSchoolKid || !kids.some(x => x.id === meSchoolKid)) { meSchoolKid = !isParentId(u.id) ? u.id : (kids[0] || {}).id; meSubAdds = []; }
    const k = userById(meSchoolKid), s = schoolFor(k.id);
    // (v279 Broo2a's design: plain labels, "Choose" in the empty lists, subject tiles with their clay picture)
    const fields = schoolFieldsHtml("ms", k).replace(/>🏫 School</, ">School<").replace(/>📚 Curriculum</, ">Curriculum<").replace(/>🎓 ([^<]+)</, ">$1<")
      .replace(/<option value="">—<\/option>/g, `<option value="">Choose</option>`);
    const tileOf = (id, name, on) => `<label class="mp9-subj"><img src="icons/3d/${subjectIcon3d(name)}.png" alt="" aria-hidden="true"><span>${safe(name)}</span><input type="checkbox" id="${id}" ${on ? "checked" : ""} aria-label="Show ${safe(name)}"></label>`;
    html = `${head("school", "School and subjects", isParentId(u.id) ? "Set up for one of your kids" : `For ${safe(k.name)}`)}${bub("Pick the school and the subjects!")}
      <div class="card mp9-panel mp9-green">
        ${isParentId(u.id) && kids.length > 1 ? `<p class="mp9-l">For which kid?</p><div class="mp9-kids">${kids.map(x => `<button class="mp9-kid ${x.id === k.id ? "on" : ""}" data-meskid="${safe(x.id)}" aria-pressed="${x.id === k.id}">${safe(x.name)}</button>`).join("")}</div>` : ""}
        ${fields}
        <p class="mp9-l">Subjects</p>
        <div class="mp9-subs">${subjectList(s, true).map(f => tileOf(`msshow-${safe(f.id)}`, f.name, !f.hidden)).join("")}${meSubAdds.map((n, i) => tileOf(`msnew-${i}`, n, true)).join("")}</div>
        <p class="mp9-note">Untick to hide a subject (its work is kept).</p>
        <label class="mp9-l" for="msSubNew">Add a subject</label>
        <div class="mp9-addrow"><input type="text" id="msSubNew" maxlength="30" placeholder="French, Computing…" enterkeyhint="done"><button class="mp9-add" data-mesubadd>+ Add</button></div>
      </div>${btns}`;
  }
  $("meBody").innerHTML = html;
}
// ⚙️ v280 (Broo2a): the settings tiles sit right on the Me page (no "My settings" button): each opens its small page
function mpTilesHtml(u) {
  const mine = u.id === me, bd = birthdayInfo(u.birthday), loves = loveItems(u), spark = hasSpark(u.id), school = mpSchoolOk(u);
  const tile = (go, pic, title, sub, tone, badge = "", wide = false) => `<button class="mp9-tile mp9-${tone}${wide ? " mp9-wide" : ""}" data-mepage="${go}">
      ${badge ? `<span class="mp9-badge">${badge}</span>` : ""}${mpPic(pic)}<span class="mp9-tt"><b>${title}</b><small>${sub}</small></span></button>`;
  return `<div class="mp9-tiles">
      ${tile("name", "palette", "Name and colour", `${safe(u.name)} · ${safe(colourName(u.color || ""))}`, "butter")}
      ${tile("birthday", "balloons", "Birthday", bd ? `${bd.label} · ${bd.days === 0 ? "today!" : `${bd.days} ${bd.days === 1 ? "day" : "days"}`}` : "Add it", "blue")}
      ${tile("loves", "heart", lovesTitle(u), safe(loves.slice(0, 3).join(", ")) || "Add some", "pink", "", !spark)}
      ${spark ? tile("spark", "star", mine ? "My Spark" : `${safe(u.name)}'s Spark`, u.buddy ? safe(sparkName(u, true)) : "Pick your Spark", "lilac", "kids") : ""}
      ${school ? tile("school", "school", "School and subjects", isParentId(u.id) ? "Choose the school and subjects for a kid" : `${safe(u.name)}'s school and subjects`, "green", "parents", true) : ""}
    </div>`;
}
const lovesTitle = u => u.id === me ? "Things I love" : `Things ${safe(u.name)} loves`;
// 📜 While a pop-up is open (a box, 👋 the tour, 🌱 a level up), the page behind doesn't scroll (see the CSS "EVERY pop-up")
const popupOpen = () => !!document.querySelector(".k-modal:not([hidden]), .tour, .lvl-up");
new MutationObserver(() => document.documentElement.classList.toggle("popup-open", popupOpen()))
  .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });

// =====================================================================
//  🧒 FIRST-TIME KID SETUP (a parent's home, one kid at a time): name, birthday, 🏫 school (the searchable Dubai list),
//   📚 curriculum, 🎓 year / grade, 📘 subjects (suggested by the curriculum, tick to keep). All saved in that kid's 👤 profile.
//   For a kid with no school data yet; "Skip for now" is fine. Asked once only (u.setupAsked, on every device).
// =====================================================================
const SUBJECTS_BY_CURRICULUM = {
  British: ["Math", "English", "Science", "Arabic", "Islamic", "French", "Computing", "Geography", "History", "PE", "Art", "Music"],
  Cambridge: ["Math", "English", "Science", "Arabic", "Islamic", "Computing", "Global Perspectives", "French", "PE", "Art", "Music"],
  "British IGCSE": ["Math", "English", "Science", "Arabic", "Islamic", "French", "Computing", "Geography", "History", "Business"],
  American: ["Math", "English", "Science", "Social Studies", "Arabic", "Islamic", "French", "Computing", "PE", "Art"],
  IB: ["Math", "English", "Science", "Individuals & Societies", "Arabic", "Islamic", "French", "Design", "PE", "Art"],
  CBSE: ["Math", "English", "Science", "Social Science", "Hindi", "Arabic", "Islamic", "Computing", "PE"],
  ICSE: ["Math", "English", "Science", "History & Civics", "Geography", "Hindi", "Arabic", "Computing"],
  "UAE MOE": ["Math", "Arabic", "English", "Science", "Islamic", "Social Studies", "Moral Education", "Computing", "PE"],
  French: ["Math", "French", "English", "Science", "Arabic", "Islamic", "History & Geography"],
  German: ["Math", "German", "English", "Science", "Arabic", "Islamic"],
  // 📚 v231: the curricula that had no list yet
  Iranian: ["Math", "Persian", "English", "Science", "Arabic", "Islamic", "Social Studies"],
  Australian: ["Math", "English", "Science", "Humanities (HASS)", "Arabic", "Islamic", "Technologies", "PE", "Art"],
  Chinese: ["Math", "Chinese", "English", "Science", "Arabic", "Islamic", "Social Studies"],
  Japanese: ["Math", "Japanese", "English", "Science", "Social Studies", "Arabic", "Islamic"],
  Russian: ["Math", "Russian", "English", "Science", "History", "Arabic", "Islamic"],
  SABIS: ["Math", "English", "Science", "Arabic", "Islamic", "Social Studies", "French", "Computing"],
  Pakistani: ["Math", "English", "Urdu", "Science", "Islamic", "Pakistan Studies", "Arabic", "Computing"],
  Philippine: ["Math", "English", "Filipino", "Science", "Social Studies", "Arabic", "Islamic", "Computing"]
};
// 📚 v231: a kid's curriculum is picked or changed (Family, 🏫 School settings, 👤 profile …) → its subjects are offered.
// 📚 v332 (Broo2a, 24 Dec): nothing is added by itself any more. A pop-up asks "What does <kid> study?" with the
// curriculum's subjects as tick boxes (the main 4 ticked, the rest off); only the ticked ones get a folder in 🎒 School,
// then "Plan the study week" opens for that kid. PE / Art / Music aren't offered (not studied at home).
const CURR_NOT_ADDED = ["PE", "Art", "Music"];
function addCurrSubjects(kid, before) {
  const u = userById(kid), list = u && u.curriculum && u.curriculum !== before ? SUBJECTS_BY_CURRICULUM[curriculumShort(u.curriculum)] : null;
  if (!list || !isParentDevice()) return 0;
  setTimeout(() => currPickPop(kid), 350);
  return 0;
}
let cpPick = null;   // (📚 the "What does <kid> study?" pop-up: { kid, names: [{ n, on, f }] })
function currPickPop(kid, opts = {}) {   // (📚 v338 opts.quick: the one-time "Quick check" for families from before)
  const u = userById(kid); if (!u) return;
  const quick = !!opts.quick;
  const s = schoolFor(kid), list = (SUBJECTS_BY_CURRICULUM[curriculumShort(u.curriculum)] || [...CORE_SUBJECTS, "Islamic"]).filter(n => !CURR_NOT_ADDED.includes(n));
  const have = subjectList(s, true);
  const names = [...have.map(f => ({ n: f.name, on: !f.hidden, f: f.id })),
    ...list.filter(n => !have.some(f => sameSubject(f.name, n))).map(n => ({ n, on: CORE_SUBJECTS.includes(n) && !have.some(f => !f.hidden), f: "" }))];
  // (a kid with no subjects yet: the main 4 ticked · a kid who has some: what they have stays as it is, the new ones start off)
  if (!have.some(f => !f.hidden)) names.forEach(x => { if (CORE_SUBJECTS.some(c => sameSubject(c, x.n))) x.on = true; });
  if (quick) {   // (used in the last 4 weeks: ticked · not used: unticked with a tag · nothing used at all yet: all as they are)
    const cut = addDaysYmd(todayYmd(), -28), used = x => x.f && (skLastDay(kid, { id: x.f, name: x.n }) || "") >= cut;
    if (names.some(used)) names.forEach(x => { if (x.f && x.on && !used(x)) { x.on = false; x.unused = true; } });
  }
  cpPick = { kid, names, quick };
  qePopClose();
  const el = document.createElement("div");
  el.className = "qe-pop cp-pop"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
  el.innerHTML = `<div class="qe-popcard cp-card"><b class="qe-poptitle cp-title">📚 ${quick ? "Quick check: what" : "What"} does ${safe(u.name)} study?</b>
    <p class="cp-sub">${quick ? `ADROS asks this only once. Untick any subject ${safe(u.name)} doesn't take. Only ticked subjects get planned and reminded.`
      : `${safe(curriculumShort(u.curriculum))}${u.year ? ` · ${safe(u.year)}` : ""}. Tick the subjects ${safe(u.name)} takes. Only these go in ${safe(u.name)}'s week.`}</p>
    <div class="cp-grid">${names.map((x, i) => `<label class="cp-t"><input type="checkbox" data-cppick="${i}" ${x.on ? "checked" : ""}>
      <span>${ico3d(subjectIcon3d(x.n), "cp-img")}<b>${safe(x.n)}${x.unused ? `<em class="cp-tag">not used in 4 weeks</em>` : ""}</b><i aria-hidden="true"></i></span></label>`).join("")}</div>
    <p class="cp-note">${quick ? "Turned-off subjects keep their old work. Change any time in 🏫 School settings." : "The rest stay off until you tick them. Change them any time in 🏫 School settings."}</p>
    <div class="qe-popbtns">${quick ? `<button type="button" class="pill primary" data-cpgo="save">✓ Save</button><button type="button" class="pill" data-cpgo="later">Ask me later</button>`
      : `<button type="button" class="pill primary" data-cpgo="plan">Next: study time →</button><button type="button" class="pill" data-cpgo="save">Save, plan later</button>`}</div></div>`;
  el.addEventListener("change", e => { const t = e.target.closest("[data-cppick]"); if (t && cpPick) cpPick.names[+t.dataset.cppick].on = t.checked; });
  el.addEventListener("click", e => {
    const b = e.target.closest("[data-cpgo]");
    if (!b) { if (e.target === el) { if (quick) skAskLater = true; cpPick = null; qePopClose(); } return; }
    if (b.dataset.cpgo === "later") { skAskLater = true; cpPick = null; return qePopClose(); }   // (📚 v338 asked again next time ADROS opens)
    const plan = b.dataset.cpgo === "plan";
    if (!cpPick.names.some(x => x.on)) return toast("Tick at least one subject.", 2500);
    qePopClose(); saveCurrPick();
    if (plan && typeof openStudyWeek === "function") openStudyWeek(kid);
  });
  document.body.appendChild(el);
  const first = el.querySelector("input"); if (first) first.focus();
}
function saveCurrPick() {
  const p = cpPick; cpPick = null; if (!p) return;
  const u = userById(p.kid), s = schoolFor(p.kid);
  const W = skW(); W.asked = { ...(W.asked || {}), [p.kid]: todayYmd() };   // (📚 v338 the Quick check is asked once: this counts)
  p.names.forEach(x => {
    const f = x.f && s.subjects[x.f];
    if (f) { if (x.on) delete f.hidden; else f.hidden = true; }   // (off = hidden: its work and marks are kept)
    else if (x.on) ensureFolder(s, x.n);
  });
  if (hasPlan() && planIsOld()) makeAndKeepPlan();   // (a subject turned off: its study sessions leave the calendar)
  keepNow();
  const n = p.names.filter(x => x.on).length;
  toast(`📚 ${n} ${n === 1 ? "subject" : "subjects"} for ${u ? u.name : ""}.`, 2500);
}
const CORE_SUBJECTS = ["Math", "English", "Science", "Arabic"];
const setupPending = u => !isParentId(u.id) && u.setupAsked !== true && !u.school && !u.curriculum && !u.year && !schoolOf(u.id).info.name;
function setupKid() { return isParentDevice() && !isKidDevice() ? kidsList().find(setupPending) || null : null; }
let ksCurr = null;   // (the curriculum the subject list was made for)
function ksSubjectsHtml(kid, curriculum) {
  const s = schoolOf(kid), have = subjectList(s, true).filter(f => !f.hidden).map(f => f.name);
  const sugg = SUBJECTS_BY_CURRICULUM[curriculumShort(curriculum)] || [...CORE_SUBJECTS, "Islamic"];
  const all = [...have, ...sugg.filter(n => !have.some(h => sameSubject(h, n)))];
  return all.map((n, i) => { const known = findSubject(n), on = have.some(h => sameSubject(h, n)) || (!have.length && CORE_SUBJECTS.includes(n));
    return `<label class="ks-sub"><input type="checkbox" name="ksSub" value="${safe(n)}" ${on ? "checked" : ""}><span>${known ? known.emoji : "📘"} ${safe(n)}</span></label>`; }).join("");
}
function kidSetupHtml() {
  const u = setupKid();
  if (!u) return "";
  ksCurr = u.curriculum || "";
  const left = kidsList().filter(setupPending).length;
  return `<div class="card sc-form ks-card" id="ksCard" data-kid="${safe(u.id)}"><h2>👋 Let's set up ${faceHtml(u)} ${safe(u.name)}</h2>
    <p class="hint">One minute${left > 1 ? ` · ${left} kids to go, one at a time` : ""}. It's all saved in ${safe(u.name)}'s 👤 profile (changeable any time).</p>
    <div class="row"><div><label class="small" for="ksName">📝 Name</label><input type="text" id="ksName" maxlength="30" value="${safe(u.name)}"></div>
      <div><label class="small" for="ksBirthday">🎂 Birthday</label><input type="date" id="ksBirthday" value="${safe(u.birthday || "")}"></div></div>
    ${schoolFieldsHtml("ks", u)}
    <label class="small">📘 Subjects <small>(tick to keep)</small></label><div class="ks-subs" id="ksSubs">${ksSubjectsHtml(u.id, ksCurr)}</div>
    <div class="err" id="ksErr"></div>
    <div class="btnrow"><button class="primary" data-kssave>💾 Save</button><button data-ksskip>Skip for now</button></div></div>`;
}
// A new curriculum (picked, or from the school) → its suggested subjects (what's ticked stays ticked)
function ksRefresh() {
  const card = $("ksCard");
  if (!card) return;
  const c = schoolFieldsValue("ks").curriculum;
  if (c === ksCurr) return;
  const ticked = [...card.querySelectorAll('input[name="ksSub"]:checked')].map(x => x.value);
  ksCurr = c;
  $("ksSubs").innerHTML = ksSubjectsHtml(card.dataset.kid, c);
  $("ksSubs").querySelectorAll('input[name="ksSub"]').forEach(x => { if (ticked.includes(x.value)) x.checked = true; });
}
["change", "input", "click"].forEach(ev => document.addEventListener(ev, e => { if (e.target.closest && e.target.closest("#ksCard")) setTimeout(ksRefresh, 0); }));
function kidSetupSave(skip) {
  const card = $("ksCard"), u = card && data.users.find(x => x.id === card.dataset.kid);
  if (!u || !isParentDevice()) return;
  if (!skip) {
    const name = $("ksName").value.trim().slice(0, 30);
    if (!name) return $("ksErr").textContent = "Please type a name.";
    if (data.users.some(x => x.id !== u.id && x.name.toLowerCase() === name.toLowerCase())) return $("ksErr").textContent = "Someone already has that name.";
    u.name = name;
    const b = $("ksBirthday").value;
    if (/^\d{4}-\d{2}-\d{2}$/.test(b)) u.birthday = b;
    const about = schoolFieldsValue("ks");
    Object.assign(u, about);
    Object.keys(about).forEach(k => { if (!u[k]) delete u[k]; });
    // 📘 Ticked: a folder (an existing one shows again) · unticked: hidden (its work is kept)
    const s = schoolFor(u.id), keep = [...card.querySelectorAll('input[name="ksSub"]:checked')].map(x => x.value);
    keep.forEach(n => ensureFolder(s, n));
    subjectList(s, true).forEach(f => { if (!keep.some(n => sameSubject(n, f.name))) s.subjects[f.id].hidden = true; });
  }
  u.setupAsked = true;   // (asked once)
  keepNow();
  toast(skip ? `Skipped. You can add it later in ${u.name}'s 👤 profile.` : `✓ Saved in ${u.name}'s 👤 profile!`, 3000);
}
document.addEventListener("click", e => {
  const b = e.target.closest("#ksCard button");
  if (!b) return;
  if ("kssave" in b.dataset) return kidSetupSave(false);
  if ("ksskip" in b.dataset) return kidSetupSave(true);
});
// Who changes a profile: the person themselves (kids too), or a parent for any kid
const canEditProfile = id => exists(id) && (id === me || (isParentViewer() && !isParentId(id)));
// 🧒 v227 Choose your character: the ADROS characters (girls · boys · parents for a parent) + a skin colour switch (v320: a must, no emoji).
//   The one you pick shows on every page, with a different feeling (see charPic in core.js).
let avTone = null;   // the skin colour shown in the picker ("" lighter · "d" darker); null = from the saved pick
function avatarPickHtml(u, tone) {
  const cur = faceAvatar(u);
  if (tone == null) tone = avTone != null ? avTone : /^c\d{2}d$/.test(cur) ? "d" : "";
  // 🧒 v295 (Broo2a bug 31): pictures load straight away (no lazy wait), and with no character yet, none looks picked
  // (🧒 v320 Broo2a: a character is a MUST: no more "No character, use my emoji")
  return `<div class="av-pick" id="avPick"><p class="hint av-hint">${cur ? "Pick the one that looks like you! It shows on every page." : "No character yet. Pick the one that looks like you! It shows on every page."}</p>
    ${charGridHtml(cur, tone, isParentId(u.id), "me")}</div>`;
}
// 🧒 v320: the character list (skin colour switch + girls · boys · teens, + mum/dad first for a parent), for every place that picks one.
//   pre = the start of the buttons' data names: data-<pre>avatar="c01" (a character) and data-<pre>tone="" / "d" (the skin colour)
function charGridHtml(cur, tone, parent, pre) {
  const kidIds = ids => ids.map(id => tone === "d" && CHAR_DARK.includes(id) ? id + "d" : id);
  const teens = g => TEENS.filter(c => c[2] === g).map(c => c[0]);
  const groups = [...(parent ? [["Parents", AVATARS.parents]] : []), ["Girls", kidIds(AVATARS.girls)], ["Boys", kidIds(AVATARS.boys)], ["Teen girls", teens("g")], ["Teen boys", teens("b")]];
  return `<div class="av-tones" role="group" aria-label="Skin colour"><button type="button" class="pill av-tone ${tone ? "" : "on"}" data-${pre}tone=""><i class="av-dot" style="background:#f3c9a6"></i>Lighter</button>
      <button type="button" class="pill av-tone ${tone ? "on" : ""}" data-${pre}tone="d"><i class="av-dot" style="background:#b97b52"></i>Darker</button></div>
    ${groups.map(([name, ids]) => `<p class="av-group">${name}</p><div class="av-grid">${ids.map(id =>
      `<button type="button" class="av-opt ${id === cur ? "on" : ""}" data-${pre}avatar="${id}" aria-label="Use this character"><img src="${avatarSrc(id)}" alt="" decoding="async"></button>`).join("")}</div>`).join("")}`;
}
// the same character in the other skin colour (a picked kid follows the switch; teens and parents stay)
const charInTone = (id, tone) => { const base = String(id || "").replace(/d$/, ""); return /^c\d{2}d?$/.test(id || "") ? (tone === "d" && CHAR_DARK.includes(base) ? base + "d" : base) : id || ""; };
// 🧒 v320 (Broo2a: everyone ALWAYS shows their character, from the very start): a character is a MUST.
//   Whoever uses this device and has none (and, on a parent's device, each kid with none) gets this pop-up, one person
//   after another. It has no close button: tapping a character saves it (it can be changed later in 👤 Me).
let charAskWho = null, charAskTone = "";
function charAskList() {
  if (!exists(me)) return [];
  const list = hasChar(userById(me)) ? [] : [me];
  if (isParentDevice()) data.users.forEach(u => { if (!isParentId(u.id) && !hasChar(u) && !String(u.id).startsWith("ex-")) list.push(u.id); });
  return list;
}
function maybeAskChar() {
  const box = $("charAsk");
  if (screen === "start" || (cloud.enabled && !cloud.ready) || hasDraft()) return;
  if (!$("syncModal").hidden || !$("loginScreen").hidden || document.querySelector(".tour")) return;
  const list = charAskList();
  if (!list.length) { box.hidden = true; charAskWho = null; return; }
  if (!box.hidden && list.includes(charAskWho)) return;
  charAskWho = list[0]; charAskTone = "";
  drawCharAsk();
  box.hidden = false;
}
function drawCharAsk() {
  const u = userById(charAskWho), mine = charAskWho === me;
  $("charAskTitle").textContent = mine ? `Hi ${u.name}! Choose your character` : `Choose ${u.name}'s character`;
  $("charAskText").textContent = mine ? "Pick the one that looks like you! It shows on every page, with different feelings."
    : `${u.name} shows as this buddy on every page. It can be changed later in 👤 Me.`;
  $("charAskGrid").innerHTML = charGridHtml("", charAskTone, isParentId(u.id), "ca");
}
$("charAsk").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  if ("catone" in b.dataset) { charAskTone = b.dataset.catone; return drawCharAsk(); }
  const id = b.dataset.caavatar, u = exists(charAskWho) && userById(charAskWho);
  if (!u || !isCharId(id)) return;
  u.avatar = id;
  $("charAsk").hidden = true; charAskWho = null;
  toast(`✓ Saved! ${u.id === me ? "Your" : `${u.name}'s`} new buddy`, 2000, colorsOf(u).color, [u.id, "wave"]);
  keepNow();   // (→ render → the next person with no character, if any)
});
// 🖼️ A parent's picture while editing: null = as saved · "" = use the emoji · a new photo (a small JPEG, see takePhoto)
let mePhoto = null;
const mePicHtml = u => { const p = mePhoto !== null ? mePhoto : facePhoto(u);
  return p ? `<img class="face-img me-pic-img" src="${p}" alt="${safe(u.name)}">` : `<span class="me-pic-emoji">${faceHtml(u)}</span>`; };
// 📷 A photo → cut to the middle square, made 160×160 and saved as a small JPEG (smaller still if it's big)
async function takePhoto(file) {
  if (!file || !/^image\//.test(file.type)) return toast("Please pick a photo.", 2500);
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement("canvas");
    cv.width = cv.height = 160;
    cv.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 160, 160);
    let q = 0.82, out = cv.toDataURL("image/jpeg", q);
    while (out.length > 60000 && q > 0.3) { q -= 0.15; out = cv.toDataURL("image/jpeg", q); }
    mePhoto = out;
    $("mePicNow").innerHTML = mePicHtml(userById(meWho));
    const no = $("meBody").querySelector("[data-menophoto]");
    if (no) no.hidden = false;
  } catch (e) { toast("Couldn't read that photo. Please try another one.", 3000); }
  finally { URL.revokeObjectURL(url); }
}
document.addEventListener("change", e => { if (e.target.id === "mePhotoFile" && e.target.files[0]) takePhoto(e.target.files[0]); });
// 💾 Each small page saves only its own part (Name and colour · Birthday · Things I love · Spark · School and subjects)
function saveMe() {
  const u = data.users.find(x => x.id === meWho), page = meEdit;
  if (!u || !canEditProfile(u.id)) return;
  if (page === "name") {
    const name = $("meName").value.trim().slice(0, 30);
    if (!name) return $("meErr").textContent = "Please type a name.";
    if (data.users.some(x => x.id !== u.id && x.name.toLowerCase() === name.toLowerCase())) return $("meErr").textContent = "Someone already has that name.";
    u.name = name;
    const em = ($("meBody").querySelector("[data-meemoji].on") || {}).dataset;
    if (em && em.meemoji) u.emoji = em.meemoji;
    const col = ($("meBody").querySelector('input[name="meColor"]:checked') || {}).value;
    if (col && hasOwn(PALETTE, col)) u.color = col;
    // 🖼️ a parent's picture: the new photo, or the emoji (no photo)
    if (isParentId(u.id) && mePhoto !== null) { if (mePhoto) u.photo = mePhoto; else delete u.photo; }
    mePhoto = null;
  } else if (page === "birthday") {
    const b = $("meBirthday").value;
    if (b && /^\d{4}-\d{2}-\d{2}$/.test(b)) u.birthday = b; else delete u.birthday;
  } else if (page === "loves") {
    mpLoveAdd();   // (a word still in the box counts too)
    const list = (meLovesDraft || []).slice(0, 20);
    if (list.length) u.likes = list; else delete u.likes;
    delete u.loves;   // (the older 4 boxes are in the list now)
    meLovesDraft = null;
  } else if (page === "spark") {
    if (meSparkDraft && hasOwn(BUDDIES, meSparkDraft) && meSparkDraft !== u.buddy) {
      if (u.buddy && !canChangeBuddy(u.id)) return $("meErr").textContent = "Only they (or a parent) can change this Spark.";
      u.buddy = meSparkDraft; u.buddyAt = new Date().toISOString();
    }
    const n = $("meSpark").value.trim().slice(0, 12); if (n) u.sparkName = n; else delete u.sparkName;
    meSparkDraft = null;
  } else if (page === "school") {
    const k = data.users.find(x => x.id === meSchoolKid);
    if (!k || isParentId(k.id) || !isParentDevice()) return;
    const about = schoolFieldsValue("ms"), currBefore = k.curriculum;
    Object.assign(k, about);
    Object.keys(about).forEach(key => { if (!k[key]) delete k[key]; });
    addCurrSubjects(k.id, currBefore);
    const s = schoolFor(k.id);
    subjectList(s, true).forEach(f => { const show = $("msshow-" + f.id); if (!show) return;
      if (show.checked) delete s.subjects[f.id].hidden; else s.subjects[f.id].hidden = true; });
    mpSubAdd();   // (a name still in the box counts too)
    meSubAdds.forEach((n, i) => { const t = $("msnew-" + i); if (!t || t.checked) ensureFolder(s, n); });   // (a new folder; one with that name already: shown again)
    meSubAdds = [];
    if (hasPlan() && planIsOld()) makeAndKeepPlan();   // (📚 v332 a subject turned off: its study sessions leave the calendar)
  } else return;
  meEdit = meBackTo; meBackTo = false;
  keepNow();
  window.scrollTo(0, 0);
  toast("✓ Saved", 2000);
}
// 🏫 "+ Add" a subject: shown as a ticked tile, made on 💾 Save (the ticks and boxes above keep what was typed)
function mpSubAdd() {
  const box = $("msSubNew"), t = box ? box.value.trim().slice(0, 30) : ""; if (box) box.value = "";
  if (!t || meSubAdds.some(x => sameSubject(x, t)) || subjectList(schoolFor(meSchoolKid), true).some(f => sameSubject(f.name, t))) return false;
  meSubAdds.push(t);
  const grid = $("meBody").querySelector(".mp9-subs"), i = meSubAdds.length - 1;
  grid.insertAdjacentHTML("beforeend", `<label class="mp9-subj"><img src="icons/3d/${subjectIcon3d(t)}.png" alt="" aria-hidden="true"><span>${safe(t)}</span><input type="checkbox" id="msnew-${i}" checked aria-label="Show ${safe(t)}"></label>`);
  return true;
}
// ❤️ add what is typed in the box to the list (no doubles)
function mpLoveAdd(text) {
  const box = $("meLoveNew"), t = String(text != null ? text : box ? box.value : "").trim().slice(0, 30);
  if (box && text == null) box.value = "";
  if (!t || !meLovesDraft || meLovesDraft.some(x => x.toLowerCase() === t.toLowerCase())) return false;
  if (meLovesDraft.length >= 20) { toast("That's a lot of loves! 20 at most.", 2500); return false; }
  meLovesDraft.push(t); return true;
}
const mpGo = (page, back) => { meEdit = page; meBackTo = back; mePhoto = null; meLovesDraft = null; meSparkDraft = null; meSubAdds = []; render(); window.scrollTo(0, 0); };
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target && e.target.id === "msSubNew") { e.preventDefault(); mpSubAdd(); return; }
  if (e.key !== "Enter" || !e.target || e.target.id !== "meLoveNew") return;
  e.preventDefault(); if (mpLoveAdd()) { drawMe(); const b = $("meLoveNew"); if (b) b.focus(); }
});
document.addEventListener("click", e => {
  const b = e.target.closest("#scr-me button");
  if (!b) return;
  const ds = b.dataset;
  // ⬅️ v301 (Broo2a): Back on a Me small page (a settings tile) goes back to the Me page, not to the page before Me
  if ("navback" in ds && meEdit) { e.stopImmediatePropagation(); return mpGo(meEdit === "menu" ? false : meBackTo, false); }
  if (ds.mewho) { meWho = ds.mewho; meEdit = false; return render(); }
  if ("menotyou" in ds) return askWhichParent(true);   // 👨‍👩‍👧 the family's main login: pick yourself again (this device only)
  // ⚙️ My settings (data-meedit = "") · ✏️ the Birthday card's Edit / ❤️ + Add: straight to that small page (Back = the Me page)
  if ("meedit" in ds) return mpGo(ds.meedit || "menu", false);
  if (ds.mepage) return mpGo(ds.mepage, meEdit === "menu" ? "menu" : false);
  if ("meback" in ds) return mpGo(meEdit === "menu" ? false : meBackTo, false);
  if ("mesave" in ds) return saveMe();
  // ❤️ an idea chip on the Me page: added and saved straight away
  if (ds.melove) {
    const u = data.users.find(x => x.id === meWho);
    if (!u || !canEditProfile(u.id)) return;
    const list = loveItems(u);
    if (!list.some(x => x.toLowerCase() === ds.melove.toLowerCase())) list.push(ds.melove);
    u.likes = list.slice(0, 20); delete u.loves;
    keepNow(); return toast(`❤️ Added: ${ds.melove}`, 1800);
  }
  if (ds.meloveidea) { mpLoveAdd(ds.meloveidea); return drawMe(); }
  if ("meloveadd" in ds) { mpLoveAdd(); drawMe(); const bx = $("meLoveNew"); if (bx) bx.focus(); return; }
  if (ds.melovex != null) { meLovesDraft.splice(+ds.melovex, 1); return drawMe(); }
  if (ds.mesparkpick) { meSparkDraft = ds.mesparkpick; const n = $("meSpark") ? $("meSpark").value : null; drawMe(); if (n != null) $("meSpark").value = n; return; }
  if (ds.meskid) { meSchoolKid = ds.meskid; meSubAdds = []; return drawMe(); }
  if ("mesubadd" in ds) { mpSubAdd(); const bx = $("msSubNew"); if (bx) bx.focus(); return; }
  // 🎨 The character list on the Me page: tapping a character saves it straight away (v241: no hidden "Save my buddy" button)
  if ("meavatar" in ds && b.closest(".me3-pick")) {
    const u = data.users.find(x => x.id === meWho);
    if (!u || !canEditProfile(u.id)) return;
    const next = AVATAR_IDS.includes(ds.meavatar) ? ds.meavatar : "";
    if (!next || (u.avatar || "") === next) return;
    u.avatar = next;
    keepNow(); toast("✓ Saved! Your new buddy", 2000);
    const pk = $("mpPick"); if (pk) pk.open = true;
    return;
  }
  // 🖼️ a parent: 📷 take or choose a photo · 😀 use my emoji instead (tapping an emoji picks the emoji too)
  if ("mephoto" in ds) { $("mePhotoFile").value = ""; return $("mePhotoFile").click(); }
  if ("menophoto" in ds) { mePhoto = ""; $("mePicNow").innerHTML = mePicHtml(userById(meWho)); b.hidden = true; return; }
  if ("metone" in ds) {   // 🎨 the skin colour switch: the same characters, lighter or darker (the picked one follows)
    const u = userById(meWho), on = $("meBody").querySelector("[data-meavatar].on"), picked = on ? on.dataset.meavatar : "";
    avTone = ds.metone;
    const next = charInTone(picked, avTone);
    $("avPick").outerHTML = avatarPickHtml({ ...u, avatar: next }, avTone);
    if (next !== picked) { const nb = $("meBody").querySelector(`[data-meavatar="${next}"]`); if (nb) nb.click(); }
    return;
  }
  if (ds.meemoji) {
    $("meBody").querySelectorAll("[data-meemoji]").forEach(x => x.classList.toggle("on", x === b));
    if ($("mePicNow")) { mePhoto = ""; const u = { ...userById(meWho), emoji: ds.meemoji }; $("mePicNow").innerHTML = mePicHtml(u);
      const no = $("meBody").querySelector("[data-menophoto]"); if (no) no.hidden = true; }
    return;
  }
  if ("mespark" in ds) { const w = meWho; if (!hasSpark(w)) return; openBuddyBox(w); if (userById(w).buddy && canChangeBuddy(w)) { buChange = true; drawBuddyBox(); } return; }   // ✨ pick / change the Spark
});

// ---------- 🌱 The buddy page (a pop-up box): the ring, "68% to Lv 5", points, level history, 👨‍👩‍👧 Change buddy ----------
let buWho = null, buChange = false, buFrom = null;
function openBuddyBox(id) {
  if (!hasSpark(id)) return;   // (✨ kids only)
  if (kidLockedOut(id)) return lockedToast(id);
  buWho = id; buChange = false; buFrom = document.activeElement;
  $("buddyModal").hidden = false;
  drawBuddyBox();
  const ok = $("buddyModal").querySelector("[data-buclose]");
  if (ok) ok.focus();
}
function closeBuddyBox() {
  $("buddyModal").hidden = true;
  buWho = null; buChange = false;
  if (buFrom && buFrom.isConnected) buFrom.focus();
}
function drawBuddyBox() {
  if (!exists(buWho)) return closeBuddyBox();
  const u = userById(buWho), c = colorsOf(u), p = lifetimePoints(u.id), L = levelOf(p), pct = levelPct(p);
  const picking = !u.buddy || buChange, mine = u.id === me;
  const pick = sparkPickHtml(u.id);
  $("buddyBody").style.cssText = `--c:${c.color};--soft:${c.soft};--ink:${c.ink}`;
  $("buddyBody").innerHTML = `<div class="print-title">✨ ${mine ? "My Spark" : `${safe(u.name)}'s Spark`}${u.sparkName ? ` · ${safe(u.sparkName)}` : ""}</div>
    ${!u.buddy && !mine && !canChangeBuddy(u.id) ? `<p class="print-hint">${safe(u.name)} hasn't picked a Spark yet.</p>`
      : picking ? `<p class="print-hint">${u.buddy ? "Pick a new Spark. The level and points stay the same." : "Pick your Spark! It grows with all your points. (You can change it any time in ⚙️ My settings.)"}</p>${pick}
        ${buChange ? `<button class="linkbtn bu-cancel" data-buchangecancel>Cancel</button>` : ""}` : ""}
    <div class="bu-page-top">
      <div class="bu-ring bu-big" role="img" aria-label="Level ${L}, ${pct}% to level ${L + 1}">${buddyRingSvg(pct)}
        <span class="bu-in"><span class="e">${buddyFace(u.id, L)}</span><b>Lv ${L}</b></span></div>
      <div class="bu-text"><b>${pct}% to Lv ${L + 1}</b><small>⭐ ${plWord(p, "point")} in all</small></div></div>
    ${levelHistoryHtml(u.id)}
    ${u.buddy && !buChange && canChangeBuddy(u.id) ? `<div class="bu-change"><button class="pill" data-buchange>🔄 Change Spark</button></div>` : ""}`;
}

// ---------- ✨ The encouraging line under the top bar (every screen but the first ones; a new one each time the app opens) ----------
// Kids and parents get their own kind. A tap goes to the matching place; ✕ hides it for today (on this device).
const ENC_HIDE = SAVE_KEY + ".encHidden";
let encPick = Math.random(), encAway = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) encAway = Date.now();
  else if (encAway && Date.now() - encAway >= 30 * 60000) { encPick = Math.random(); render(); }   // (back after 30+ minutes = a new open)
});
const ordinal = n => n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");
function encMessages() {
  const u = userById(me), out = [], totals = fairScores();   // (⚖️ the place on the board: by the fair score)
  const rank = fairOrder(totals).findIndex(x => x.id === me) + 1, first = name => name.split(" ")[0];
  const scored = !isParentId(me);   // (👨‍👩‍👧 parents: no points, rank or star lines)
  if (scored && feat("buddy") && u.buddy) {
    const p = lifetimePoints(me), L = levelOf(p), need = levelStart(L + 1) - p;
    out.push({ text: `Get ${need} more points and ${u.sparkName || "your Spark"} grows to Lv ${L + 1}! ✨`, go: "spark" });
  }
  if (stars().includes(me)) out.push({ text: `You're the ⭐ Shining Star this week, ${first(u.name)}! 🌟`, go: "points" });
  else if (totals[me] > 0 && rank === 1 && !starDecided() && kidsList().length > 1) out.push({ text: `🔥 You're in the lead, ${first(u.name)}! Keep going till ${DAYS[starTime().day]} ⭐`, go: "points" });   // (v257: only with 2+ kids; the day, no time)
  else if (rank > 1) out.push({ text: `You're ${ordinal(rank)} on the board, the ⭐ is so close!`, go: "points" });
  if (stars().includes(me) && !wantItem(me)) out.push({ text: "You're the ⭐ Shining Star! Choose your gift 🎁", go: "prize" });
  const left = scored ? todayItems(me).filter(x => !isDone(todayYmd(), x.id, me)).length : 0;
  if (left) out.push({ text: `${left} ${left === 1 ? "task" : "tasks"} left today, you can do it 💪`, go: "tasks" });
  if (isParentDevice() && kidsList().length) out.push({ text: "See how the kids are doing this week 📊", go: "report" });
  return out;
}
function setupEncLines() {
  document.querySelectorAll(".screen .bar").forEach(bar => {
    if (bar.nextElementSibling && bar.nextElementSibling.classList.contains("enc-line")) return;
    const line = document.createElement("div");
    line.className = "enc-line";
    line.hidden = true;
    bar.after(line);
  });
}
function updateEncLines() {
  setupEncLines();
  let hidden = false;
  try { hidden = localStorage.getItem(ENC_HIDE) === todayYmd(); } catch (e) {}
  const list = !hidden && exists(me) && !["start", "setup", "settings", "family"].includes(screen) && $("loginScreen").hidden ? encMessages() : [];   // (⚙️ v295 Broo2a bug 28: not on Settings pages)
  const m = list.length ? list[Math.floor(encPick * list.length) % list.length] : null;
  document.querySelectorAll(".enc-line").forEach(el => {
    el.hidden = !m;
    el.classList.toggle("enc-parent", isParentId(me));
    if (!m) return;
    const u = userById(me), pic = charPic(u, "wave");   // (🎨 v257: a warm clay strip with the person's own face)
    const face = pic ? `<img class="enc-face" src="${pic}" alt="">` : `<span class="enc-face enc-emo">${letterFace(u)}</span>`;
    const html = `<button class="enc-go" data-encgo="${m.go}">${face}<span class="enc-t">${safe(m.text)}</span><span class="enc-chev" aria-hidden="true">›</span></button><button class="enc-x" data-encx aria-label="Hide for today">✕</button>`;
    if (el.innerHTML !== html) el.innerHTML = html;
  });
}
function encGo(where) {
  if (where === "spark") return openProfile(me);
  if (where === "points") return go("points");
  if (where === "prize") { ptEdit = { id: me, kind: "want" }; return go("points"); }
  if (where === "tasks") { calWho = null; return go("mine"); }
  if (where === "report") return openReport();
  go("home");
}

// ---------- 🌱 The small buddy badge in the top bar of every screen (the person using the app now) ----------
let badgeLast = null;   // { id, p, L, key }: what the badge showed last (to grow / sparkle when it changes)
function setupBuddyBadges() {
  document.querySelectorAll(".screen .bar").forEach(bar => {
    if (bar.querySelector(".bu-badge")) return;
    const bell = bar.querySelector("[data-bell]"), badge = document.createElement("button");
    badge.type = "button";
    badge.className = "bu-badge";
    badge.dataset.bubadge = "";
    badge.hidden = true;
    if (!bell) return bar.appendChild(badge);
    if (bell.parentElement !== bar) return bell.after(badge);
    const end = document.createElement("span");   // (the bell and the badge stay together at the right end)
    end.className = "bar-end";
    bell.replaceWith(end);
    end.append(bell, badge);
  });
}
// ---------- 🚪 Sign out at the TOP RIGHT of every screen (next to 🔔 News), for everyone: kids too ----------
// (a tap → the usual "Sign out from this phone?" box, see signOutDevice; on a very small phone only 🚪 shows)
function setupSignOutButtons() {
  document.querySelectorAll(".screen .bar, .start-top").forEach(bar => {
    if (bar.querySelector("[data-signout]")) return;
    const bell = bar.querySelector("[data-bell]"), b = document.createElement("button");
    b.type = "button";
    b.className = "pill signout-btn";
    b.dataset.signout = "";
    b.setAttribute("aria-label", "Sign out");
    b.title = "Sign out";
    b.innerHTML = `<span aria-hidden="true">🚪</span><span class="signout-word"> Sign out</span>`;
    (bell && bell.parentElement !== bar ? bell.parentElement : bar).appendChild(b);   // (the last one on the right)
  });
}
// 🌈 v233 (Broo2a's picture): the top buttons sit in ONE white bar · ⬅ Back square · Home + School pills · the rest = round
// buttons with their name under them (Calendar, News, Sign out, Print …). Done once per button (rb-done).
// 🧸 v239 the top bar's emoji → Broo2a's clay icons
const CLAY_EMOJI = { "📅": "c-calendar", "🗓️": "c-calendar", "🔔": "c-bell", "🚪": "c-signout", "🎒": "c-backpack", "⭐": "c-star", "🏆": "c-trophy", "➕": "c-plus", "✏️": "c-pencil", "🏠": "house" };
// 🧸 v239 a habit's clay icon from its name (prayers, teeth, clothes, reading …), else its emoji stays
const HABIT_CLAY = [[/pray|salah|quran/i, "c-star"], [/read|book|story/i, "c-book"], [/teeth|brush|wash|shower|clean|clothes|tidy|bed/i, "c-check"], [/hug|love|kind|thank|help/i, "c-heart"],
  [/home ?work|study|worksheet|write/i, "c-pencil"], [/sport|run|play|exercise|football/i, "c-football"], [/water|eat|fruit|lunch|breakfast/i, "c-gift"], [/sleep|wake|early/i, "c-clock"]];
// v241: Broo2a's own clay picture for each good habit (icons/3d/h-*.png), found by the habit's id, then by its name
const HABIT_PIC_IDS = ["prayers", "water", "teeth-am", "teeth-pm", "clothes", "hug", "quran", "bed", "tidy", "help", "book", "fruit", "sleep", "listen", "duties"];
const HABIT_PIC_NAMES = [[/pray|salah/i, "h-prayers"], [/quran/i, "h-quran"], [/water|drink/i, "h-water"], [/teeth|brush/i, n => /night|evening|pm/i.test(n) ? "h-teeth-pm" : "h-teeth-am"],
  [/clothes|dress/i, "h-clothes"], [/hug/i, "h-hug"], [/make.*bed/i, "h-bed"], [/tidy|toys|room/i, "h-tidy"], [/help/i, "h-help"], [/read|book|story/i, "h-book"],
  [/fruit|veg/i, "h-fruit"], [/sleep|bed ?time|go to bed/i, "h-sleep"], [/listen/i, "h-listen"], [/dut(y|ies)/i, "h-duties"], [/happy|kind|smile/i, "h-happy"]];
const habitClay = h => {
  const id = String(h.id || "").replace(/^h-/, "");
  if (HABIT_PIC_IDS.includes(id)) return "h-" + id;
  const n = h.name || "", hit = HABIT_PIC_NAMES.find(([re]) => re.test(n));
  if (hit) return typeof hit[1] === "function" ? hit[1](n) : hit[1];
  return (HABIT_CLAY.find(([re]) => re.test(n)) || [])[1] || "";
};
const habitPic = (h, cls = "") => habitClay(h) ? ico3d(habitClay(h), "hb-pic " + cls) : safe(h.emoji);
const clayOrEmoji = e => CLAY_EMOJI[e] ? `<img class="rb-clay" src="icons/3d/${CLAY_EMOJI[e]}.png" alt="">` : e;
function tidyBars() {
  document.querySelectorAll(".screen .bar").forEach(bar => {
    bar.classList.add("bar3", "bar-v2");
    // 🎯 v298 (Broo2a): EVERY top button looks and works the same (round picture, name under it), all in the middle;
    // the button of the page you are on is lit up (rb-on). (Was: Home + School big pills, the rest round.)
    bar.querySelectorAll("button.sch-btn").forEach(b => b.classList.replace("sch-btn", "sch-plain"));
    bar.querySelectorAll("button.sch-btn:not(.rb-clayed)").forEach(b => { b.classList.add("rb-clayed"); b.innerHTML = b.innerHTML.replace("🎒", clayOrEmoji("🎒")); });
    bar.querySelectorAll("button.pill").forEach(b => {
      if (b.classList.contains("rb-done") || b.hasAttribute("data-navback") || b.classList.contains("sch-btn")) return;
      b.classList.add("rb-done");
      const keep = [...b.querySelectorAll(".bell-num, .bu-badge")];
      const txt = [...b.childNodes].filter(n => !keep.includes(n)).map(n => n.textContent).join("").replace(/\s+/g, " ").trim();
      const m = txt.match(/^(\S+)\s+(.+)$/);
      if (!m) return;
      b.classList.add(b.getAttribute("data-go") === "home" ? "rb-home" : "rb");
      b.innerHTML = `<span class="rb-ic${CLAY_EMOJI[m[1]] ? " clay" : ""}" aria-hidden="true">${clayOrEmoji(m[1])}</span><span class="rb-l">${m[2]}</span>`;
      keep.forEach(k => b.appendChild(k));
      if (!b.getAttribute("aria-label")) b.setAttribute("aria-label", m[2]);
    });
    const scr = (bar.closest(".screen") || {}).id || "", on = scr === "scr-school" ? "[data-schoolnav]" : `[data-go="${scr.replace("scr-", "")}"]`;
    bar.querySelectorAll("button.pill:not([data-navback])").forEach(b => { const here = b.matches(on); b.classList.toggle("rb-on", here); if (here) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  });
}
// 👋 v241 (Broo2a): an empty card ("No worksheets yet", "Nothing today" …) gets my character waving, instead of plain words
function waveOnEmpty() {
  const src = typeof charPic === "function" ? charPic(userById(typeof buddyId === "function" ? buddyId() : me), "stand") : "";
  if (!src) return;
  document.querySelectorAll(".screen:not([hidden]) .card > p.sc-empty:not(.emp-wave)").forEach(p => {
    p.classList.add("emp-wave"); p.insertAdjacentHTML("afterbegin", `<img class="emp-pic" src="${src}" alt="">`);
  });
}
function updateBuddyBadges() {
  waveOnEmpty();
  setupBuddyBadges();
  setupSignOutButtons();
  tidyBars();
  const u = exists(me) && userById(me);
  const show = !!u && hasSpark(me) && !["start", "setup"].includes(screen) && $("loginScreen").hidden;   // (✨ no Spark badge for a parent)
  const badges = document.querySelectorAll(".bu-badge");
  if (!show) { badges.forEach(b => b.hidden = true); badgeLast = null; return; }
  const p = lifetimePoints(me), L = levelOf(p), pct = levelPct(p), key = [me, u.buddy, p, colorsOf(u).color].join("|");
  if (badgeLast && badgeLast.key === key) { badges.forEach(b => b.hidden = false); return; }
  const was = badgeLast && badgeLast.id === me ? badgeLast : null, grew = was && p > was.p, levelUp = was && L > was.L;
  badgeLast = { id: me, p, L, key };
  const label = u.buddy ? `My profile · ${sparkName(u, true)}: level ${L}, ${pct}% to level ${L + 1}` : "My profile · Pick your Spark";
  badges.forEach(b => {
    b.hidden = false;
    b.style.setProperty("--c", colorsOf(u).color);
    b.style.setProperty("--ink", colorsOf(u).ink);
    b.setAttribute("aria-label", label);
    b.title = label;
    // (when it grew: draw the ring where it was, then let it fill to the new place)
    b.innerHTML = `<span class="bu-ring bu-tiny" aria-hidden="true">${buddyRingSvg(grew && !levelUp ? levelPct(was.p) : pct)}<span class="bu-in"><span class="e">${buddyFace(me, L)}</span></span></span><b class="bu-badge-lv">✨ Spark Lv ${L}</b>`;
    if (!grew) return;
    const bar = b.querySelector(".bu-bar"), C = 2 * Math.PI * 44;
    void bar.getBoundingClientRect();
    bar.style.strokeDasharray = `${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}`;
    b.classList.remove("bu-grow"); void b.offsetWidth; b.classList.add("bu-grow");
    if (levelUp) {
      b.classList.add("bu-sparkle");
      clearTimeout(b.sparkleTimer);
      b.sparkleTimer = setTimeout(() => b.classList.remove("bu-sparkle"), 3000);
    }
  });
}
// After each change: a new level → kept in the history and a 🔔 to the family; 🎉 on the person's own screen
const SEEN_LEVEL = SAVE_KEY + ".level.";
function checkLevels() {
  if (!data.users.length || !feat("buddy")) return;
  let changed = false;
  data.users.filter(u => hasSpark(u.id)).forEach(u => {   // (✨ kids only: parents have no Spark levels)
    const L = levelOf(lifetimePoints(u.id)), list = data.points.levels[u.id] || [], top = list.length ? list[list.length - 1].level : 0;
    if (!top) { data.points.levels[u.id] = [{ level: L, date: todayYmd() }]; changed = true; return; }   // (the first time: no party)
    if (L <= top) return;
    data.points.levels[u.id] = [...list, ...Array.from({ length: L - top }, (_, i) => ({ level: top + 1 + i, date: todayYmd() }))].slice(-100);
    changed = true;
    addNews([newsItem("school", u.sparkName ? `🎉 ${u.name}'s Spark ${u.sparkName} reached Lv ${L}! ✨` : `🎉 ${u.name}'s Spark grew to Lv ${L}! ✨`, `🎉 Lv ${L}`, u.id)]);
  });
  if (changed) writeData("auto");
  // 🎉 The person using the app went up a level (since this device last saw it)
  if (!hasSpark(me) || screen === "start") return;
  const L = levelOf(lifetimePoints(me));
  let seen = 0;
  try { seen = Number(localStorage.getItem(SEEN_LEVEL + me)) || 0; localStorage.setItem(SEEN_LEVEL + me, String(L)); } catch (e) { return; }
  if (seen && L > seen) showLevelUp(me, L);
}
function showLevelUp(id, L) {
  const u = userById(id), c = colorsOf(u);
  const box = document.createElement("div");
  box.className = "lvl-up";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", `Level ${L}`);
  box.innerHTML = `<div class="lvl-box" style="--c:${c.color};--soft:${c.soft}"><div class="lvl-e">${buddyFace(id, L)}</div>
    <h2>${u.sparkName ? `🎉 ${safe(u.sparkName)} reached Lv ${L}! ✨` : `🎉 Your Spark grew to Lv ${L}! ✨`}</h2><p>Well done, ${safe(u.name)}! Keep going! 💪</p><button class="primary">Yay! 🎉</button></div>`;
  box.addEventListener("click", e => { if (e.target === box || e.target.closest("button")) box.remove(); });
  document.body.appendChild(box);
  box.querySelector("button").focus();
  celebrate(innerWidth / 2, innerHeight / 3, c.color, true);
}

// =====================================================================
//  🏆 LEADERBOARD ROWS: 🎁 the prize I want · 💬 an encouraging note · 🌱 what held me back
//   data.points.want  = "monday|person" → { text, ok, by }   (ok = a parent approved it; kept 8 weeks)
//   data.points.notes = "monday|person" → { text, by, at }   (a parent's note this week; kept 8 weeks)
// =====================================================================
let ptEdit = null;   // the small form open under a row: { id, kind: "want" | "note" }
const weekItem = (map, id) => data.points[map][`${data.points.week}|${id}`] || null;
// 🎁 The star's gift: kept under the week the star was announced for (so they can still choose it after the new week starts)
const wantItem = id => data.points.want[`${starWeek()}|${id}`] || null;
// 🎁 The chip: "🎁 Ice cream" (gold when approved; "🏆 You won: …!" for the Shining Star). Tap: the person changes it, a parent ✅ approves / changes it.
// (🎁 The ⭐ Shining Star is decided on FRIDAY 6 PM (Dubai time), not during the week: see STAR_HOUR.
//  Until then nobody has a gift picker: the one in 1st place sees "🔥 You're in the lead!". After it, ONLY the star gets "🎁 Choose my gift".)
function wantChipHtml(id, isStar) {
  if (!isStar) return "";   // (⭐ only the announced star)
  const w = wantItem(id), parent = isParentDevice();
  if (!w) return id === me ? `<button class="pt-want add star" data-want="${safe(id)}">🎁 Choose my gift</button>` : `<span class="pt-want locked">🎁 Choosing a gift…</span>`;
  const text = `🏆 My gift: ${safe(w.text)}${w.ok ? "" : " <small>⏳</small>"}`;
  return id === me || parent ? `<button class="pt-want ok" data-want="${safe(id)}" aria-label="Gift: ${safe(w.text)}${w.ok ? ", approved" : ", waiting for OK"}">${text}</button>`
    : `<span class="pt-want ok">${text}</span>`;
}
// ⭐ The star: decided once, on Friday at 6 PM Dubai time (the best ⚖️ fair score then; a tie: who got there first), on any device.
// data.points.prizeMsg = "monday" → { star: "id", at, reminded? }   (reminded = the parents got the Saturday-evening reminder)
const GIFT_REMIND_HOUR = 18;
// ⭐ The announce moment: the LAST day of this points week (its weekday = data.starAt.day) at data.starAt.time (Dubai)
const starTime = () => data.starAt || { day: 4, time: "15:30" };
const starMinutes = () => { const [h, m] = starTime().time.split(":").map(Number); return h * 60 + m; };
function starDecided() {
  const d = dubaiNow(), last = addDaysYmd(data.points.week, 6);
  return d.date > last || (d.date === last && dubaiMinutes() >= starMinutes()) || !!data.points.prizeMsg[data.points.week];
}
// "Friday 6:00 PM"
const starWhenText = () => `${DAYS[starTime().day]} ${clock(starMinutes(), true)}`;
function maybeDecideStar() {
  if (!exists(me) || hasDraft()) return;
  const week = data.points.week, rec = data.points.prizeMsg[week];
  // 🎁 Last week's star hasn't chosen a gift by 6 PM of the new week's first day (or later): one gentle reminder for the parents
  const pw = addDaysYmd(week, -7), prec = data.points.prizeMsg[pw];
  if (prec && !prec.reminded && dubaiNow().hour >= GIFT_REMIND_HOUR && !(cloud.user && !(feed.ref && cloud.fb))) {
    const waiting = stars(pw).filter(id => !data.points.want[`${pw}|${id}`]);
    prec.reminded = true;
    if (waiting.length) addNews(waiting.map(id => newsItem("school", `⭐ ${userById(id).name} is the Shining Star and hasn't picked a gift yet. Maybe ask what they'd like? 🎁`, "🎁 a gift reminder", id)));
    writeData("auto");
  }
  if (rec || !starDecided()) return;
  const win = leaders();
  if (!win.length) return;
  const fair = fairScores();   // (📣 the results as they were at the announcement: everyone sees the same in the pop-up)
  data.points.prizeMsg[week] = { star: win.join(",").slice(0, 200), text: "", at: new Date().toISOString(),
                                 board: fairOrder(fair).map(u => ({ id: u.id, s: fair[u.id] })) };
  hallSave(week, win[0]);   // 🏆 into the Hall of Stars
  writeData("auto");
}
// 📣 The announcement pop-up: once on every device, for everyone, when a new ⭐ Shining Star was announced
function maybeShowStar() {
  const w = starWeek(), rec = data.points.prizeMsg[w];
  if (!exists(me) || !rec || !rec.board || !$("kModal").hidden || screen === "start" || firstDayHere()) return;   // (🤫 v261 not on a person's first day here)
  let seen = ""; try { seen = localStorage.getItem("starSeen") || ""; } catch (e) {}
  if (seen === w) return;
  try { localStorage.setItem("starSeen", w); } catch (e) { return; }   // (no storage: never pop up again and again)
  // 🎨 v233 (Broo2a's picture): bunting, the big star, the winner on the gold "1" podium, the name, the top 3, a pink Yay!
  const win = stars(w), board = rec.board.filter(x => exists(x.id)).slice(0, Math.max(3, win.length));
  const rows = board.map((x, i) => { const u = userById(x.id);
    return `<div class="sp3-row${win.includes(x.id) ? " win" : ""}"><span class="sp3-n n${Math.min(i + 1, 4)}">${i + 1}</span><span class="sp3-face">${charPic(u) ? `<img src="${charPic(u, win.includes(x.id) ? "confetti" : "happy")}" alt="">` : letterFace(u)}</span><b class="sp3-nm">${safe(u.name)}</b><b class="sp3-s">${x.s}</b></div>`; }).join("");
  const pics = win.map(id => charPic(userById(id), "stand") || charPic(userById(id), "confetti")).filter(Boolean);
  $("kCard").style.cssText = "--soft:#fef3c7;--ink:#92400e";
  $("kCard").innerHTML = `<div class="sp3-bunting" aria-hidden="true">${["#f2a7c3", "#f2c14e", "#8fcf8a", "#b9a3e8", "#7fc4d6", "#ee8a7d", "#f2c14e"].map(c => `<i style="--b:${c}"></i>`).join("")}</div>
    <div class="sp3-star" aria-hidden="true"><img src="icons/3d/c-star.png" alt=""></div>
    <div class="sp3-title">Shining Star<br>of the Week!</div><p class="sp3-hip">Hip hip hooray!</p>
    ${pics.length ? `<div class="sp3-stage">${pics.map(src => `<img class="sp3-char" src="${src}" alt="">`).join("")}<div class="sp3-podium">1</div></div>` : `<div class="sp3-podium solo">1</div>`}
    <div class="sp3-name">${win.map(id => safe(userById(id).name)).join(" & ")}</div><p class="sp3-sub">${win.length > 1 ? "Our superstars!" : "Our superstar!"}</p>
    <div class="sp3-board">${rows}</div>
    <p class="sp3-note">Well done everyone! A new week starts at midnight. Good luck!${win.includes(me) ? "<br><b>🎁 Choose your gift in My Stars!</b>" : ""}</p>
    <button class="k-ok sp3-yay" id="kOk"><img src="icons/3d/c-star.png" alt=""> Yay!</button>`;
  $("kModal").classList.add("star-pop");
  $("kModal").hidden = false;
  // ⏱️ v261 (Broo2a): it closes by itself after 5 seconds (Yay or a tap still close it sooner)
  clearTimeout(starTimer);
  starTimer = setTimeout(() => { if (!$("kModal").hidden && $("kModal").classList.contains("star-pop")) closeCard(); }, STAR_CLOSE_MS);
}
const STAR_CLOSE_MS = 5000;
let starTimer = null;
// 🎉 v233 (Broo2a) Level up! When a kid's level in a subject goes up (🎚️ 1–10, see levelNow), that kid sees a small pop-up
// once (remembered on this device, only for a NEW highest level; the first time a subject is seen nothing pops up), and the parents get a 🔔 News line.
function maybeShowLevelUp() {
  if (!exists(me) || isParentId(me) || !$("kModal").hidden || screen === "start" || typeof levelNow !== "function") return;
  const s = schoolOf(me), learn = (s && s.learn) || {}, key = "lvlSeen:" + me;
  let seen = {}; try { seen = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch (e) { return; }
  let up = null;
  Object.keys(learn).forEach(fid => {
    const f = subjectList(s, true).find(x => x.id === fid), lv = levelNow(learn[fid]);
    if (!f) return;
    // v250: seen = the HIGHEST level already celebrated (not the last one), so 9 → 8 → 9 doesn't show "Level up!" again
    const rise = seen[fid] && lv > seen[fid];
    if (!up && rise) up = { f, lv };   // (one at a time: another level up shows next time)
    if (!rise || up.f.id === fid) seen[fid] = Math.max(seen[fid] || 0, lv);
  });
  try { localStorage.setItem(key, JSON.stringify(seen)); } catch (e) { return; }
  if (!up) return;
  const u = userById(me), pic = charPic(u, "jump") || charPic(u, "confetti");
  try { addNews([newsItem("school", `🎉 ${u.name} reached ${up.f.name} Level ${up.lv}!`, `🎉 ${up.f.name} Level ${up.lv}`, me)]); } catch (e) {}
  $("kCard").style.cssText = "--soft:#ecfdf5;--ink:#166534";
  $("kCard").innerHTML = `<div class="lu3-confetti" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 5) * .25}s;--c:${["#f2a7c3", "#f2c14e", "#8fcf8a", "#7fc4d6", "#b9a3e8"][i % 5]}"></i>`).join("")}</div>
    ${pic ? `<img class="lu3-char" src="${pic}" alt="">` : `<div class="lu3-char lu3-emoji">${letterFace(u)}</div>`}
    <div class="lu3-title">Level up!</div>
    <div class="lu3-badge">${ico3d(subjectIcon3d(up.f.name), "lu3-ic")}<b>${safe(up.f.name)}</b><span>Level ${up.lv}</span></div>
    <div class="lu3-bar" aria-label="Level ${up.lv} of 10">${Array.from({ length: 10 }, (_, i) => `<i class="${i < up.lv ? "on" : ""}"></i>`).join("")}</div>
    <p class="lu3-msg">Well done, ${safe(u.name)}! Your worksheets will be a little harder now. You can do it! 💪</p>
    <button class="k-ok lu3-ok" id="kOk">Awesome! 🎉</button>`;
  $("kModal").classList.add("lvl-pop");
  $("kModal").hidden = false;
}
// 🎁 Choose my gift (only the ⭐ star, from Friday 6 PM): big option buttons (kids' / parents'), or ✏️ type my own (40 letters).
// Each choice sends a 💌 message to ALL the parents right away (a "school" news line: only parents see those).
const PRIZES_KID = ["🍦 Ice cream", "🎮 1 hour games", "🍕 Pick dinner", "🎬 Movie night pick", "🛝 Park trip", "🧸 Small toy", "🌙 Stay up 30 min", "📚 New book"];
const PRIZES_PARENT = ["☕ Coffee out", "😴 Sleep in", "🍽️ Dinner out", "💆 Spa time", "📺 Pick the movie", "🧹 Day off chores", "🎁 Small gift"];
function wantFormHtml(id) {
  const w = wantItem(id), parent = isParentDevice() && id !== me, own = id === me;
  const opts = own ? (isParentId(id) ? PRIZES_PARENT : PRIZES_KID) : [];
  return `<div class="pt-form"><label class="small" for="wantText">🎁 ${own ? "You're the ⭐ Shining Star! Choose your gift" : `${safe(userById(id).name)}'s gift`}</label>
    ${opts.length ? `<div class="pz-opts">${opts.map(t => `<button class="${w && w.text === t ? "on" : ""}" data-wantpick="${safe(t)}">${safe(t)}</button>`).join("")}</div>
      <label class="small" for="wantText">✏️ Type my own gift</label>` : ""}
    <input type="text" id="wantText" maxlength="40" value="${safe((w && w.text && !opts.includes(w.text) && w.text) || (!own && w && w.text) || "")}" placeholder="Ice cream, cinema…">
    <div class="btnrow">${parent && w && !w.ok ? `<button class="primary" data-wantok="${safe(id)}">✅ Approve</button>` : ""}
      <button class="${parent && w && !w.ok ? "" : "primary"}" data-wantsave="${safe(id)}">💾 ${parent ? "Save & approve" : "Save"}</button><button data-ptcancel>Cancel</button></div></div>`;
}
// 💬 The note under the bar: a parent's (to this person: kids see only notes to them), or a kind line (see cheerLine)
function noteHtml(id, rank, fi, order) {
  const n = weekItem("notes", id), canSee = n && (id === me || isParentDevice());
  const auto = stars().includes(id) ? "⭐ Shining Star of the Week! 🌟" : fi ? safe(cheerLine(id, rank, fi, order)) : "Every tick counts! 🌱";
  return `<div class="pt-note">${canSee ? `💬 ${safe(n.text)} <small>— ${exists(n.by) ? safe(userById(n.by).name) : "Mum and Dad"}</small>` : auto}
    ${isParentDevice() && id !== me ? `<button class="linkbtn" data-ptnote="${safe(id)}">💬 ${n ? "Change note" : "Write a note"}</button>` : ""}</div>`;
}
// 🔥 / 💪 The kind line on each bar, from this person's real numbers this week (a different one each day; never mean):
// 1st place before Friday 6 PM: "🔥 You're in the lead!"; everyone else: points behind the one just above, habits / tasks left today,
// a subject going well, Friday coming. (fi = fairInfo(), order = the leaderboard order) (🧩 riddles: no points, so no riddle line)
function cheerLine(id, rank, fi, order) {
  const decided = starDecided(), mine = fi[id];
  if (rank === 0 && mine.fair > 0 && !decided)
    return id === me ? "🔥 You're in the lead! Keep going till Friday ⭐ then you choose your gift 🎁" : "🔥 In the lead! The ⭐ is decided on Friday.";
  const out = [], above = rank > 0 ? order[rank - 1] : null, date = todayYmd();
  if (above && fi[above.id].fair > mine.fair) {
    const gap = fi[above.id].fair - mine.fair;   // (in ⭐ Score)
    out.push(`Only ${gap} ⭐ Score behind ${userById(above.id).name}! 💪`);
  }
  const habitsLeft = isParentId(id) ? 0 : habitsFor(id).filter(h => !habitDone(h, data.habitMarks[habitKey(date, h.id, id)])).length;   // (parents: no habits)
  if (habitsLeft) out.push(`${habitsLeft} ${habitsLeft === 1 ? "habit" : "habits"} left today, you can catch up 🌱`);
  const tasksLeft = todayItems(id).filter(x => !isDone(todayYmd(), x.id, id)).length;
  if (tasksLeft) out.push(`${tasksLeft} ${tasksLeft === 1 ? "task" : "tasks"} left today, every tick counts ✅`);
  if (!isParentId(id)) {
    const bySub = {};
    Object.values(aiDocs.worksheets).filter(w => w.kid === id && w.check && String(w.check.at || "") >= data.points.week)
      .forEach(w => (bySub[w.subject] = bySub[w.subject] || []).push(wsPct(w)));
    const best = Object.entries(bySub).map(([sub, l]) => [sub, l.reduce((a, b) => a + b, 0) / l.length]).sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] >= 70) out.push(`Great ${best[0]} work this week, keep it up 📚`);
  }
  if (!decided && weekIndex() >= 4) out.push(`The ⭐ Shining Star is on ${starWhenText()}, one more push! 🚀`);
  if (decided) out.push("A fresh start tomorrow, you've got this 🌱");
  if (!out.length) return "Every tick counts! 🌱";
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return out[(dayNumber(date) + h) % out.length];   // (a different line each day)
}
function ptNoteFormHtml(id) {   // (renamed in v144: the School note form had the same name and replaced this one)
  const n = weekItem("notes", id);
  return `<div class="pt-form"><label class="small" for="noteText">💬 A note to ${safe(userById(id).name)}</label>
    <input type="text" id="noteText" maxlength="80" value="${safe((n && n.text) || "")}" placeholder="Proud of you! 💛">
    <div class="btnrow"><button class="primary" data-notesave="${safe(id)}">💌 Send</button><button data-ptcancel>Cancel</button></div></div>`;
}
// 🌱 What held me back (not for the Shining Star; only the person and the parents see it): this week's missed things in kind words + one tip
function heldBackHtml(id, totals, sorted) {
  if (id !== me && !isParentDevice()) return "";
  const today = weekIndex(), days = planDays(), from = data.points.week, mine = id === me;
  const parts = [];
  // Activities not done (days up to today)
  let notDone = 0, left = 0;
  for (let d = 0; d <= 6; d++) {
    const date = ymd(dayDate(d));
    const ids = [...(days ? days[d].items.filter(it => it.users.includes(id)).map(it => it.actId) : []),
                 ...(data.parentActs || []).filter(a => a.by === id && a.type !== "travel" && pactStartOn(a, date)).map(a => a.id)];
    ids.forEach(a => { if (!isDone(date, a, id)) { if (d < today) notDone++; else left++; } });
  }
  if (notDone) parts.push(`${notDone} ${notDone === 1 ? "activity" : "activities"} not done yet`);
  // My day, habits (only when the feature is on; 👨‍👩‍👧 a parent's score is only their activities, so not for parents)
  // (🧩 riddles: no points, so they never "hold anyone back")
  const kid = !isParentId(id);
  const dayList = Array.from({ length: today + 1 }, (_, d) => ymd(dayDate(d)));
  if (kid && feat("diary")) parts.push(`My day: ${dayList.filter(date => diaryOf(id, date)).length} of ${dayList.length} days`);
  const ticksOn = date => Object.keys(data.habitMarks).some(k => { const [dt, hid, who] = k.split("|"); return dt === date && who === id && !hid.startsWith("ph-"); });
  if (kid && habitsFor(id).length) { const none = dayList.filter(date => !ticksOn(date)).length; if (none) parts.push(`Habits: ${none} ${none === 1 ? "day" : "days"} without ticks`); }
  // One tip: the type that lifts the ⭐ Score most per item (to catch up with the person just above)
  // (totals = fairInfo(): the gap is in ⭐ Score; one more ticked item of a type adds its weight × 100 ÷ its planned items)
  const above = [...sorted].reverse().find(x => totals[x.id].fair > totals[id].fair);
  const gap = above ? totals[above.id].fair - totals[id].fair + 1 : 0;
  const goal = above ? (stars().includes(above.id) ? `to become the Shining Star` : `to catch up with ${above.name}`) : "";
  const opts = Object.keys(SCORE_WEIGHTS).map(k => { const t = typeTally(id, k), w = k === "study" ? SCORE_WEIGHTS.study / 2 : SCORE_WEIGHTS[k]; return [k, t, t.planned ? w * 100 / t.planned : 0]; })   // (📚 half of study is the session time)
    .filter(([, t]) => t.planned > t.done).map(([k, t, each]) => { const [, e, w] = actTypeInfo(k), n = Math.max(1, Math.min(t.planned - t.done, Math.ceil(gap / each) || 1));
      return [each, `Tick ${n} more ${e} ${w} ${n === 1 ? "item" : "items"} = +${Math.round(n * each)} ⭐ Score`]; });
  if (kid) opts.push([3, "Finish every study session and do it carefully: sessions are 60 of your ⭐ Score"]);
  const best = opts.sort((a, b) => b[0] - a[0])[0];
  if (!parts.length && !best) return "";
  return `<details class="pt-held"><summary>🌱 ${mine ? "What held me back" : "What held them back"}</summary>
    ${parts.length ? `<ul>${parts.map(p => `<li>${safe(p)}</li>`).join("")}</ul>` : ""}
    ${best ? `<p class="pt-tip">💡 ${safe(best[1])}${goal ? ` ${safe(goal)}!` : "!"}</p>` : ""}</details>`;
}
function leaderTap(ds) {
  const parent = isParentDevice(), key = id => `${data.points.week}|${id}`;
  if (ds.halledit || ds.hallsave || "hallcancel" in ds) return hallTap(ds);   // 🏆
  if ("ptcancel" in ds) { ptEdit = null; return render(); }
  // (🎁 only the ⭐ Shining Star, and only after Friday 6 PM)
  const notYet = `⭐ The Shining Star is announced on ${starWhenText()}. Keep going! 💪`, wkey = id => `${starWeek()}|${id}`;
  if ("wantlock" in ds) return toast(notYet, 3000);
  if (ds.want) {
    if (ds.want !== me && !parent) return;
    if (!stars().includes(ds.want)) return toast(notYet, 3000);
    ptEdit = { id: ds.want, kind: "want" }; return render();
  }
  if (ds.wantsave || ds.wantpick) {
    const id = ds.wantpick ? me : ds.wantsave, text = (ds.wantpick || $("wantText").value).trim().slice(0, 40), old = data.points.want[wkey(id)];
    if (id !== me && !parent) return;
    if (!stars().includes(id)) { ptEdit = null; render(); return toast(notYet, 3000); }
    if (!text) delete data.points.want[wkey(id)];
    else data.points.want[wkey(id)] = { text, ok: parent, by: me };   // (set by a parent = approved; one's own wish waits for a parent's ✅)
    hallSave(starWeek(), id, text);   // 🏆 the gift in the Hall of Stars too
    ptEdit = null; keepNow();
    // 💌 To ALL the parents, right away (only parents see "school" news)
    if (text && id === me && (!old || old.text !== text)) {
      addNews([newsItem("school", `💌 You received a message from ${userById(me).name}: ⭐ I'm this week's Shining Star! My gift: ${text}`, "🎁 the star's gift", me)]);
      toast(`🎁 ${text}! Your parents got your message 💌`, 3000, colorsOf(userById(me)).color);
    }
    return;
  }
  if (ds.wantok && parent) { const w = data.points.want[wkey(ds.wantok)]; if (w) { data.points.want[wkey(ds.wantok)] = { ...w, ok: true }; ptEdit = null; keepNow(); toast("✅ Approved"); } return; }
  if (ds.ptmore) { if (ptMore.has(ds.ptmore)) ptMore.delete(ds.ptmore); else ptMore.add(ds.ptmore); return render(); }   // (🎨 v301 Show more / less)
  if (ds.ptnote && parent) { ptEdit = { id: ds.ptnote, kind: "note" }; return render(); }
  if (ds.notesave && parent) {
    const id = ds.notesave, text = $("noteText").value.trim().slice(0, 80);
    if (!text) delete data.points.notes[key(id)];
    else data.points.notes[key(id)] = { text, by: me, at: new Date().toISOString() };
    ptEdit = null; keepNow();
    if (text) { addNews([newsItem("school", `💬 a note for ${userById(id).name}: ${text}`, "💬 a note", me)]); toast("💌 Sent!"); }
  }
}
const LEADER_KEYS = ["ptmore", "ptcancel", "want", "wantlock", "wantsave", "wantpick", "wantok", "ptnote", "notesave", "halledit", "hallsave", "hallcancel"];

// =====================================================================
//  🏆 HALL OF STARS (everyone sees it, under the leaderboard): the ⭐ of every week since 1 October 2026, newest first
//   (Monday-to-Sunday weeks, like the points: Week 1 = the week of 1 October). Each week's star, in this order:
//   data.points.hall[monday] (the known ones, a parent's ✏️ fix, or saved by itself on Friday 6 PM)
//   → the star decided on Friday (points.prizeMsg) → a past week in the history with its ⚖️ fair score → "⭐ ?" (not enough data).
//   + the gift, when they chose one. Under it: "Most stars: …".
// =====================================================================
const HALL_KNOWN = [["2026-09-28", "Jawad"], ["2026-10-05", "Mody"], ["2026-10-12", "Bana"]];   // (the first 3 stars, saved once)
let hallEdit = null;   // the week a parent is fixing
const hallUser = name => data.users.find(u => u.name.trim().toLowerCase() === String(name).trim().toLowerCase()) || null;
const hallEntry = u => ({ id: u.id, name: u.name, emoji: u.emoji || "", gift: "", by: "" });
// The known winners → saved in the hall (once: a parent's fix is never overwritten). → true when something was saved
function seedHall() {
  if (cloud.familyId !== OLD_FAMILY_UID) return false;   // (only our first family's real winners: never another family's)
  let changed = false;
  HALL_KNOWN.forEach(([wk, name]) => {
    if (data.points.hall[wk]) return;
    const u = hallUser(name);
    data.points.hall[wk] = u ? { ...hallEntry(u), by: "known" } : { id: "", name, emoji: "", gift: "", by: "known" };
    changed = true;
  });
  return changed;
}
// ⭐ Saved by itself when the star is decided (Friday 6 PM), and the 🎁 gift when they choose it
function hallSave(week, id, gift) {
  if (!exists(id)) return;
  const old = data.points.hall[week];
  if (old && old.by === "parent" && old.id !== id) return;   // (a parent's fix wins)
  data.points.hall[week] = { ...hallEntry(userById(id)), gift: gift !== undefined ? gift : (old && old.id === id ? old.gift : ""), by: old && old.by === "parent" ? "parent" : "auto" };
}
function hallWeeks() {
  // 🗓️ v223: the weeks that HAVE a star (saved, announced, in the history) + this week, and the weeks in
  //    between when they're a whole number of weeks apart. (Before: every 7 days from the first saved week only, so after the week
  //    start moved from Monday to Saturday the Saturday weeks never matched and their stars showed "⭐ ?".)
  const have = [...Object.keys(data.points.hall || {}), ...Object.entries(data.points.prizeMsg || {}).filter(([, r]) => r && r.star).map(([w]) => w),
    ...data.points.history.filter(x => x.fair != null && x.winners && x.winners.length).map(x => x.week)]
    .filter(w => isYmd(w) && w <= data.points.week);
  if (!have.length && isYmd(data.points.since)) have.push(pointsWeekOf(fromYmd(data.points.since)));
  const list = [...new Set([...have, data.points.week])].sort(), out = [];
  list.forEach((w, i) => {
    out.push(w);
    const next = list[i + 1];
    if (!next) return;
    const gap = Math.round((fromYmd(next) - fromYmd(w)) / 864e5);
    if (gap % 7 === 0) for (let d = 7; d < gap; d += 7) out.push(addDaysYmd(w, d));   // (a week nobody won: "⭐ ?")
  });
  return out;   // (oldest first: Week 1, Week 2 …)
}
// That week's star: { name, emoji, id?, gift? } or null ("⭐ ?"). (👨‍👩‍👧 an older parent star isn't shown: "⭐ ?")
function hallStar(week) {
  const st = hallStarAny(week);
  return st && st.id && isParentId(st.id) ? null : st;
}
function hallStarAny(week) {
  const h = data.points.hall[week];
  if (h) { const u = h.id && exists(h.id) ? userById(h.id) : null; return { id: h.id, name: u ? u.name : h.name, emoji: u ? u.emoji : h.emoji, gift: h.gift || ((data.points.want[`${week}|${h.id}`] || {}).text || "") }; }
  const r = data.points.prizeMsg[week], id = r && r.star && r.star.split(",").find(exists);
  if (id) return { id, name: userById(id).name, emoji: userById(id).emoji, gift: (data.points.want[`${week}|${id}`] || {}).text || "" };
  const past = data.points.history.find(x => x.week === week && x.fair != null && x.winners.length);   // (only weeks decided by the ⚖️ fair score)
  if (past) { const w = past.winners[0]; return { id: w.id, name: exists(w.id) ? userById(w.id).name : w.name, emoji: w.emoji, gift: "" }; }
  const known = HALL_KNOWN.find(([w]) => w === week);   // (the first 3 stars, before they're saved)
  if (known) { const u = hallUser(known[1]); return { id: u ? u.id : "", name: u ? u.name : known[1], emoji: u ? u.emoji : "", gift: "" }; }
  return null;
}
function hallWeekRange(week) {   // ("28 Sep–4 Oct" for any week; weekRange() is this week's)
  const a = fromYmd(week), b = fromYmd(week); b.setDate(b.getDate() + 6);
  return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${MONTHS[b.getMonth()]}` : `${a.getDate()} ${MONTHS[a.getMonth()]}–${b.getDate()} ${MONTHS[b.getMonth()]}`;
}
function hallHtml() {
  const weeks = hallWeeks(), parent = isParentDevice(), count = {};
  const rows = weeks.map((wk, i) => {
    const now = wk === data.points.week, st = hallStar(wk);
    if (st && !(now && !starDecided())) count[st.name] = (count[st.name] || 0) + 1;
    const who = now && !starDecided() && !data.points.hall[wk] ? `⭐ <small>announced ${safe(starWhenText())}</small>` : st ? `⭐ ${st.id && exists(st.id) ? faceHtml(userById(st.id), "confetti") + " " : ""}${safe(st.name)}` : "⭐ ?";
    const gift = st && st.gift ? ` · 🎁 Gift: ${safe(st.gift)}` : "";
    const edit = parent && !now ? `<button class="linkbtn hall-edit" data-halledit="${wk}" aria-label="Set the star of week ${i + 1}">✏️ Edit</button>` : "";
    const form = hallEdit === wk ? `<div class="pt-form hall-form"><label class="small" for="hallWho">⭐ The star of Week ${i + 1}</label>
        <select id="hallWho"><option value="">⭐ ? (not known)</option>${scoredUsers().map(u => `<option value="${safe(u.id)}" ${st && st.id === u.id ? "selected" : ""}>${safe(u.name)}</option>`).join("")}</select>
        <label class="small" for="hallGift">🎁 Gift (optional)</label><input type="text" id="hallGift" maxlength="40" value="${safe((st && st.gift) || "")}" placeholder="🍦 Ice cream">
        <div class="btnrow"><button class="primary" data-hallsave="${wk}">💾 Save</button><button data-hallcancel>Cancel</button></div></div>` : "";
    return `<li><div class="hall-row"><span class="hall-week"><b>Week ${i + 1}</b> · ${hallWeekRange(wk)}</span><span class="hall-who">${who}${gift}</span>${edit}</div>${form}</li>`;
  }).reverse();
  const most = Object.entries(count).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return `<h2>🏆 Hall of Stars</h2><ul class="hall-list">${rows.join("")}</ul>
    ${most.length ? `<p class="hall-most"><b>Most stars:</b> ${most.map(([n, c]) => `${safe(n)} ${c}`).join(" · ")}</p>` : ""}`;
}
function hallTap(ds) {
  if (!isParentDevice()) return;
  if (ds.halledit) { hallEdit = hallEdit === ds.halledit ? null : ds.halledit; return render(); }
  if ("hallcancel" in ds) { hallEdit = null; return render(); }
  if (ds.hallsave) {
    const wk = ds.hallsave, id = $("hallWho").value, gift = $("hallGift").value.trim().slice(0, 40);
    if (id && exists(id)) data.points.hall[wk] = { ...hallEntry(userById(id)), gift, by: "parent" };
    else delete data.points.hall[wk];   // (⭐ ? : back to what the app works out)
    hallEdit = null;
    keepNow();
    toast("🏆 Saved", 2000);
  }
}

// ---------- Points screen ----------
const ptMore = new Set();   // (🎨 v301: kids whose "Show more" is open)
function drawPoints() {
  // 🎨 v233 (Broo2a's picture): a kid sees "My Stars" first (today's ⭐, beat yourself, today's habits, the Shining Star), the leaderboard below
  const mine = !isParentDevice() && !isParentId(me) && exists(me);
  $("ptsTitle").textContent = mine ? "My Stars" : "🏆 Points this week";
  $("scr-points").classList.toggle("ms-on", mine);
  $("ptsMine").innerHTML = mine ? myStarsHtml(me) : "";
  $("ptsHabits").innerHTML = mine ? myHabitsHtml(me) : "";   // 🌱 v252: habits go under the score
  const totals = pointsByUser(), acts = activityPointsByUser(), star = stars(), from = data.points.week, to = weekEnd();
  $("ptsWeek").textContent = `${weekLabel(data.points.week)} · a new week every ${DAYS[(starTime().day + 1) % 7]}`;   // (v257: one short line)
  // ⭐ The order and the bar: the OVERALL score (see SCORE); the old points stay in ✅ · ⭐ · 🧩
  const fi = fairInfo(), fair = Object.fromEntries(Object.entries(fi).map(([id, x]) => [id, x.fair]));
  const sorted = fairOrder(fair);
  const medals = ["🥇", "🥈", "🥉"];
  // 🎭 v257 (Broo2a): the kid's own character, feeling how the score is going (⭐ star = confetti · 80%+ proud · 50%+ happy · some = think · none yet = wave)
  const ptFeelPic = (u, sc, mx, isStar) => { const r = mx ? sc / mx : 0;
    const pic = charPic(u, isStar ? "confetti" : r >= .8 ? "proud" : r >= .5 ? "happy" : r > 0 ? "think" : "wave");
    return pic ? `<img class="pt-feel" src="${pic}" alt="">` : letterFace(u); };
  $("ptsList").innerHTML = sorted.map((u, rank) => {   // (a tie: whoever reached it first is higher)
    const c = colorsOf(u), max = plannedCount(u.id) * POINTS_EACH, pct = fair[u.id];
    const kinds = pointKinds(u.id, from, to, acts[u.id]);
    // 🎨 v301 (Broo2a's picture 10 Dec): a clean card — face + name + Spark, big score + ring, 3 small boxes (Study · Worksheets · Ticks),
    // the details behind a green "Show more", then "Write a note" and "What held them back" as white buttons
    const sc = fi[u.id], isStar = star.includes(u.id), L = hasSpark(u.id) ? levelOf(lifetimePoints(u.id)) : 0;
    const part = (k, ic, label, col) => { const on = sc.has && sc.has[k], v = on ? Math.min(100, k === "extra" ? sc.extraPct || 0 : sc[k] || 0) : 0;
      return `<div class="pt9-box"><span class="pt9-bic">${ico3d(ic, "pt9-bimg")}</span><small>${label}</small><b>${on ? v + "%" : "–"}</b><span class="pt9-bbar"><i style="width:${v}%;background:${col}"></i></span></div>`; };
    const more = ptMore.has(u.id);
    return `<div class="pt-row pt9${isStar ? " is-star" : ""}" style="--soft:${c.soft};--ink:${c.ink};--c:${c.color}">
      <div class="pt9-card">
        <span class="pt9-rank">${pct > 0 && rank < 3 ? medals[rank] + " " : ""}${ordinal(rank + 1)}</span>
        <div class="pt9-who"><div class="pt9-face">${ptFeelPic(u, pct, sc.max, isStar)}${starBadge(u.id)}</div>
          <div class="pt9-nm"><b>${safe(u.name)}</b>${L ? `<button class="pt9-spark" data-buhist="${safe(u.id)}">🚀 Spark Lv ${L}</button>` : ""}${isStar ? `<span class="star-label">Shining Star of the Week!</span>` : ""}</div></div>
        <div class="pt9-score"><div><small>⭐ Score</small><p aria-label="Score ${pct} of ${sc.max}"><b>${pct}</b> / ${sc.max}</p>${wantChipHtml(u.id, isStar)}</div>
          <span class="pt9-ring" style="--p:${sc.max ? Math.round(pct / sc.max * 100) : 0}" aria-hidden="true"></span></div>
        ${ptEdit && ptEdit.id === u.id && ptEdit.kind === "want" ? wantFormHtml(u.id) : ""}
      </div>
      <div class="pt9-boxes">${part("study", "c-book", "Study", "#f2a93b")}${part("extra", "c-plus", "Worksheets", "#8fbf6a")}${part("ticks", "c-check", "Events", "#7fa7d8")}</div>
      <button class="pt9-more-btn" data-ptmore="${safe(u.id)}" aria-expanded="${more}">${more ? "⌃ Show less" : "⌄ Show more"}</button>
      ${more ? `<div class="pt9-more">${subBarsHtml(sc)}
        <button class="pill small sd-open" data-sdopen="${safe(u.id)}">📈 ${sdOpen === u.id ? "Hide the day graph" : "Score through the day"}</button>
        <div class="pt-kinds">${kindsText(kinds)} <small>· ${plWord(totals[u.id], "point")}</small></div>
        <div class="pt-sub">${max ? `${acts[u.id] / POINTS_EACH} of ${max / POINTS_EACH} activities done` : "No planned activities yet"}</div>
        ${noteHtml(u.id, rank, fi, sorted)}</div>` : ""}
      ${isParentDevice() && u.id !== me ? `<button class="pt9-wbtn" data-ptnote="${safe(u.id)}">✏️ ${weekItem("notes", u.id) ? "Change the note" : "Write a note"}</button>` : ""}
      ${ptEdit && ptEdit.id === u.id && ptEdit.kind === "note" ? ptNoteFormHtml(u.id) : ""}
      ${isStar ? "" : heldBackHtml(u.id, fi, sorted)}
      ${buHist === u.id ? levelHistoryHtml(u.id) : ""}
      </div>${sdOpen === u.id ? `<div class="pt-graph">${dayGraphHtml(u, c.color)}</div>` : ""}`;
  }).join("") + funLineHtml(fair);
  $("ptsHall").innerHTML = hallHtml();   // 🏆 every week's ⭐
  $("ptsRiddles").innerHTML = isParentDevice() ? "" : riddleBoardHtml();   // 🧩 the family riddle board (kids only)
  maybeMakeRiddles();
  // 🎁 My prizes (a parent's; parents have no habits card any more)
  $("ptsParents").innerHTML = isParentId(me) && !isKidDevice() ? prizesListHtml(me) : "";
  // (👨‍👩‍👧 an older week a parent won stays in the history data, but isn't shown)
  const h = data.points.history.map(w => ({ ...w, winners: w.winners.filter(x => !isParentId(x.id)) })).filter(w => w.winners.length);
  $("ptsHistory").innerHTML = h.length ? h.map(w => `<div class="hist-row"><span>${weekLabel(w.week)}</span>
      <b>🌟 ${w.winners.map(x => `${exists(x.id) ? faceHtml(userById(x.id), "confetti") + " " : ""}${safe(x.name)}`).join(" & ")}${w.fair != null ? ` · ⭐ Score ${w.fair} / ${w.max != null ? w.max : 100}` : ""} · ${plWord(w.points, "point")}</b>${
      w.winners.some(x => x.kinds) ? `<small class="hist-kinds">${w.winners.filter(x => x.kinds).map(x => `${w.winners.length > 1 ? safe(x.name) + ": " : ""}${kindsText(x.kinds)}`).join(" · ")}</small>` : ""}</div>`).join("")
    : `<p class="empty">No past weeks yet. The first star is chosen on ${safe(starWhenText())}!</p>`;
}

// ⭐ points on one day (activity ticks + habits, homework, …): the same ⭐ points as the week, never the 🎯 score
const dayStarPts = (id, ds) => tickLog().filter(t => t.user === id && t.date === ds).length * POINTS_EACH + bonusPoints(id, ds, addDaysYmd(ds, 1));
function myStarsHtml(id) {
  // 📅 v257 (Broo2a point 36): the same Saturday–Friday points week as the home chart (days still to come: faded)
  const u = userById(id), today = todayYmd(), days = weekDates();
  const pts = days.map(d => d > today ? 0 : dayStarPts(id, d)), now = dayStarPts(id, today), yest = dayStarPts(id, addDaysYmd(today, -1));
  const best = Math.max(0, ...days.map((d, i) => d < today ? pts[i] : 0));
  const goal = Math.max(10, best, now), pct = Math.round(now / goal * 100), on = Math.round(now / goal * 10);
  const head = !now ? "No stars yet today. Let's start!" : now > best ? `${plWord(now, "star")} today! Your best this week` : `${plWord(now, "star")} today!`;
  const sub = now > yest ? (yest ? `Beat yesterday (${yest})!` : "Great start!") : !yest ? "Tick something to get your first star!" : `${yest + 1 - now} more to beat yesterday (${yest})`;
  const hi = Math.max(1, ...pts), wd = d => DAYS[weekdayOf(d)].charAt(0);
  const bars = days.map((d, i) => `<div class="ms-bar${d === today ? " now" : ""}${d > today ? " later" : ""}"><b>${d > today ? "" : pts[i]}</b><i style="height:${Math.max(8, Math.round(pts[i] / hi * 100))}%"></i><small>${wd(d)}</small></div>`).join("");
  const star = stars(), fi = fairInfo(), lead = fairOrder(Object.fromEntries(Object.entries(fi).map(([k, x]) => [k, x.fair])))[0];
  const starTxt = star.length ? `${star.map(k => safe(userById(k).name)).join(" & ")} ${star.length > 1 ? "are" : "is"} the Shining Star!`
    : lead && fi[lead.id].fair > 0 ? `Leading now: ${safe(lead.name)} · 🎯 Score ${fi[lead.id].fair}` : "Who will it be this week?";
  const starPic = charPic(star.length ? userById(star[0]) : lead || u, "confetti") || charPic(u, "jump");
  const mc = colorsOf(u);   // 🎨 v298 (Broo2a): the kid page in the kid's own colour, as colourful as the parent's cards
  return `<div class="ms3 ms-col" style="--soft:${mc.soft};--ink:${mc.ink};--c:${mc.color}"><div class="ms-title"><h2>My Stars</h2><small>${safe(u.name)} · points and habits</small></div>
    <div class="ms-buddy">${charPic(u, now > best ? "proud" : "happy") ? `<img src="${charPic(u, now > best ? "proud" : "happy")}" alt="">` : `<span class="ms-e">${letterFace(u)}</span>`}
      <p><b>${head}</b><small>Beat yourself, not anyone else</small></p></div>
    <div class="ms-today"><div class="ms-ring" style="--p:${pct}"><b>${now}<small>of ${goal}</small></b></div>
      <div><h3>Today</h3><div class="ms-stars" aria-label="${now} of ${goal} stars">${"★".repeat(on)}<span>${"★".repeat(10 - on)}</span></div><p>${sub}</p></div></div>
    <div class="ms-week"><div class="ms-wh"><h3>This week</h3><span>${DAYS[weekdayOf(days[0])].slice(0, 3)} – ${DAYS[weekdayOf(days[6])].slice(0, 3)}</span></div><div class="ms-bars">${bars}</div><p class="ms-what">★ Stars each day · beat yourself, not anyone else</p></div>
    ${(sc => sc ? `<div class="ms-score">🎯 <span><b>My score this week: ${sc.overall} / ${sc.max || 100}</b><small>A different number from stars: it comes from study sessions, extra work and ticks</small></span></div>` : "")(scoredUsers().some(x => x.id === id) ? scoreOf(id) : null)}
    <div class="ms-shine">${starPic ? `<img src="${starPic}" alt="">` : "🌟"}<span><b>Shining Star of the week</b><small>${starTxt}</small></span><i aria-hidden="true">★</i></div>
  </div>`;
}

// 🌱 v252 (Broo2a): a kid's habits for today, shown BELOW the score list on the leaderboard page (score up, habits down)
function myHabitsHtml(id) {
  const today = todayYmd();
  habitDay = weekIndex();
  const hs = habitsFor(id), mark = h => data.habitMarks[habitKey(today, h.id, id)];
  const habits = hs.map(h => { const v = mark(h), full = habitDone(h, v), multi = h.kind === "prayers" || h.kind === "water";
    const n = h.kind === "prayers" ? (Array.isArray(v) ? v.filter(Boolean).length : 0) : (v || 0), of = h.kind === "prayers" ? PRAYERS.length : WATER_DROPS;
    return `<div class="ms-hab${full ? " on" : ""}"><span class="ms-hico ${habitClay(h) ? "ms-clay" : ""}">${habitClay(h) ? ico3d(habitClay(h)) : safe(h.emoji)}</span><span class="ms-htxt"><b>${safe(h.name)}</b><small>${full ? "Done today" : multi ? `${n} of ${of} today` : "Not yet"}</small></span>
      ${multi ? `<span class="ms-tick${full ? " on" : ""}" aria-hidden="true">${full ? "✓" : ""}</span>`
        : `<button class="ms-tick${full ? " on" : ""}" data-hb="${safe(id)}|${safe(h.id)}|0" aria-pressed="${full}" aria-label="${safe(h.name)}">${full ? "✓" : ""}</button>`}</div>`; }).join("");
  const hc = colorsOf(userById(id));
  return habits ? `<div class="ms3 ms-habbox ms-col" style="--soft:${hc.soft};--ink:${hc.ink};--c:${hc.color}"><h3 class="ms-h">Today's habits</h3><div class="ms-habs">${habits}</div></div>` : "";
}

// ("🎉 Jawad beat Bro2a this week!" was removed: parents aren't scored any more)
const funLineHtml = () => "";

// ---------- The last 7 days (today and the 6 days before) ----------
function tomorrow() { const t = new Date(); return ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1)); }
function lastSevenDays() {
  const now = new Date();
  return [6, 5, 4, 3, 2, 1, 0].map(back => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back));
}
// For each person: points, how many activities they finished, and how many were planned in the last 7 days.
// "Planned" counts each day's activities from the plan (only days since ticks started being kept).
function lastWeekStats() {
  const dates = lastSevenDays().filter(dt => ymd(dt) >= data.points.since);
  const inRange = new Set(dates.map(ymd));
  const ticks = tickLog().filter(t => inRange.has(t.date));
  const real = hasPlan();
  return scoredUsers().map(u => {   // (👨‍👩‍👧 kids only)
    const done = ticks.filter(t => t.user === u.id).length;
    // (📅 each date's own planned items)
    const planned = (real ? dates.reduce((sum, dt) => sum + planDay(ymd(dt)).items.filter(it => it.users.includes(u.id)).length, 0) : 0)
      + dates.reduce((sum, dt) => sum + pactTicksOn(u.id, ymd(dt)), 0);   // (👨‍👩‍👧 + a parent's ➕ My activity ones)
    const from = ymd(lastSevenDays()[0]), to = tomorrow();
    const kinds = pointKinds(u.id, from, to, done * POINTS_EACH);
    return { user: u, done, points: kinds.tasks + kinds.habits + kinds.fun, kinds, planned: Math.max(planned, done) };
  });
}

// ---------- The first page (only for a moment while the app opens: no "Who are you?" any more) · achievements · today's date ----------
function drawStart() {

  // 3. Last week's achievements. The Shining Star = most points in these 7 days (a tie = more than one star).
  const week = lastSevenDays(), short = dt => `${dt.getDate()} ${MONTHS[dt.getMonth()]}`;
  $("achRange").textContent = `The last 7 days: ${short(week[0])} – ${short(week[6])}`;
  const stats = lastWeekStats(), best = Math.max(0, ...stats.map(s => s.points));
  $("achList").innerHTML = !best ? `<div class="ach-empty">Finish activities to earn stars! ⭐</div>`
    : `<div class="ach-grid">${stats.map(s => {
        const c = colorsOf(s.user), star = s.points === best;
        return `<div class="ach" style="--soft:${c.soft};--ink:${c.ink};--c:${c.color}">
          <div class="face">${safe(s.user.emoji)}${star ? `<span class="star-badge" aria-label="Shining Star">🌟</span>` : ""}</div>
          <div class="ach-name">${safe(s.user.name)}</div>
          <div class="ach-pts">${s.points} <small>points</small></div>
          <div class="ach-kinds">${kindsText(s.kinds)}</div>
          <div class="ach-done">${s.planned ? `${s.done} of ${s.planned} done` : `${s.done} done`}</div>
          ${star ? `<span class="star-label">Shining Star!</span>` : ""}</div>`;
      }).join("")}</div>`;

  // 4. Today's date, e.g. "Tuesday, 6 October 2026"
  const t = new Date();
  $("todayDate").textContent = `${DAYS[todayIndex()]}, ${t.getDate()} ${t.toLocaleDateString("en-GB", { month: "long" })} ${t.getFullYear()}`;
}

// ---------- Home: big buttons ----------
function drawHome() {
  const u = userById(me), c = colorsOf(u);
  $("homeFace").innerHTML = faceHtml(u) + starBadge(me);   // (👨‍👩‍👧 a parent: their photo, or emoji)
  $("homeFace").style.cssText = `--soft:${c.soft}`;
  $("homeHello").textContent = `Hi ${u.name}!`;
  // 📅 Today, big: "Thursday" / "22 October 2026" (Dubai time; a bit smaller on a kid's home)
  const dn = new Date(), dz = o => dn.toLocaleDateString("en-GB", { timeZone: "Asia/Dubai", ...o });
  $("homeDate").className = "home-date" + (isParentDevice() ? "" : " kid");
  // 🫧 v159: the date in the middle, in the puffy banner: "Thursday" (pink) · "5 November" (purple) · a soft pill
  $("homeDate").className += " puff-banner pb-home";
  $("homeSay").innerHTML = "";   // (💬 v238 a parent's own line sits in the hero card now)
  $("scr-home").classList.toggle("p-home3", isParentDevice());
  if (isParentDevice()) {   // 🌈 v233 (Broo2a's picture): a white date card with the ADROS badge · my character waving, big
    $("homeDate").className = "home-date hd3";
    $("homeDate").className = "home-date ph5";   // 🌈 v238 Broo2a's own design: the hero card (date · Hi · my line · ADROS)
    $("homeDate").innerHTML = homeHeroHtml(u) + skCardsHtml(u.id, kidsList());   // (📚 v338 a subject skipped for 2 weeks)
    skParentTick();
    if (charPic(u)) $("homeFace").innerHTML = `<img class="hello-char" src="${charPic(u, "wave")}" alt="">` + starBadge(me);
  } else { $("homeDate").className = "home-date kh6-off"; $("homeDate").innerHTML = ""; }   // 🌈 v239 a kid: the date is in the hero card now
  const myPoints = pointsByUser()[me], myFair = scoreText(scoreOf(me));
  $("homePoints").textContent = (stars().includes(me) ? `🌟 Shining Star of the Week · 🎯 Score ${myFair} · ${plWord(myPoints, "point")}` : `🎯 Score ${myFair} · ⭐ ${plWord(myPoints, "point")} this week`)
    + ` · ${kindsText(weekKinds(me))}`;
  const isDad = isParentId(me), parent = isParentDevice();
  $("backupPill").hidden = true;   // (v155: 💾 Backup is only in the home list → Settings, one place)
  // 🌱 The hello: my buddy in its level ring (when Buddy levels is on and I picked one)
  const buddy = hasSpark(me) && u.buddy;   // (✨ kids only)
  $("homeFace").classList.toggle("has-buddy", !!buddy);
  if (buddy) {
    const p = lifetimePoints(me), L = levelOf(p), pct = levelPct(p);
    $("homeFace").innerHTML = `<span class="bu-ring bu-hello" role="img" aria-label="Level ${L}, ${pct}% to level ${L + 1}" style="--c:${c.color}">${buddyRingSvg(pct)}
      <span class="bu-in">${faceAvatar(u) ? `<img class="bu-av" src="${avatarSrc(u.avatar)}" alt="">` : `<span class="e">${buddyFace(me, L)}</span>`}<b>Lv ${L}</b></span>${starBadge(me)}</span><small class="bu-under">${pct}% to Lv ${L + 1}</small>`;
  }
  // (🧒 a kid's numbers are in 📊 My week; 👨‍👩‍👧 a parent has no points or score any more)
  $("homePoints").hidden = !parent || isParentId(me);
  $("scr-home").classList.toggle("kid-home", !parent);
  if (typeof refreshAiFree === "function") refreshAiFree();   // 🎁 v310 the free worksheets left (asks the server, at most every 5 minutes)
  if (!parent) return drawKidHome(u);   // 🧒 a kid's home: super simple (see KIDS' HOME)
  // 👨‍👩‍👧 A PARENT'S HOME (simple): the hello and date · 🔔 "Needs you" (only when something does) · one card per kid ·
  // one clear list in groups (Plan the week · The kids · Family · Settings: see familyRowHtml).
  $("homeNote").hidden = true;
  $("homeBig").hidden = false;
  $("homeBig").className = "p-home";
  $("homeBig").innerHTML = homeNeedsHtml() + aiFreeCardHtml() + `<div class="kid-cards kr5-list">${kidsList().map(kidRowHtml).join("")}</div>${kidsList().length ? "" : kidSetupHtml()}`
    + homeWeekHtml() + familyRowHtml();   // (🔔 v274 Broo2a: Needs you right under the hello, before the kids)
  $("homeMenu").hidden = true;   // (v155: no ☰ More / ✏️ Add menus on a parent's home: everything is in the list above)
  $("homeMenu").innerHTML = "";
  $("homeHabits").innerHTML = "";
  $("homeCal").innerHTML = "";
  if (!isParentDevice()) maybeMakeRiddles();   // (🧩 riddles: kids only, never made on a parent's device)
  else { maybeMakeWeekReviews(); maybeMakePreviews(); maybeMakeRevisions(); maybeTellGaps(); maybeTellEvents(); }   // (📰 v179 week reviews; 📖📝📋 v191 previews, test revisions, missing topics)
  maybeShowTour();
  maybeShowSetup();   // ✨ a parent, the first time: "Make the app yours"
}
// 🧒 v227 "Choose your character" (from the kid's home when no character is picked yet): opens my settings at the character list
document.addEventListener("click", e => {
  if (!e.target.closest("[data-pickchar]") || !exists(me)) return;
  openProfile(me);
  if (!canEditProfile(me)) return;
  meEdit = false; avTone = null; render();   // (v279: the character list is on the Me page itself, folded: open it)
  setTimeout(() => { const p = $("avPick"); if (!p) return; const g = p.closest("details"); if (g) g.open = true; p.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
});
// ⬅️ v305 (Broo2a): one Back on My settings pages (Birthday, Name and colour …): the top bar's Back does what the page's own
// "← Back" did (back to the menu), and that second button is hidden (CSS .mp9-back)
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("#scr-me [data-navback]"); if (!b) return;
  const own = document.querySelector("#scr-me .mp9-back"); if (!own) return;
  e.stopImmediatePropagation(); own.click();
});
