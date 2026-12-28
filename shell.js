// The prototype's engine: navigation, tabs, sheets, states, sample data and the feedback button.
// Leave this file alone; put the app's own behavior in screens.js. No build step, no network.
(() => {
  const cfg = window.PROTOTYPE;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const app = $("#app"), body = document.body;
  const query = new URLSearchParams(location.search);
  const screens = new Map($$(".screen").map((el) => [el.dataset.screen, el]));
  const tabs = [...screens.values()].filter((el) => el.dataset.tab);
  const renderers = {}, forced = {};
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const views = cfg.platform === "both" ? ["phone", "web"] : [cfg.platform];
  let view = views[0], os = "ios", stack = [], sheet = null, data = {}, toastTimer;

  // What a tester enters survives a reload, in this browser tab only. "Start over", a new tab, a new
  // round or changed sample data starts fresh.
  let saveKey = null, saved = null;
  const keep = () => { if (saveKey && stack.length) try { sessionStorage.setItem(saveKey, JSON.stringify({ data, stack })); } catch { /* storage is off: nothing is kept */ } };
  function bringBack(sample) {
    const text = JSON.stringify(sample), mark = [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) | 0, 0);
    saveKey = ["prototype", location.pathname, location.search, cfg.round, mark].join("|");
    try { saved = JSON.parse(sessionStorage.getItem(saveKey)); } catch { saved = null; }
    if (!saved) return false;
    for (const k of Object.keys(sample)) delete sample[k];
    Object.assign(sample, saved.data);
    return true;
  }
  function startOver() {
    try { sessionStorage.removeItem(saveKey); } catch { /* nothing was kept */ }
    saveKey = null;
    location.reload();
  }
  addEventListener("pagehide", keep);

  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const here = () => stack[stack.length - 1];

  // Every screen gets a top bar and a scrolling body.
  for (const s of screens.values()) {
    const scroll = el("div", { className: "scroll" });
    scroll.append(...s.childNodes);
    if (s.dataset.tab) scroll.prepend(el("h1", { className: "large-title", textContent: s.dataset.title }));
    const bar = el("header", { className: "bar" });
    if (!s.dataset.tab) {
      const back = el("button", { className: "back", type: "button" });
      back.setAttribute("aria-label", "Back");
      back.setAttribute("data-back", "");
      bar.append(back, el("div", { className: "title", textContent: s.dataset.title }), el("span"));
    }
    s.append(bar, scroll);
  }
  const shade = el("div", { id: "shade" }), toastEl = el("div", { id: "toast" });
  toastEl.setAttribute("role", "status");
  app.append(shade, toastEl);
  if (tabs.length > 1) {
    const nav = el("nav", { id: "tabs" });
    nav.dataset.app = cfg.name;
    for (const t of tabs) {
      const icon = el("span", { textContent: t.dataset.icon || "●" });
      icon.setAttribute("aria-hidden", "true");
      const b = el("button", { type: "button" }, icon, t.dataset.tab);
      b.dataset.go = t.dataset.screen;
      if (t.dataset.only) b.dataset.only = t.dataset.only;
      nav.append(b);
    }
    app.append(nav);
  }

  // "phone" looks like an iPhone or Android app, "web" like a web app. A screen marked data-only
  // exists in that view only.
  const shown = (s) => !s.dataset.only || s.dataset.only === view;
  function setLook(nextView, nextOS) {
    view = views.includes(nextView) ? nextView : views[0];
    os = nextOS;
    body.classList.toggle("web", view === "web");
    body.classList.toggle("phone", view === "phone");
    body.dataset.os = view === "web" ? "web" : os;
    $$(".back").forEach((b) => (b.textContent = view === "phone" && os === "ios" ? "‹ Back" : "←"));
  }
  function switchLook(nextView, nextOS) {
    closeSheet();
    setLook(nextView, nextOS);
    shown(screens.get(here().screen)) ? render() : go(cfg.start, undefined, { replace: true });
  }

  function render() {
    const { screen, id } = here(), node = screens.get(screen);
    const natural = renderers[screen]?.({ data, id, esc, view }) ?? "ready";
    const parts = $$("[data-when]", node);
    let state = forced[screen] ?? natural;
    if (!parts.some((p) => p.dataset.when === state)) state = "ready";
    parts.forEach((p) => (p.hidden = p.dataset.when !== state));
    $$("#tabs button").forEach((b) => (b.dataset.go === stack[0].screen ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
    const fb = $("#feedback");
    if (fb) fb.href = cfg.feedbackUrl.replaceAll("SCREEN", encodeURIComponent(`${screen}, ${view}, round ${cfg.round}`));
    panel();
    keep();
  }

  function show(prev, next, direction) {
    screens.forEach((s) => { s.classList.remove("on", "top"); s.inert = s !== next; });
    next.classList.add("on");
    if (!direction || calm || prev === next || !prev) return;
    if (view === "web") return;
    const android = os === "android";
    prev.classList.add("on");
    const mover = direction === "push" ? next : prev, under = direction === "push" ? prev : next;
    mover.classList.add("top");
    const off = android ? { transform: "translateY(7%)", opacity: 0 } : { transform: "translateX(100%)", opacity: 1 };
    const rest = { transform: "none", opacity: 1 };
    const shifted = { transform: android ? "none" : "translateX(-28%)" };
    const opt = { duration: android ? 210 : 340, easing: "cubic-bezier(.32,.72,0,1)" };
    const frames = (a, b) => (direction === "push" ? [a, b] : [b, a]);
    under.animate(frames({ transform: "none" }, shifted), opt);
    mover.animate(frames(off, rest), opt).finished.finally(() => {
      mover.classList.remove("top");
      if (here() && screens.get(here().screen) !== prev) prev.classList.remove("on");
    });
  }

  function go(screen, id, { replace = false } = {}) {
    const next = screens.get(screen);
    if (!next) return toast(`No screen called "${screen}"`);
    if (!shown(next)) return toast(`"${next.dataset.title}" is only in the ${next.dataset.only} app`);
    closeSheet();
    const prev = here() && screens.get(here().screen);
    const isTab = Boolean(next.dataset.tab);
    if (isTab || replace) stack = [];
    stack.push({ screen, id });
    history[prev && !isTab && !replace ? "pushState" : "replaceState"]({ depth: stack.length }, "", `#${screen}`);
    render();
    $(".scroll", next).scrollTop = 0;
    show(prev, next, prev && !isTab && !replace ? "push" : null);
  }
  // Back buttons, the phone's back gesture and Android's back button all go through history. Entry 0
  // sits below the first screen, so going back too far never leaves the prototype.
  const back = () => (stack.length > 1 ? history.back() : undefined);
  addEventListener("popstate", (e) => {
    const depth = e.state?.depth ?? 0;
    if (sheet || depth < 1) {
      closeSheet();
      return history.pushState({ depth: stack.length }, "", `#${here().screen}`);
    }
    if (depth >= stack.length) return;
    const prev = screens.get(here().screen);
    stack.length = depth;
    render();
    show(prev, screens.get(here().screen), "pop");
  });

  function openSheet(id) {
    closeSheet();
    const opened = sheet = document.getElementById(id);
    if (!sheet) return toast(`No sheet called "${id}"`);
    sheet.classList.add("on");
    shade.classList.add("on");
    setTimeout(() => sheet === opened && $("input, select, textarea, button", opened)?.focus({ preventScroll: true }), calm ? 0 : 340);
  }
  function closeSheet() {
    if (!sheet) return;
    sheet.classList.remove("on");
    shade.classList.remove("on");
    if (sheet.contains(document.activeElement)) document.activeElement.blur();
    sheet = null;
  }
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("on"), 2200);
  }

  function run(name, extra) {
    const fn = Proto.act[name];
    if (!fn) return toast(`Nothing happens here yet (${name})`);
    fn({ data, id: here().id, view, ...extra });
    render();
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-go],[data-back],[data-sheet],[data-close],[data-toast],[data-act]");
    if (e.target === shade) return closeSheet();
    if (!t || t.tagName === "FORM") return;
    const d = t.dataset;
    if ("back" in d) return back();
    if ("close" in d) closeSheet();
    if (d.act) run(d.act, { el: t, itemId: d.id });
    if (d.sheet) openSheet(d.sheet);
    if (d.go) go(d.go, d.id);
    if (d.toast) toast(d.toast);
  });
  document.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.dataset.act) run(f.dataset.act, { form: Object.fromEntries(new FormData(f)), el: f });
    if (f.dataset.go) go(f.dataset.go);
    f.reset();
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape") sheet ? closeSheet() : back(); });

  function panel() {
    const box = $("#panel");
    if (body.classList.contains("testing")) return;
    const group = (title, options, current, pick) => [el("h2", { textContent: title }), ...options.map(([value, label]) => {
      const b = el("button", { type: "button", textContent: label, onclick: () => pick(value) });
      b.setAttribute("aria-pressed", String(value === current));
      return b;
    })];
    const { screen } = here();
    const states = [...new Set($$("[data-when]", screens.get(screen)).map((p) => p.dataset.when))];
    const testers = el("a", { href: `?test=1&view=${view}`, target: "_blank", textContent: `Open the ${view} app as testers see it` });
    const reset = el("button", { type: "button", textContent: "Start over", onclick: startOver });
    box.replaceChildren(
      el("h1", { textContent: cfg.name }), el("div", { className: "muted", textContent: `Prototype, round ${cfg.round}` }),
      ...(views.length > 1 ? group("App", [["phone", "Phone app"], ["web", "Web app"]], view, (v) => switchLook(v, os)) : []),
      ...(view === "phone" ? group("Phone", [["ios", "iPhone"], ["android", "Android"]], os, (v) => switchLook(view, v)) : []),
      ...group("Screens", [...screens].filter(([, s]) => shown(s)).map(([k, s]) => [k, s.dataset.title]), screen, (v) => go(v, undefined, { replace: true })),
      ...(states.length ? group("State of this screen", states.map((s) => [s, s]), forced[screen], (v) => setState(forced[screen] === v ? null : v)) : []),
      el("h2", { textContent: "Data" }), reset, el("h2", { textContent: "Testers" }), testers,
    );
  }
  function setState(state) {
    if (state && state !== "ready") forced[here().screen] = state; else delete forced[here().screen];
    render();
  }

  window.Proto = {
    act: {}, go, back, toast, openSheet, closeSheet, setState, refresh: () => render(),
    // Returns true when a reload brought back what was entered before.
    data: (d) => { data = d; return bringBack(d); },
    screen: (name, fn) => { renderers[name] = fn; },
  };

  addEventListener("DOMContentLoaded", () => {
    document.title = cfg.name;
    // With both and no ?view=, a computer opens the web app and a phone opens the phone app.
    setLook(query.get("view") ?? (matchMedia("(min-width: 860px)").matches ? "web" : "phone"),
      query.get("os") ?? (/android/i.test(navigator.userAgent) ? "android" : "ios"));
    // The link testers get ends in ?test=1, which hides the controls on a computer.
    body.classList.toggle("testing", query.has("test"));
    if (cfg.feedbackUrl) {
      const a = el("a", { id: "feedback", target: "_blank", rel: "noopener", textContent: "Feedback" });
      app.append(a);
    }
    const asked = screens.get(query.get("screen"));
    const first = asked && shown(asked) ? asked.dataset.screen : cfg.start;
    if (query.get("state")) forced[first] = query.get("state");
    history.replaceState({ depth: 0 }, "");
    history.pushState({ depth: 1 }, "");
    const back = (saved?.stack ?? []).filter((s) => screens.has(s.screen) && shown(screens.get(s.screen)));
    if (back.length) back.forEach((s, i) => go(s.screen, s.id, { replace: i === 0 }));
    else go(first, query.get("id") ?? undefined, { replace: true });
  });
})();
