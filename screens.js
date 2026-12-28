// This prototype's own behavior. Made-up people only. No AI: the suggestions follow the simple
// rules in findings(), worked out from whatever the tester enters.

// ---- What work takes, in plain words ----
const GIFTS = {
  lead: "setting direction",
  teach: "teaching and explaining",
  care: "caring for people",
  connect: "meeting and connecting people",
  organize: "organizing and planning",
  create: "making and designing things",
  fix: "fixing and running equipment",
};
const DUTIES = [
  ["service", "Sundays", "Planning the Sunday service", "organize", "The plan is final by Wednesday and everyone on it knows their part."],
  ["preach", "Sundays", "Preaching", "teach", "The preaching calendar is set a season ahead, guests included."],
  ["music", "Sundays", "Music and the worship team", "create", "The team is booked and has the songs a week ahead."],
  ["sound", "Sundays", "Sound, screens and livestream", "fix", "Everything is tested before people arrive, with a trained backup."],
  ["recruit", "Volunteers", "Recruiting volunteers", "connect", "Every ministry has enough people that nobody serves every week."],
  ["schedule", "Volunteers", "Scheduling volunteers", "organize", "The schedule goes out a month ahead and gaps are filled by Thursday."],
  ["kids", "People", "Kids ministry", "care", "Every room is safely staffed and parents know what was taught."],
  ["youth", "People", "Youth ministry", "teach", "Students know their leaders, and parents know the calendar."],
  ["groups", "People", "Small groups", "connect", "Anyone who asks for a group is in one within two weeks."],
  ["visitors", "People", "Following up with new visitors", "connect", "Every new visitor hears from a person within 48 hours."],
  ["care", "People", "Hospital visits and pastoral care", "care", "Nobody in crisis waits more than a day to hear from the church."],
  ["budget", "Behind the scenes", "Budget and bills", "organize", "Bills are paid on time and leaders see the numbers every month."],
  ["building", "Behind the scenes", "Building and repairs", "fix", "Problems are logged in one place and safety issues fixed that week."],
  ["comms", "Behind the scenes", "Newsletter, website and social media", "create", "One calendar shows what goes out, and when."],
  ["events", "Behind the scenes", "Running church events", "organize", "Each event has a date, a budget and a lead six weeks out."],
  ["priorities", "Leading the staff", "Setting staff priorities", "lead", "Everyone can name this season's top three priorities."],
  ["support", "Leading the staff", "Day-to-day help for staff", "lead", "Staff get an answer within a day without waiting for the lead pastor."],
];
const newDuties = () => DUTIES.map(([id, area, name, gift, good]) => ({ id, area, name, gift, good, owner: "" }));

const db = { church: "", people: [], duties: newDuties(), decisions: {}, pick: "", iv: null };
const cameBack = Proto.data(db);

// ---- Small helpers ----
const $id = (x) => document.getElementById(x);
const h = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const uid = () => `x${Date.now()}${Math.floor(Math.random() * 1000)}`;
const person = (id) => db.people.find((p) => p.id === id);
const leader = () => db.people.find((p) => !p.boss);
const isYou = (p) => p === leader();
const answered = () => db.people.filter((p) => p.answers);
const active = () => db.duties.filter((d) => d.owner !== "na");
const short = (p) => {
  const first = p.name.split(" ")[0];
  return db.people.some((o) => o !== p && o.name.split(" ")[0] === first) ? p.name : first;
};
const who = (p, start = false) => (isYou(p) ? (start ? "You" : "you") : short(p));
const verb = (p, you, they) => (isYou(p) ? you : they);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const listOf = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const things = (n) => (n === 1 ? "1 thing" : `${n} things`);
const claims = (d) => answered().filter((p) => p.answers.owns.includes(d.id));
const options = (list, chosen, extra = "") => extra + list.map((p) =>
  `<option value="${h(p.id)}"${p.id === chosen ? " selected" : ""}>${h(p.name)}${isYou(p) ? " (you)" : ""}</option>`).join("");

// ---- Working out the results ----
// Who owns it when the leader and the staff agree. Anything else is a finding or still waiting.
function agreedOwner(d) {
  const c = claims(d), said = person(d.owner);
  if (said && c.length === 1 && c[0] === said) return said;
  return null;
}
function finalOwner(d) {
  const made = db.decisions[d.id];
  if (made?.to) return person(made.to) ?? null;
  return agreedOwner(d);
}
function findings() {
  const load = new Map(db.people.map((p) => [p, 0]));
  active().forEach((d) => { const o = agreedOwner(d); if (o) load.set(o, load.get(o) + 1); });
  const settled = new Map(load); // what people own today; load also counts suggestions made below
  // The leader comes last: this is meant to take work off them.
  const lightest = (list) => [...list].sort((a, b) => isYou(a) - isYou(b) || load.get(a) - load.get(b))[0];
  const likes = (p, d) => d.gift && p.answers?.likes.includes(d.gift);
  const drained = (p, d) => d.gift && p.answers?.drains.includes(d.gift);
  const everyone = answered(), allIn = everyone.length === db.people.length;
  const out = [], waiting = [];

  for (const d of active()) {
    const c = claims(d), said = person(d.owner);
    let kind, why, first;
    if (!c.length) {
      if (said && !said.answers) { waiting.push({ d, p: said }); continue; }
      kind = "gap"; first = [];
      why = said ? `You said ${who(said)}, but ${isYou(said) ? "you didn't list it in your own answers" : `${who(said)} didn't list it`}.`
        : d.owner === "shared" ? "You said several people share it, but nobody listed it as theirs."
        : allIn ? "You weren't sure, and nobody on staff says it's theirs."
        : "You weren't sure, and nobody has said it's theirs so far.";
    } else if (c.length > 1) {
      kind = "overlap"; first = c;
      const outside = said && !c.includes(said) ? ` You said ${who(said)}.` : "";
      why = `${cap(listOf(c.map((p) => who(p))))} ${c.length === 2 ? "both" : "all"} say ${c.some(isYou) ? "you" : "they"} own it.${outside}`;
    } else if (said !== c[0]) {
      kind = "differ"; first = [c[0], said].filter(Boolean);
      why = said ? `You said ${who(said)}, but ${who(c[0])} ${verb(c[0], "say", "says")} ${isYou(c[0]) ? "you own it" : "it's theirs"}.`
        : `${d.owner === "shared" ? "You said several people share it" : "You weren't sure"}, and ${who(c[0])} ${verb(c[0], "say you own it", "says it's theirs")}.`;
    } else if (drained(said, d)) {
      kind = "fit"; first = [];
      why = `${who(said, true)} ${verb(said, "own", "owns")} it, but ${verb(said, "say", "says")} ${GIFTS[d.gift]} drains ${verb(said, "you", "them")}.`;
    } else continue;

    const pool = everyone.filter((p) => !(kind === "fit" && p === said));
    const keen = (list) => list.filter((p) => likes(p, d) && !drained(p, d));
    const fine = (list) => list.filter((p) => !drained(p, d));
    const nearby = keen(first);
    const to = lightest(nearby.length ? nearby : keen(pool).length ? keen(pool) : fine(first).length ? fine(first) : fine(pool));
    let idea;
    if (!to) idea = "Nobody who has answered is a natural fit. Talk about it at your next staff meeting.";
    else if (likes(to, d)) {
      const n = settled.get(to);
      idea = `Give it to ${who(to)}. ${who(to, true)} ${verb(to, "say", "says")} ${GIFTS[d.gift]} gives ${verb(to, "you", "them")} energy, and ${verb(to, "you", "they")} have ${n || "no"} settled ${n === 1 ? "duty" : "duties"} today.`;
      if (isYou(to)) idea += " That adds to your own load, so ask who could take something else off you.";
    } else idea = `${isYou(to) ? "Hold it yourself" : `Ask ${who(to)} to hold it`} for now. ${d.gift ? `Nobody who has answered gets energy from ${GIFTS[d.gift]}, so` : "It isn't clear what this takes, so"} treat this as temporary.`;
    if (to) load.set(to, load.get(to) + 1);
    const talk = [...new Set([...first, said, to].filter((p) => p && !isYou(p)))];
    out.push({ d, kind, why, idea, to, talk });
  }
  return { out, waiting };
}

// ---- Menu icons ----
const ICONS = {
  team: '<path d="M10 3h4v4h-4zM3 16h5v4H3zM16 16h5v4h-5zM12 7v5M5.5 16v-4h13v4"/>',
  duties: '<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6.5h9M11 12.5h9M11 18.5h9"/>',
  results: '<path d="M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM16 16l5 5M8.5 11l2 2l3.5-4"/>',
};
document.querySelectorAll("#tabs button").forEach((b) => {
  b.querySelector("span").innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[b.dataset.go]}</svg>`;
});

// ---- Team ----
const dutyDone = () => db.duties.filter((d) => d.owner).length;
function nextStep() {
  const total = db.duties.length, done = dutyDone(), ans = answered().length, all = db.people.length;
  if (all < 2) return { text: "Add the people on your paid staff. Names and rough titles are enough.", action: "" };
  if (done < total) return { text: done ? `You've placed ${done} of ${total} duties.` : "Is everyone here? Next, say who does what. It takes a few minutes.", action: `<button class="button" data-go="duties">${done ? "Carry on with who does what" : "Next: who does what"}</button>` };
  if (ans < all) return { text: ans ? `${ans} of ${all} people have answered their questions.` : "Your part is done. Now each person answers four questions, you included.", action: ans ? '<button class="button" data-go="results">See results so far</button>' : "" };
  return { text: "Everyone has answered.", action: '<button class="button" data-go="results">See your results</button>' };
}
function box(p) {
  const n = active().filter((d) => (finalOwner(d) ?? person(d.owner)) === p).length;
  return `<div class="person" data-person="${h(p.id)}">
    <button class="person-name" data-go="role" data-id="${h(p.id)}">${h(p.name)}</button>
    <span class="muted">${h(p.role || "No title yet")}${isYou(p) ? " (you)" : ""}</span>
    <span class="person-foot"><span class="muted">Owns ${things(n)}</span>
      ${p.answers ? '<span class="done">Answered</span>' : `<button class="link" data-go="interview" data-id="${h(p.id)}">Answer questions<span class="hide"> as ${h(p.name)}</span></button>`}
      <button class="link" data-act="editPerson" data-id="${h(p.id)}">Edit<span class="hide"> ${h(p.name)}</span></button></span></div>`;
}
const under = (p) => db.people.filter((x) => x.boss === p.id);
const branch = (p) => `<li>${box(p)}${under(p).length ? `<ul>${under(p).map(branch).join("")}</ul>` : ""}</li>`;

// Boxes get as wide as the room allows. A chart that still doesn't fit scrolls sideways, starting at the leader.
const ends = (p) => under(p).reduce((n, x) => n + ends(x), 0) || 1;
let newest = null; // the person just added, so that their box is in view
function fitChart(before) {
  const chart = $id("chart").querySelector(".chart");
  if (!chart?.clientWidth || !leader()) return;
  chart.style.setProperty("--box", `${Math.max(144, Math.min(210, Math.floor(chart.clientWidth / ends(leader())) - 12))}px`);
  const wide = chart.scrollWidth > chart.clientWidth + 1;
  $id("chart").querySelector(".chart-hint").hidden = !wide;
  const middle = (id) => { const b = chart.querySelector(`[data-person="${id}"]`).getBoundingClientRect(); return chart.scrollLeft + b.left + b.width / 2 - chart.getBoundingClientRect().left - chart.clientWidth / 2; };
  chart.scrollLeft = newest && person(newest) ? middle(newest) : before ?? middle(leader().id);
  newest = null;
}
addEventListener("resize", () => fitChart());

Proto.screen("team", () => {
  if (!db.people.length) return "empty";
  const s = nextStep(), top = leader();
  $id("next-step").innerHTML = `<div class="nextstep"><p>${h(s.text)}</p>${s.action}</div>`;
  const before = $id("chart").querySelector(".chart")?.scrollLeft;
  $id("chart").innerHTML = `<h2>${h(db.church)}</h2><p class="muted chart-hint">Your chart is wider than this window. Scroll it sideways to see everyone.</p>
    <div class="chart"><ul class="tree">${branch(top)}</ul></div>`;
  setTimeout(() => fitChart(before), 0);
  const keep = $id("add-boss").value;
  $id("add-boss").innerHTML = options(db.people, person(keep) ? keep : top.id);
  return "ready";
});
Proto.act.start = ({ form }) => {
  if (!form.church.trim() || !form.name.trim()) return Proto.toast("Add your church and your name");
  db.church = form.church.trim();
  db.people = [{ id: uid(), name: form.name.trim(), role: form.role.trim(), boss: null, answers: null }];
  setTimeout(() => $id("add-name").focus(), 0);
};
Proto.act.addPerson = ({ form }) => {
  if (!form.name.trim()) return Proto.toast("Add a name");
  newest = uid();
  db.people.push({ id: newest, name: form.name.trim(), role: form.role.trim(), boss: form.boss, answers: null });
  setTimeout(() => $id("add-name").focus(), 0);
};
let editing = null;
const isUnder = (p, top) => { for (let x = p; x; x = person(x.boss)) if (x === top) return true; return false; };
Proto.act.editPerson = ({ itemId }) => {
  editing = person(itemId);
  const f = $id("edit-form");
  f.elements.name.value = editing.name;
  f.elements.role.value = editing.role;
  f.elements.boss.innerHTML = options(db.people.filter((p) => !isUnder(p, editing)), editing.boss);
  $id("edit-boss-field").hidden = $id("remove-person").hidden = isYou(editing);
  Proto.openSheet("edit-person");
};
Proto.act.savePerson = ({ form }) => {
  if (!form.name.trim()) return Proto.toast("Add a name");
  editing.name = form.name.trim();
  editing.role = form.role.trim();
  if (editing.boss && form.boss) editing.boss = form.boss;
  Proto.closeSheet();
};
Proto.act.removePerson = () => {
  const gone = editing;
  db.people.forEach((p) => { if (p.boss === gone.id) p.boss = gone.boss; });
  db.people = db.people.filter((p) => p !== gone);
  db.duties.forEach((d) => { if (d.owner === gone.id) d.owner = ""; });
  for (const k of Object.keys(db.decisions)) if (db.decisions[k].to === gone.id) delete db.decisions[k];
  Proto.closeSheet();
  Proto.toast(`${gone.name} removed`);
};
Proto.act.retry = () => Proto.setState("ready");

// ---- Who does what ----
function dutyProgress() {
  const total = db.duties.length, done = dutyDone();
  $id("duty-progress").textContent = done === total ? "All done." : `${done} of ${total} placed`;
  $id("duty-actions").innerHTML = done === total
    ? '<button class="button" data-go="team">Next: your staff answer</button>'
    : '<button class="button quiet" data-act="restUnsure">Mark the rest "Not sure"</button>';
}
Proto.screen("duties", () => {
  if (db.people.length < 2) return "empty";
  const areas = [...new Set(db.duties.map((d) => d.area))];
  $id("duty-list").innerHTML = areas.map((a) => `<h2 class="area">${h(a)}</h2><ul class="list">${db.duties.filter((d) => d.area === a).map((d) => `
    <li><label class="duty"><span>${h(d.name)}</span>
      <select data-duty="${h(d.id)}" autocomplete="off" class="${d.owner ? "" : "unset"}">
        <option value=""${d.owner ? "" : " selected"}>Choose…</option>
        ${options(db.people, d.owner)}
        <option value="unsure"${d.owner === "unsure" ? " selected" : ""}>Not sure</option>
        <option value="shared"${d.owner === "shared" ? " selected" : ""}>Several people share it</option>
        <option value="na"${d.owner === "na" ? " selected" : ""}>We don't do this</option>
      </select></label></li>`).join("")}</ul>`).join("");
  if (!$id("add-gift").options.length) $id("add-gift").innerHTML = `<option value="">Not sure</option>${Object.entries(GIFTS).map(([k, v]) => `<option value="${k}">${cap(v)}</option>`).join("")}`;
  dutyProgress();
  return "ready";
});
Proto.act.restUnsure = () => { db.duties.forEach((d) => { if (!d.owner) d.owner = "unsure"; }); };
Proto.act.addDuty = ({ form }) => {
  if (!form.name.trim()) return Proto.toast("Say what it is");
  db.duties.push({ id: uid(), area: "Your additions", name: form.name.trim(), gift: form.gift || null, good: "", owner: "" });
  Proto.toast("Added under Your additions");
};

// ---- Staff questions ----
// Plain lists, so that a reload brings half-finished answers back.
const checks = (name, items, picked) => `<div class="checks">${items.map(([v, label]) => `
  <label class="check"><input type="checkbox" data-iv="${name}" value="${h(v)}"${picked.includes(v) ? " checked" : ""}><span>${h(label)}</span></label>`).join("")}</div>`;
function step(p) {
  const boss = leader(), gifts = Object.entries(GIFTS).map(([k, v]) => [k, cap(v)]);
  const areas = [...new Set(active().map((d) => d.area))];
  return [
    { title: `Hi ${short(p)}. Four questions about your work.`, next: "Start", body: `<p>It takes about five minutes. There are no wrong answers, and this isn't a performance review.</p><p>${isYou(p) ? "Answer for yourself, as you'd want your staff to." : `${h(boss.name)} will see your answers.`}</p>` },
    { title: "Which of these do you own?", next: "Next", body: `<p>If it goes wrong, you're the one people come to. Leave out things you only help with.</p>${areas.map((a) => `<h3>${h(a)}</h3>${checks("owns", active().filter((d) => d.area === a).map((d) => [d.id, d.name]), db.iv.owns)}`).join("")}
      <label class="field other">Something else you own that isn't here <input data-iv-text="other" value="${h(db.iv.other)}" autocomplete="off" inputmode="text" enterkeyhint="next"></label>` },
    { title: "Think of a really good week at work. What were you doing?", next: "Next", body: `<p>Pick up to three.</p>${checks("likes", gifts, db.iv.likes)}` },
    { title: "What wears you out, even when you do it well?", next: "Next", body: `<p>Pick up to three.</p>${checks("drains", gifts, db.iv.drains)}` },
    { title: "Where do you get stuck waiting, or wonder whose job something is?", next: "Finish", body: `<p>A recent example helps most. You can leave this blank.</p><label class="field">Your answer <textarea data-iv-text="stuck" rows="5" autocomplete="off" inputmode="text" enterkeyhint="done">${h(db.iv.stuck)}</textarea></label>` },
  ][db.iv.step];
}
Proto.screen("interview", ({ id }) => {
  const p = person(id) ?? leader();
  if (!p) { $id("interview-body").innerHTML = '<div class="message"><h2>Add your team first</h2><p>Then each person can answer.</p><button class="button" data-go="team">Go to your team</button></div>'; return; }
  if (db.iv?.id !== p.id) db.iv = { id: p.id, step: 0, owns: [...(p.answers?.owns ?? [])], likes: [...(p.answers?.likes ?? [])], drains: [...(p.answers?.drains ?? [])], other: "", stuck: p.answers?.stuck ?? "" };
  if (db.iv.step === 5) {
    $id("interview-body").innerHTML = `<div class="question"><h2 tabindex="-1">Thank you, ${h(short(p))}.</h2><p>${isYou(p) ? "Your answers are in." : `Your answers are in. ${h(boss().name)} will talk with you before anything about your role changes.`}</p><button class="button" data-act="ivClose">${isYou(p) ? "Back to your team" : `Hand it back to ${h(short(boss()))}`}</button></div>`;
    return;
  }
  const s = step(p);
  $id("interview-body").innerHTML = `<div class="question">${db.iv.step ? `<p class="muted">Question ${db.iv.step} of 4</p>` : ""}<h2 tabindex="-1">${h(s.title)}</h2>${s.body}
    <div class="question-foot"><button class="button" data-act="ivNext">${s.next}</button>${db.iv.step ? '<button class="button quiet" data-act="ivBack">Previous question</button>' : ""}</div></div>`;
});
const boss = () => leader();
const settle = () => setTimeout(() => {
  $id("interview-body").closest(".scroll").scrollTop = 0;
  $id("interview-body").querySelector("h2")?.focus({ preventScroll: true });
}, 0);
Proto.act.ivNext = () => {
  if (db.iv.step === 4) {
    const p = person(db.iv.id), extra = db.iv.other.trim();
    if (extra) {
      const d = { id: uid(), area: "Added by staff", name: cap(extra), gift: null, good: "", owner: "unsure" };
      db.duties.push(d);
      db.iv.owns.push(d.id);
      db.iv.other = "";
    }
    p.answers = { owns: [...db.iv.owns], likes: [...db.iv.likes], drains: [...db.iv.drains], stuck: db.iv.stuck.trim() };
  }
  db.iv.step += 1;
  settle();
};
Proto.act.ivBack = () => { db.iv.step -= 1; settle(); };
Proto.act.ivClose = () => { db.iv = null; Proto.go("team"); };

// ---- Results ----
const KINDS = [
  ["gap", "Nobody owns it"],
  ["overlap", "More than one person owns it"],
  ["differ", "You and your staff see it differently"],
  ["fit", "Clear owner, poor fit"],
];
const talkTo = (f) => (f.talk.length ? `<p class="muted">Talk with ${h(listOf(f.talk.map(short)))} before you change anything.</p>` : "");
function findingRow(f) {
  const made = db.decisions[f.d.id];
  if (made) {
    return `<li class="finding settled"><div><h3>${h(f.d.name)}</h3><p>${made.to ? `${h(who(person(made.to), true))} ${verb(person(made.to), "own", "owns")} this now.` : "Skipped for now."}</p></div>
      <button class="link" data-act="undo" data-id="${h(f.d.id)}">Undo<span class="hide"> ${h(f.d.name)}</span></button></li>`;
  }
  return `<li class="finding"><div><h3>${h(f.d.name)}</h3><p>${h(f.why)}</p><p><strong>Suggestion:</strong> ${h(f.idea)}</p>${talkTo(f)}</div>
    <form class="decide" data-act="assign" data-duty="${h(f.d.id)}">
      <label class="field">New owner <select name="to" autocomplete="off">${options(db.people, f.to?.id)}</select></label>
      <button class="button" type="submit">Make owner</button>
      <button class="button quiet" type="button" data-act="skip" data-id="${h(f.d.id)}">Skip</button></form></li>`;
}
Proto.screen("results", () => {
  const ans = answered();
  if (!ans.length) return "empty";
  const { out, waiting } = findings(), all = active().length;
  const clear = active().filter((d) => finalOwner(d)).length;
  const left = db.people.length - ans.length;
  const matches = ans.filter((p) => !isYou(p)).map((p) => {
    const mine = active().filter((d) => d.owner === p.id), theirs = active().filter((d) => p.answers.owns.includes(d.id));
    return { p, both: mine.filter((d) => theirs.includes(d)).length, any: new Set([...mine, ...theirs]).size };
  });
  $id("results-body").innerHTML = `
    <div class="headline"><p><strong>${clear} of ${all}</strong> duties at ${h(db.church)} have one clear owner.</p>
      <div class="meter" role="img" aria-label="${clear} of ${all} duties have one clear owner"><i style="width:${all ? (clear / all) * 100 : 0}%"></i></div>
      ${left ? `<p class="muted">${left === 1 ? "1 person hasn't" : `${left} people haven't`} answered yet, so this can still change.</p>` : ""}</div>
    ${KINDS.map(([k, title]) => { const list = out.filter((f) => f.kind === k); return list.length ? `<section class="kind ${k}"><h2>${title} <span class="count">${list.length}</span></h2><ul class="findings">${list.map(findingRow).join("")}</ul></section>` : ""; }).join("")}
    ${out.length ? "" : '<div class="card"><h2>No gaps or overlaps found</h2><p>Everyone who has answered agrees with you about who owns what.</p></div>'}
    ${waiting.length ? `<section><h2>Waiting for an answer</h2><p>${h(waiting.map((w) => `${w.d.name} (${who(w.p)})`).join(", "))}</p></section>` : ""}
    ${matches.length ? `<section><h2>How closely each person's answer matches yours</h2><table class="table"><thead><tr><th scope="col">Person</th><th scope="col">Duties you agree on</th><th scope="col">Role</th></tr></thead><tbody>
      ${matches.map((m) => `<tr><td>${h(m.p.name)}</td><td>${m.any ? `${m.both} of ${m.any}` : "None listed by either of you"}</td><td><button class="link" data-go="role" data-id="${h(m.p.id)}">See role<span class="hide"> of ${h(m.p.name)}</span></button></td></tr>`).join("")}</tbody></table></section>` : ""}
    <div class="nextstep"><p>Want this for your own church?</p><button class="button" data-go="next">See how it works</button></div>`;
  return "ready";
});
Proto.act.assign = ({ form, el }) => {
  db.decisions[el.dataset.duty] = { to: form.to };
  Proto.toast(`${who(person(form.to), true)} ${verb(person(form.to), "own", "owns")} it now`);
};
Proto.act.skip = ({ itemId }) => { db.decisions[itemId] = { to: null }; };
Proto.act.undo = ({ itemId }) => { delete db.decisions[itemId]; };

// ---- Role ----
Proto.screen("role", ({ id }) => {
  const p = person(id) ?? leader(), el = $id("role-body");
  if (!p) { el.innerHTML = '<div class="message"><h2>Add your team first</h2><p>Then each person gets a role page.</p><button class="button" data-go="team">Go to your team</button></div>'; return; }
  const a = p.answers, owns = active().filter((d) => finalOwner(d) === p);
  const open = active().filter((d) => !finalOwner(d) && (d.owner === p.id || a?.owns.includes(d.id)));
  const handed = active().filter((d) => finalOwner(d) && finalOwner(d) !== p && (d.owner === p.id || a?.owns.includes(d.id)));
  const suits = owns.filter((d) => a?.likes.includes(d.gift)).map((d) => d.name);
  const tires = owns.filter((d) => a?.drains.includes(d.gift)).map((d) => d.name);
  const words = (list) => (list?.length ? cap(listOf(list.map((g) => GIFTS[g]))) : "Nothing picked");
  el.innerHTML = `
    <div class="role-head"><h2>${h(p.name)}</h2><p class="muted">${h(p.role || "No title yet")}${p.boss ? `, reports to ${h(person(p.boss).name)}` : ""}</p></div>
    <div class="columns role-columns"><div>
      <h3>Owns</h3>
      ${owns.length ? `<ul class="list">${owns.map((d) => `<li class="owned"><strong>${h(d.name)}</strong><span>${d.good ? h(d.good) : "Agree together what good looks like."}</span></li>`).join("")}</ul>` : `<p>Nothing is settled yet.</p>`}
      ${open.length ? `<h3>Still to settle</h3><ul class="plain">${open.map((d) => `<li>${h(d.name)}</li>`).join("")}</ul>${answered().length ? '<button class="link" data-go="results">Settle these in Results</button>' : ""}` : ""}
      ${handed.length ? `<h3>No longer theirs</h3><ul class="plain">${handed.map((d) => `<li>${h(d.name)}, now with ${h(who(finalOwner(d)))}</li>`).join("")}</ul>` : ""}
    </div><div>
      ${a ? `<h3>Gets energy from</h3><p>${h(words(a.likes))}</p><h3>Worn out by</h3><p>${h(words(a.drains))}</p>
        ${suits.length ? `<h3>Suits ${verb(p, "you", "them")}</h3><p>${h(suits.join("; "))}</p>` : ""}${tires.length ? `<h3>Likely to wear ${verb(p, "you", "them")} out</h3><p>${h(tires.join("; "))}</p>` : ""}
        ${a.stuck ? `<h3>Where ${verb(p, "you get", `${h(short(p))} gets`)} stuck</h3><blockquote>${h(a.stuck)}</blockquote>` : ""}
        <button class="button quiet" data-go="interview" data-id="${h(p.id)}">Change answers</button>`
        : `<h3>Strengths</h3><p>${h(short(p))} hasn't answered the questions yet.</p><button class="button" data-go="interview" data-id="${h(p.id)}">Answer questions</button>`}
    </div></div>`;
});

// ---- Next step ----
const WAYS = {
  self: ["On your own", "$300, once", ["For up to 15 paid staff", "You set it up and send each person their questions", "You get the results, suggestions and a role page for everyone", "You have the conversations yourself"]],
  guided: ["With a guide", "Price agreed with you first", ["For up to 15 paid staff", "Someone sets it up with you and interviews your staff", "You go through the results and suggestions together", "They help you plan the conversations"]],
};
Proto.screen("next", () => {
  $id("next-body").innerHTML = `<p class="lead">Both cover who owns what and whether the work suits each person.</p>
    <div class="columns ways">${Object.entries(WAYS).map(([k, [name, price, points]]) => `<div class="card way${db.pick === k ? " picked" : ""}"><h2>${name}</h2><p class="price">${price}</p><ul class="plain">${points.map((x) => `<li>${x}</li>`).join("")}</ul>
      <button class="button" data-act="choose" data-id="${k}" aria-pressed="${db.pick === k}">${db.pick === k ? "Chosen" : "Choose this"}</button></div>`).join("")}</div>
    <button class="link" data-act="choose" data-id="none">Neither of these</button>
    <p role="status" class="picked-note">${db.pick ? `${db.pick === "none" ? "You chose neither." : `You chose "${WAYS[db.pick][0]}".`} This is a prototype, so nothing has been bought.` : ""}</p>`;
});
Proto.act.choose = ({ itemId }) => { db.pick = itemId; };

// ---- Typing and ticking, saved without redrawing the page ----
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.duty && t.tagName === "SELECT") {
    db.duties.find((d) => d.id === t.dataset.duty).owner = t.value;
    delete db.decisions[t.dataset.duty];
    t.classList.toggle("unset", !t.value);
    dutyProgress();
  }
  if (t.dataset.iv) {
    const list = db.iv[t.dataset.iv];
    if (t.checked && t.dataset.iv !== "owns" && list.length >= 3) { t.checked = false; return Proto.toast("Three at most. Untick one first."); }
    if (t.checked) list.push(t.value); else list.splice(list.indexOf(t.value), 1);
  }
});
document.addEventListener("input", (e) => { if (e.target.dataset.ivText) db.iv[e.target.dataset.ivText] = e.target.value; });

// ---- A finished example. Everyone here is made up. ----
function loadExample() {
  const P = (id, name, role, reportsTo, owns, likes, drains, stuck) => ({ id, name, role, boss: reportsTo, answers: owns ? { owns, likes, drains, stuck } : null });
  db.church = "Cedar Grove Church";
  db.people = [
    P("dan", "Daniel Okafor", "Lead pastor", null, ["service", "preach", "care", "priorities"], ["lead", "teach"], ["organize", "fix"], "Everything seems to need my answer before it moves."),
    P("pri", "Priya Raman", "Office manager", "dan", ["schedule", "budget"], ["organize", "lead"], ["connect"], "I build the volunteer schedule, then find out someone else sent a different one."),
    P("mar", "Marcus Bell", "Worship pastor", "dan", ["service", "music"], ["create", "teach"], ["organize"], "The service plan changes on Saturday night and I hear about it on Sunday."),
    P("han", "Hannah Lindqvist", "Kids director", "dan", ["schedule", "kids"], ["care", "connect"], ["fix"], "I don't know if I'm allowed to recruit people who already serve somewhere else."),
    P("tyl", "Tyler Brooks", "Youth pastor", "dan", ["youth", "visitors", "events"], ["connect", "teach"], ["organize"], "I got the church picnic because I ran the youth one. Now every event is mine."),
    P("lup", "Maria-Guadalupe Hernández-Whitfield", "Pastor of community and small groups", "dan", ["groups", "care"], ["care", "connect"], ["create"], "Daniel and I have both turned up at the same hospital room. Twice, nobody did."),
    P("sam", "Sam Whitaker", "Facilities, part-time", "pri", ["building"], ["fix", "organize"], ["connect"], ""),
    P("joy", "Joy Kim", "Communications coordinator", "pri", ["comms"], ["create", "organize"], ["lead"], "I get event details the day before they need to go out."),
    P("ben", "Ben Carter", "Worship and tech assistant", "mar", null),
  ];
  const said = { service: "mar", preach: "dan", music: "mar", sound: "ben", recruit: "unsure", schedule: "han", kids: "han", youth: "tyl", groups: "lup", visitors: "lup", care: "dan", budget: "pri", building: "sam", comms: "joy", events: "tyl", priorities: "dan", support: "unsure" };
  db.duties = newDuties().map((d) => ({ ...d, owner: said[d.id] }));
  db.decisions = {};
  db.iv = null;
}
Proto.act.example = () => { loadExample(); Proto.go("results"); };
// Adding example=1 to the address opens the finished example straight away.
if (new URLSearchParams(location.search).has("example") && !cameBack) loadExample();
