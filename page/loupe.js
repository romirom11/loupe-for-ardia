(() => {
  const bridge = globalThis.ardiaPluginBridge;
  const mark = Symbol.for("ardia.loupe");
  if (!bridge || globalThis[mark] || window.top !== window) return;
  globalThis[mark] = true;

  const STRINGS = {
    en: {
      hint: "Circle what you want to look at · Esc to cancel",
      explain: "Explain",
      translate: "Translate",
      summarize: "Summarize",
      ask: "Question",
      copy: "Copy",
      copied: "Copied",
      askPlaceholder: "Ask about this…",
      followUp: "Follow up…",
      replace: "Replace on page",
      replaced: "Replaced",
      copyAnswer: "Copy",
      close: "Close",
      stop: "Stop",
      stopped: "Stopped.",
      area: "Circled area",
      image: "image",
      bridgeDown: "The Loupe plugin isn't answering. Check it's turned on in Settings › Plugins.",
      settings: "Loupe settings",
      language: "Answer and translation language",
      model: "Model: Haiku is faster, Sonnet is smarter",
      haiku: "Haiku",
      sonnet: "Sonnet",
      key: "Key (press twice)",
      dot: "Dot on text selection",
      plan: "Runs through Claude Code on your plan.",
      keys: { Alt: "⌥ Option", Shift: "⇧ Shift", Control: "⌃ Control", Meta: "⌘ Command" },
      actions: "Actions for the selection",
    },
  };

  let settings = {
    language: "en",
    model: "haiku",
    hotkey: "Alt",
    selectionBar: true,
    barStyle: "names",
    textActions: [
      { id: "explain", name: "Explain", kind: "prompt", icon: "lightbulb", template: "Briefly explain what this means and why it matters on this page." },
      { id: "translate", name: "Translate", kind: "prompt", icon: "languages", template: "Translate into {language} naturally, with the page's context. Output only the translation." },
    ],
    areaActions: [
      { id: "explain", name: "Explain", kind: "prompt", icon: "lightbulb", template: "Briefly explain what this means and why it matters on this page." },
      { id: "copy", name: "Copy", kind: "copy", icon: "copy", template: "" },
    ],
  };
  const t = () => STRINGS.en;

  const loadSettings = () =>
    bridge.request("settings").then(
      (value) => {
        if (value && typeof value === "object") settings = { ...settings, ...value };
      },
      () => {},
    );
  loadSettings();
  window.addEventListener("focus", loadSettings);

  let icons = {};
  bridge.request("icons").then(
    (value) => {
      if (value && typeof value === "object") icons = value;
    },
    () => {},
  );
  const iconSvg = (id) =>
    typeof icons[id] === "string"
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id]}</svg>`
      : "";

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .root {
      --bg: rgba(255, 255, 255, 0.97);
      --fg: #18181b;
      --muted: #71717a;
      --line: rgba(0, 0, 0, 0.09);
      --soft: rgba(0, 0, 0, 0.05);
      --code: rgba(0, 0, 0, 0.055);
      --accent: #7c5cff;
      font: 14px/1.5 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif;
      color: var(--fg);
      -webkit-font-smoothing: antialiased;
    }
    @media (prefers-color-scheme: dark) {
      .root {
        --bg: rgba(30, 30, 34, 0.97);
        --fg: #f4f4f5;
        --muted: #a1a1aa;
        --line: rgba(255, 255, 255, 0.1);
        --soft: rgba(255, 255, 255, 0.07);
        --code: rgba(255, 255, 255, 0.08);
      }
    }
    .overlay {
      position: fixed; inset: 0; cursor: crosshair; display: none;
      background: rgba(20, 16, 40, 0.06); pointer-events: auto; touch-action: none;
    }
    .overlay.on { display: block; }
    svg.trace { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; overflow: visible; }
    svg.trace path {
      fill: rgba(124, 92, 255, 0.09); stroke: var(--accent); stroke-width: 2.5;
      stroke-linejoin: round; stroke-linecap: round;
      filter: drop-shadow(0 0 6px rgba(124, 92, 255, 0.55));
    }
    svg.trace path.done { stroke-dasharray: 7 6; animation: ants 0.9s linear infinite; }
    @keyframes ants { to { stroke-dashoffset: -13; } }
    .hint {
      position: fixed; top: 14px; left: 50%; transform: translateX(-50%);
      padding: 7px 14px; border-radius: 999px; font-size: 13px; color: #fff;
      background: rgba(24, 24, 27, 0.9); box-shadow: 0 6px 24px rgba(0, 0, 0, 0.25);
      pointer-events: none; display: none; white-space: nowrap;
    }
    .hint.on { display: block; }
    .bar {
      position: fixed; display: none; align-items: center; gap: 0; padding: 3px;
      border-radius: 10px; background: rgba(24, 24, 27, 0.94); color: #fafafa;
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.28), 0 1px 3px rgba(0, 0, 0, 0.2);
      pointer-events: auto; animation: pop 0.12s ease-out;
      -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
    }
    .bar.on { display: flex; }
    .bar button {
      all: unset; cursor: pointer; padding: 4px 8px; border-radius: 7px;
      font: 500 12px/1.25 -apple-system, BlinkMacSystemFont, system-ui, sans-serif; color: #fafafa; white-space: nowrap;
    }
    .bar button:hover { background: rgba(255, 255, 255, 0.12); }
    .bar button.glyph { display: inline-flex; align-items: center; justify-content: center; padding: 5px 6px; }
    .bar button.labelled { display: inline-flex; align-items: center; gap: 5px; padding-left: 7px; }
    .bar button svg { width: 14px; height: 14px; flex: none; display: block; }
    .bar .sep { width: 1px; align-self: stretch; margin: 4px 2px; background: rgba(255, 255, 255, 0.14); }
    .bar .busy { opacity: 0.55; }
    .bar input {
      all: unset; width: 170px; padding: 4px 8px; border-radius: 7px; font: 12px/1.25 -apple-system, system-ui, sans-serif;
      color: #fafafa; background: rgba(255, 255, 255, 0.08); cursor: text;
    }
    .bar input::placeholder { color: rgba(250, 250, 250, 0.5); }
    .card {
      position: fixed; display: none; flex-direction: column; width: min(460px, calc(100vw - 24px));
      background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-radius: 14px;
      box-shadow: 0 18px 50px rgba(0, 0, 0, 0.22), 0 2px 8px rgba(0, 0, 0, 0.1);
      pointer-events: auto; overflow: hidden; animation: pop 0.14s ease-out;
      -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px);
    }
    .card.on { display: flex; }
    @keyframes pop { from { opacity: 0; transform: translateY(4px) scale(0.98); } to { opacity: 1; transform: none; } }
    .head { display: flex; align-items: center; gap: 8px; padding: 10px 10px 8px 14px; border-bottom: 1px solid var(--line); }
    .head .title { font-weight: 600; font-size: 13px; }
    .head .quote { flex: 1; min-width: 0; font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .icon {
      all: unset; cursor: pointer; width: 26px; height: 26px; border-radius: 7px; display: grid; place-items: center;
      color: var(--muted); font-size: 15px; line-height: 1;
    }
    .icon:hover { background: var(--soft); color: var(--fg); }
    .body { padding: 12px 14px; overflow-y: auto; overscroll-behavior: contain; user-select: text; -webkit-user-select: text; }
    .body p { margin: 0 0 0.6em; }
    .body p:last-child { margin-bottom: 0; }
    .body ul, .body ol { margin: 0 0 0.6em; padding-left: 1.3em; }
    .body li { margin: 0.15em 0; }
    .body h4 { margin: 0.4em 0 0.3em; font-size: 14px; }
    .body code { font: 12.5px/1.45 ui-monospace, "SF Mono", Menlo, monospace; background: var(--code); padding: 1px 5px; border-radius: 5px; }
    .body pre { margin: 0 0 0.6em; padding: 10px 12px; background: var(--code); border-radius: 9px; overflow-x: auto; }
    .body pre code { background: none; padding: 0; white-space: pre; }
    .body .error { color: #e5484d; }
    .body .muted { color: var(--muted); }
    .body .ref { color: var(--accent); }
    .dots { display: inline-flex; gap: 4px; padding: 4px 0; }
    .dots i { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); opacity: 0.35; animation: blink 1s infinite; }
    .dots i:nth-child(2) { animation-delay: 0.15s; }
    .dots i:nth-child(3) { animation-delay: 0.3s; }
    @keyframes blink { 50% { opacity: 1; } }
    .foot { display: flex; align-items: center; gap: 6px; padding: 8px 10px; border-top: 1px solid var(--line); }
    .foot input {
      all: unset; flex: 1; min-width: 0; padding: 6px 10px; border-radius: 8px; background: var(--soft);
      font: 13px/1.3 -apple-system, system-ui, sans-serif; color: var(--fg); cursor: text;
    }
    .foot input::placeholder { color: var(--muted); }
    .foot button {
      all: unset; cursor: pointer; padding: 5px 10px; border-radius: 8px; font: 500 12.5px/1.3 -apple-system, system-ui, sans-serif;
      color: var(--fg); background: var(--soft); white-space: nowrap;
    }
    .foot button:hover { filter: brightness(0.95); }
    .foot button[hidden] { display: none; }
    .dot {
      position: fixed; display: none; width: 22px; height: 22px; margin: -11px 0 0 -11px; padding: 0;
      border: 0; border-radius: 50%; background: transparent; cursor: pointer; pointer-events: auto;
    }
    .dot::after {
      content: ""; position: absolute; left: 6px; top: 6px; width: 10px; height: 10px; border-radius: 50%;
      background: var(--accent); box-shadow: 0 0 0 2px #fff, 0 2px 8px rgba(124, 92, 255, 0.55);
      transition: transform 0.12s ease-out;
    }
    .dot:hover::after { transform: scale(1.35); }
    .dot.on { display: block; animation: dotIn 0.16s ease-out; }
    @keyframes dotIn { from { opacity: 0; transform: scale(0.4); } to { opacity: 1; transform: none; } }
    .bar .gear { padding: 4px 5px; color: rgba(250, 250, 250, 0.65); display: grid; place-items: center; }
    .bar .gear svg { width: 13px; height: 13px; }
    .bar .gear:hover { color: #fafafa; }
    .overlay.on, .hint.on { animation: fadeIn 0.14s ease-out; }
    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    .bar button, .head button, .foot button { transition: background-color 0.12s ease-out, color 0.12s ease-out, opacity 0.12s ease-out; }
    .dot, .bar { transition: opacity 0.12s ease-out; }
    .dot.away, .bar.away { opacity: 0 !important; pointer-events: none !important; }
    .on.leaving { pointer-events: none !important; animation: leave 0.12s ease-in forwards !important; }
    .dot.on.leaving { animation-name: dotOut !important; }
    .overlay.on.leaving, .hint.on.leaving { animation-name: fadeOut !important; }
    @keyframes leave { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateY(3px) scale(0.98); } }
    @keyframes dotOut { from { opacity: 1; transform: none; } to { opacity: 0; transform: scale(0.4); } }
    @keyframes fadeOut { from { opacity: 1; } to { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
      .on, .on.leaving, .dot.on.leaving, .overlay.on.leaving, .hint.on.leaving { animation: none !important; }
      .on.leaving { opacity: 0 !important; }
      *, *::after { transition: none !important; }
    }
  `;

  const svgIcon = (body) =>
    `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const ICON_COPY = svgIcon('<rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>');
  const ICON_CLOSE = svgIcon('<path d="M6 6l12 12M18 6L6 18"/>');
  const ICON_DONE = svgIcon('<path d="M5 12.5l4.5 4.5L19 7.5"/>');
  const ICON_ASK = svgIcon('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>');
  const ICON_GEAR = svgIcon('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>');

  let host = null;
  const ui = {};

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function mount() {
    if (!host) {
      host = document.createElement("ardia-loupe");
      host.style.cssText =
        "all: initial !important; position: fixed !important; top: 0 !important; left: 0 !important; width: 0 !important; height: 0 !important; z-index: 2147483647 !important; display: block !important;";
      const shadow = host.attachShadow({ mode: "closed" });
      const style = document.createElement("style");
      style.textContent = CSS;
      const root = el("div", "root");
      shadow.append(style, root);
      ui.root = root;
      ui.overlay = el("div", "overlay");
      ui.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      ui.svg.setAttribute("class", "trace");
      ui.path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      ui.svg.append(ui.path);
      ui.hint = el("div", "hint");
      ui.bar = el("div", "bar");
      ui.card = el("div", "card");
      ui.dot = el("button", "dot");
      root.append(ui.svg, ui.overlay, ui.hint, ui.bar, ui.card, ui.dot);
      ui.dot.addEventListener("mousedown", (event) => event.preventDefault());
      ui.dot.addEventListener("click", expandDot);
      wireOverlay();
    }
    if (!host.isConnected) document.documentElement.appendChild(host);
  }

  const inside = (event) => Boolean(host) && event.composedPath().includes(host);

  let state = "idle";
  let points = [];
  let target = null;
  let ask = null;

  function hideTrace() {
    if (!ui.path) return;
    ui.path.setAttribute("d", "");
    ui.path.classList.remove("done");
  }

  const LEAVE_MS = 130;
  const leaveTimers = new WeakMap();

  function reveal(node) {
    clearTimeout(leaveTimers.get(node));
    leaveTimers.delete(node);
    node.classList.remove("leaving");
    node.classList.add("on");
  }

  function conceal(node) {
    if (!node || !node.classList.contains("on") || node.classList.contains("leaving")) return;
    node.classList.add("leaving");
    leaveTimers.set(
      node,
      setTimeout(() => {
        leaveTimers.delete(node);
        node.classList.remove("on", "leaving", "away");
      }, LEAVE_MS),
    );
  }

  const shown = (node) => Boolean(node) && node.classList.contains("on") && !node.classList.contains("leaving");

  function hideBar() {
    conceal(ui.bar);
  }

  function stopAsk() {
    if (ask && !ask.finished) {
      bridge.send("cancel", { id: ask.id });
      ask.finished = true;
    }
  }

  function dismiss() {
    stopAsk();
    ask = null;
    target = null;
    state = "idle";
    points = [];
    if (!ui.root) return;
    conceal(ui.overlay);
    conceal(ui.hint);
    hideTrace();
    hideBar();
    conceal(ui.card);
    conceal(ui.dot);
  }

  function expandDot() {
    if (state !== "seldot" || !target) return;
    conceal(ui.dot);
    state = "selbar";
    showBar(target.anchor, "selection");
  }

  function placeDot(current) {
    const rects = current.rects.filter((r) => r.height > 0);
    const top = rects.length ? Math.min(...rects.map((r) => r.top)) : current.anchor.top;
    const firstLine = rects.filter((r) => r.top - top < 4);
    const left = firstLine.length ? Math.min(...firstLine.map((r) => r.left)) : current.anchor.left;
    const away = top < 4 || top > window.innerHeight - 4 || left > window.innerWidth || left < -8;
    const x = Math.max(14, Math.min(window.innerWidth - 14, left - 6));
    const y = Math.max(14, Math.min(window.innerHeight - 14, top - 6));
    ui.dot.style.left = `${Math.round(x)}px`;
    ui.dot.style.top = `${Math.round(y)}px`;
    ui.dot.classList.toggle("away", away);
  }

  function showDot(current) {
    mount();
    placeDot(current);
    ui.dot.title = t().actions;
    reveal(ui.dot);
  }

  function followSelection() {
    if ((state !== "seldot" && state !== "selbar") || !target || !target.range || !ui.root) return;
    const box = target.range.getBoundingClientRect();
    target.rects = [...target.range.getClientRects()].filter((r) => r.width > 0);
    target.anchor = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
    if (state === "seldot") {
      placeDot(target);
      return;
    }
    const away = box.bottom < 0 || box.top > window.innerHeight;
    ui.bar.classList.toggle("away", away);
    if (!away) place(ui.bar, target.anchor, true);
  }

  function openSettings() {
    bridge.send("openSettings", {});
  }

  function startCircle() {
    mount();
    dismiss();
    state = "drawing";
    window.getSelection()?.removeAllRanges();
    ui.hint.textContent = t().hint;
    reveal(ui.hint);
    reveal(ui.overlay);
  }

  function pathData(list, closed) {
    if (list.length === 0) return "";
    let d = `M${list[0][0].toFixed(1)},${list[0][1].toFixed(1)}`;
    for (let i = 1; i < list.length; i++) d += `L${list[i][0].toFixed(1)},${list[i][1].toFixed(1)}`;
    return closed ? `${d}Z` : d;
  }

  function wireOverlay() {
    let drawing = false;
    ui.overlay.addEventListener("pointerdown", (event) => {
      if (state !== "drawing" || event.button !== 0 || !event.isTrusted) return;
      event.preventDefault();
      drawing = true;
      points = [[event.clientX, event.clientY]];
      ui.overlay.setPointerCapture(event.pointerId);
      conceal(ui.hint);
    });
    ui.overlay.addEventListener("pointermove", (event) => {
      if (!drawing || !event.isTrusted) return;
      const last = points[points.length - 1];
      if (Math.hypot(event.clientX - last[0], event.clientY - last[1]) < 3) return;
      points.push([event.clientX, event.clientY]);
      ui.path.setAttribute("d", pathData(points, false));
    });
    const finish = (event) => {
      if (!drawing) return;
      drawing = false;
      try {
        ui.overlay.releasePointerCapture(event.pointerId);
      } catch {}
      finishCircle();
    };
    ui.overlay.addEventListener("pointerup", finish);
    ui.overlay.addEventListener("pointercancel", finish);
    ui.overlay.addEventListener("wheel", () => {
      if (state === "circled") dismiss();
    }, { passive: true });
    ui.overlay.addEventListener("mousedown", (event) => {
      if (state === "circled") {
        event.preventDefault();
        dismiss();
      }
    });
  }

  function bounds(list) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const [x, y] of list) {
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  function inPolygon(x, y, poly) {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  }

  const overlaps = (r, box) => r.right > box.left && r.left < box.right && r.bottom > box.top && r.top < box.bottom;

  function blockFinder() {
    const cache = new Map();
    return (node) => {
      let element = node.parentElement;
      while (element && element !== document.body) {
        if (cache.has(element)) return cache.get(element);
        const display = getComputedStyle(element).display;
        if (!display.startsWith("inline") && display !== "contents") {
          cache.set(element, element);
          return element;
        }
        element = element.parentElement;
      }
      return document.body;
    };
  }

  function hidden(element) {
    const style = getComputedStyle(element);
    if (style.visibility === "hidden" || style.visibility === "collapse") return true;
    if (parseFloat(style.fontSize) < 2) return true;
    if (style.color === "transparent" || /rgba\([^)]*,\s*0\)$/.test(style.color)) return true;
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      if (parseFloat(getComputedStyle(node).opacity) < 0.05) return true;
    }
    return false;
  }

  function readArea(poly, box) {
    const within = (r) => inPolygon(r.left + r.width / 2, r.top + r.height / 2, poly);
    const range = document.createRange();
    const blockOf = blockFinder();
    const pieces = [];
    let codeChars = 0;
    let allChars = 0;
    const visibleCache = new Map();
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (visibleCache.has(parent)) return visibleCache.get(parent);
        let verdict = NodeFilter.FILTER_ACCEPT;
        if (parent.closest("script, style, noscript, template, textarea, ardia-loupe")) verdict = NodeFilter.FILTER_REJECT;
        else if (!overlaps(parent.getBoundingClientRect(), box)) verdict = NodeFilter.FILTER_REJECT;
        else if (hidden(parent)) verdict = NodeFilter.FILTER_REJECT;
        visibleCache.set(parent, verdict);
        return verdict;
      },
    });
    let words = 0;
    let index = -1;
    for (let node = walker.nextNode(); node && words < 6000; node = walker.nextNode()) {
      index += 1;
      range.selectNodeContents(node);
      const whole = range.getBoundingClientRect();
      if (!whole.width || !whole.height || !overlaps(whole, box)) continue;
      const lines = [...range.getClientRects()];
      const text = node.nodeValue;
      let picked = "";
      const fully =
        lines.length > 0 &&
        lines.every(
          (r) =>
            inPolygon(r.left, r.top, poly) &&
            inPolygon(r.right, r.top, poly) &&
            inPolygon(r.left, r.bottom, poly) &&
            inPolygon(r.right, r.bottom, poly),
        );
      if (fully) {
        picked = text;
        words += 1;
      } else if (lines.some((r) => overlaps(r, box))) {
        const found = [];
        const pattern = /\S+/g;
        let match;
        while ((match = pattern.exec(text)) && words < 6000) {
          words += 1;
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const r = range.getBoundingClientRect();
          if (r.width && within(r)) found.push(match[0]);
        }
        picked = found.join(" ");
      }
      if (!picked.trim()) continue;
      const code = Boolean(node.parentElement.closest("pre, code"));
      const pre = Boolean(node.parentElement.closest("pre"));
      const clean = pre ? picked : picked.replace(/\s+/g, " ");
      allChars += clean.length;
      if (code) codeChars += clean.length;
      pieces.push({ text: clean, block: blockOf(node), pre, whole: fully, index });
    }
    let text = "";
    let last = null;
    for (const piece of pieces) {
      if (last && piece.block !== last.block) text = `${text.replace(/[ \t]+$/, "")}\n`;
      else if (last && !piece.pre && !/\s$/.test(text) && !/^\s/.test(piece.text)) {
        const touching = last.whole && piece.whole && piece.index === last.index + 1;
        if (!touching) text += " ";
      }
      text += piece.text;
      last = piece;
    }
    text = text.replace(/\n{3,}/g, "\n\n").trim();
    const isCode = allChars > 0 && codeChars / allChars > 0.6;
    let visual = false;
    for (const media of document.querySelectorAll("img, picture, video, canvas, svg")) {
      const r = media.getBoundingClientRect();
      if (r.width < 24 || r.height < 24 || !overlaps(r, box)) continue;
      if (within(r) || (r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom)) {
        visual = true;
        break;
      }
    }
    return { text: isCode ? "" : text, code: isCode ? text : "", visual };
  }

  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

  async function captureArea(box) {
    const pad = 6;
    const x = Math.max(0, box.left - pad);
    const y = Math.max(0, box.top - pad);
    const width = Math.min(window.innerWidth, box.right + pad) - x;
    const height = Math.min(window.innerHeight, box.bottom + pad) - y;
    if (width < 4 || height < 4) return null;
    if (document.visibilityState !== "visible" || !document.hasFocus()) return null;
    ui.root.style.visibility = "hidden";
    await nextFrame();
    await nextFrame();
    try {
      const value = await bridge.request("capture", { clip: { x, y, width, height }, url: location.href });
      return value && value.shot ? value.shot : null;
    } catch {
      return null;
    } finally {
      ui.root.style.visibility = "";
    }
  }

  function finishCircle() {
    const box = bounds(points);
    if (points.length < 4 || (box.width < 14 && box.height < 14)) {
      dismiss();
      return;
    }
    const poly = points.slice();
    ui.path.setAttribute("d", pathData(poly, true));
    ui.path.classList.add("done");
    state = "circled";
    const read = readArea(poly, box);
    const anchor = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
    target = {
      mode: "area",
      text: read.text,
      code: read.code,
      visual: read.visual,
      context: "",
      anchor,
      shot: null,
      shotReady: null,
      range: null,
    };
    const current = target;
    current.shotReady = captureArea(box).then((shot) => {
      current.shot = shot;
      return shot;
    });
    showBar(anchor, "area");
  }

  const MARK_TAG = /<\/?t(\d+)>/g;
  const INNER_MARK = /&lt;t(\d+)&gt;((?:(?!&lt;\/?t\d+&gt;)[\s\S])*)&lt;\/t\1&gt;/g;
  const MARK_BLOCK = /^(P|DIV|LI|UL|OL|DL|DT|DD|H[1-6]|TR|TABLE|BLOCKQUOTE|PRE|SECTION|ARTICLE|HEADER|FOOTER|FIGURE|FIGCAPTION)$/;
  const MARK_INLINE = /^(B|STRONG|I|EM|U|S|DEL|INS|MARK|CODE|KBD|SAMP|VAR|SUB|SUP|SMALL|CITE|Q|ABBR|DFN)$/;
  const MARK_SELECTOR = "a[href], b, strong, i, em, u, s, del, ins, mark, code, kbd, samp, var, sub, sup, small, cite, q, abbr, dfn";

  const unmark = (source) => source.replace(MARK_TAG, "");

  const markable = (node) => MARK_INLINE.test(node.tagName) || (node.tagName === "A" && node.hasAttribute("href"));

  function markedSelection(range) {
    const common = range.commonAncestorContainer;
    const root = common.nodeType === 1 ? common : common.parentElement;
    if (!root || !root.querySelector(MARK_SELECTOR)) return null;
    const nodes = [];
    let out = "";
    const piece = (node) => {
      const value = node.nodeValue || "";
      const end = node === range.endContainer ? range.endOffset : value.length;
      const start = node === range.startContainer ? range.startOffset : 0;
      return value.slice(start, end).replace(/\s+/g, " ");
    };
    const visit = (node) => {
      if (!range.intersectsNode(node)) return;
      if (node.nodeType === 3) {
        out += piece(node);
        return;
      }
      if (node.nodeType !== 1 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(node.tagName)) return;
      if (node.checkVisibility && !node.checkVisibility()) return;
      if (node.tagName === "BR") {
        out += "\n";
        return;
      }
      const block = MARK_BLOCK.test(node.tagName);
      if (block && out && !out.endsWith("\n")) out += "\n";
      const before = out.length;
      for (const child of node.childNodes) visit(child);
      if (markable(node)) {
        const inner = out.slice(before);
        const label = inner.replace(/\s+/g, " ").trim();
        if (label && !inner.includes("\n")) {
          nodes.push(node);
          const lead = /^\s/.test(inner) ? " " : "";
          const tail = /\s$/.test(inner) ? " " : "";
          out = `${out.slice(0, before)}${lead}<t${nodes.length}>${label}</t${nodes.length}>${tail}`;
        }
      }
      if (block && !out.endsWith("\n")) out += "\n";
    };
    for (const child of root.childNodes) visit(child);
    if (nodes.length === 0) return null;
    const text = out
      .replace(/ *\n */g, "\n")
      .replace(/ {2,}/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return text ? { text, nodes } : null;
  }

  function tighten(range) {
    const common = range.commonAncestorContainer;
    if (common.nodeType === 3) return;
    const walker = document.createTreeWalker(common, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) =>
        range.intersectsNode(node) && /\S/.test(node.nodeValue || "") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
    });
    const first = walker.nextNode();
    if (!first) return;
    let last = first;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) last = node;
    if (range.startContainer !== first) range.setStart(first, 0);
    if (range.endContainer !== last) range.setEnd(last, last.nodeValue.length);
  }

  function markedFragment(source, nodes) {
    const root = { index: 0, children: [] };
    const stack = [root];
    let last = 0;
    for (const match of source.matchAll(MARK_TAG)) {
      if (match.index > last) stack[stack.length - 1].children.push(source.slice(last, match.index));
      last = match.index + match[0].length;
      const index = Number(match[1]);
      if (!match[0].startsWith("</")) {
        stack.push({ index, children: [] });
        continue;
      }
      const at = stack.map((frame) => frame.index).lastIndexOf(index);
      if (at <= 0) continue;
      while (stack.length > at + 1) {
        const open = stack.pop();
        stack[stack.length - 1].children.push(...open.children);
      }
      const frame = stack.pop();
      stack[stack.length - 1].children.push({ node: nodes[index - 1], children: frame.children });
    }
    if (last < source.length) stack[stack.length - 1].children.push(source.slice(last));
    while (stack.length > 1) {
      const open = stack.pop();
      stack[stack.length - 1].children.push(...open.children);
    }
    const build = (children, into) => {
      for (const child of children) {
        if (typeof child === "string") {
          into.append(child);
        } else if (child.node) {
          const copy = child.node.cloneNode(false);
          copy.removeAttribute("id");
          build(child.children, copy);
          into.append(copy);
        } else {
          build(child.children, into);
        }
      }
    };
    const fragment = document.createDocumentFragment();
    build(root.children, fragment);
    return fragment;
  }


  const MARK_TAGS = {
    A: ['<span class="ref">', "</span>"],
    B: ["<strong>", "</strong>"],
    STRONG: ["<strong>", "</strong>"],
    I: ["<em>", "</em>"],
    EM: ["<em>", "</em>"],
    CITE: ["<em>", "</em>"],
    DFN: ["<em>", "</em>"],
    VAR: ["<em>", "</em>"],
    CODE: ["<code>", "</code>"],
    KBD: ["<code>", "</code>"],
    SAMP: ["<code>", "</code>"],
    U: ["<u>", "</u>"],
    INS: ["<u>", "</u>"],
    S: ["<s>", "</s>"],
    DEL: ["<s>", "</s>"],
    MARK: ["<mark>", "</mark>"],
    SUB: ["<sub>", "</sub>"],
    SUP: ["<sup>", "</sup>"],
  };

  function renderMarks(html) {
    const nodes = target && target.marked ? target.marked.nodes : [];
    let current = html;
    for (let pass = 0; pass < 8; pass++) {
      const next = current.replace(INNER_MARK, (_, index, words) => {
        const node = nodes[Number(index) - 1];
        const tags = node ? MARK_TAGS[node.tagName] : null;
        return tags ? `${tags[0]}${words}${tags[1]}` : words;
      });
      if (next === current) break;
      current = next;
    }
    return current.replace(/&lt;\/?t\d+&gt;/g, "");
  }


  function selectionTarget() {
    if (!settings.selectionBar) return null;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
    const text = selection.toString().trim();
    if (text.length < 2) return null;
    const active = document.activeElement;
    if (active && (active.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))) return null;
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (!rect.width && !rect.height) return null;
    const container = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    const code = container && container.closest && container.closest("pre, code") ? text : "";
    let context = "";
    const block = container && container.closest ? container.closest("p, li, td, blockquote, pre, article, section, div") : null;
    if (block) {
      const full = (block.innerText || "").trim();
      if (full.length > text.length + 20) {
        const at = full.indexOf(text.slice(0, 60));
        const start = Math.max(0, (at < 0 ? 0 : at) - 1000);
        context = full.slice(start, start + 2400);
      }
    }
    const marked = code ? null : markedSelection(range);
    return {
      mode: "selection",
      marked,
      text: code ? "" : text,
      code,
      visual: false,
      context,
      anchor: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      rects: [...range.getClientRects()].filter((r) => r.width > 0),
      shot: null,
      shotReady: Promise.resolve(null),
      range: range.cloneRange(),
    };
  }

  function button(label, run) {
    const node = el("button", "", label);
    node.addEventListener("mousedown", (event) => event.preventDefault());
    node.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      run(node);
    });
    return node;
  }

  function place(node, anchor, preferAbove) {
    const width = node.offsetWidth;
    const height = node.offsetHeight;
    const gap = 10;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let top;
    const below = anchor.bottom + gap;
    const above = anchor.top - gap - height;
    if (preferAbove) top = above >= 8 ? above : below + height <= vh - 8 ? below : Math.max(8, Math.min(vh - height - 8, anchor.top + 8));
    else top = below + height <= vh - 8 ? below : above >= 8 ? above : Math.max(8, vh - height - 8);
    const left = Math.max(8, Math.min(vw - width - 8, anchor.left));
    node.style.top = `${Math.round(top)}px`;
    node.style.left = `${Math.round(left)}px`;
    node.style.bottom = "";
  }

  function perform(action, node, mode) {
    if (!target) return;
    if (action.kind === "copy") {
      const saved = node.innerHTML;
      node.classList.add("busy");
      copyTarget().then((ok) => {
        node.classList.remove("busy");
        if (!ok) return;
        if (node.classList.contains("glyph")) node.innerHTML = ICON_DONE;
        else node.textContent = t().copied;
        setTimeout(() => {
          if (mode === "selection") dismiss();
          else node.innerHTML = saved;
        }, 700);
      });
      return;
    }
    if (action.kind === "url") {
      const value = target.code || target.text || "";
      const url = (action.template || "")
        .trim()
        .replace(/\{language\}/g, encodeURIComponent(settings.language))
        .replace(/\{(text|code)\}/g, encodeURIComponent(value));
      if (/^https?:\/\//i.test(url)) window.open(url, "_blank", "noopener");
      dismiss();
      return;
    }
    run({ title: action.name, instruction: action.template || action.name });
  }

  function showBar(anchor, mode) {
    mount();
    const s = t();
    ui.bar.replaceChildren();
    const actions = (mode === "selection" ? settings.textActions : settings.areaActions) || [];
    const hasText = Boolean(target && (target.text || target.code));
    for (const action of actions) {
      if (!action || !action.name || !action.name.trim()) continue;
      if (action.kind === "url" && !hasText) continue;
      if (action.kind === "copy" && !hasText && mode !== "area") continue;
      const node = button(action.name, (current) => perform(action, current, mode));
      const svg =
        settings.barStyle === "names" ? "" : iconSvg(action.icon) || (settings.barStyle === "icons" ? iconSvg("sparkles") : "");
      if (svg && settings.barStyle === "icons") {
        node.classList.add("glyph");
        node.innerHTML = svg;
        node.title = action.name;
        node.setAttribute("aria-label", action.name);
      } else if (svg) {
        node.classList.add("labelled");
        node.innerHTML = svg;
        node.append(action.name);
      }
      ui.bar.append(node);
    }
    if (ui.bar.childElementCount > 0) ui.bar.append(el("div", "sep"));
    const input = el("input");
    input.placeholder = s.askPlaceholder;
    input.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.key === "Enter" && input.value.trim()) run({ title: s.ask, question: input.value.trim() });
      if (event.key === "Escape") dismiss();
    });
    const askButton = el("button", "gear");
    askButton.innerHTML = ICON_ASK;
    askButton.title = s.askPlaceholder;
    askButton.addEventListener("mousedown", (event) => event.preventDefault());
    askButton.addEventListener("click", (event) => {
      event.stopPropagation();
      askButton.replaceWith(input);
      place(ui.bar, anchor, mode === "selection");
      input.focus({ preventScroll: true });
    });
    ui.bar.append(mode === "area" ? input : askButton);
    const gear = el("button", "gear");
    gear.innerHTML = ICON_GEAR;
    gear.title = s.settings;
    gear.addEventListener("mousedown", (event) => event.preventDefault());
    gear.addEventListener("click", (event) => {
      event.stopPropagation();
      openSettings();
    });
    ui.bar.append(gear);
    ui.bar.classList.remove("away");
    reveal(ui.bar);
    place(ui.bar, anchor, mode === "selection");
    if (mode === "area") setTimeout(() => input.focus({ preventScroll: true }), 30);
  }

  async function copyTarget() {
    if (!target) return false;
    const value = target.code || target.text;
    try {
      if (value) {
        await navigator.clipboard.writeText(value);
        return true;
      }
      const shot = target.shot || (await target.shotReady);
      if (!shot) return false;
      const image = await bridge.request("shot", { shot });
      if (!image || !image.data) return false;
      const png = await toPng(`data:${image.mime};base64,${image.data}`);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      return true;
    } catch {
      return false;
    }
  }

  function toPng(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext("2d").drawImage(img, 0, 0);
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("png"))), "image/png");
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  const escapeHtml = (text) =>
    text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function inline(text) {
    return renderMarks(escapeHtml(text))
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s).,!?:;]|$)/g, "$1<em>$2</em>")
      .replace(/(^|[\s(])_([^_\s][^_]*)_(?=[\s).,!?:;]|$)/g, "$1<em>$2</em>");
  }

  function markdown(source) {
    const lines = source.replace(/\r/g, "").split("\n");
    const html = [];
    let list = null;
    let para = [];
    const flushPara = () => {
      if (para.length) html.push(`<p>${para.map(inline).join("<br>")}</p>`);
      para = [];
    };
    const flushList = () => {
      if (list) html.push(`<${list.type}>${list.items.map((item) => `<li>${inline(item)}</li>`).join("")}</${list.type}>`);
      list = null;
    };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fence = /^\s*```/.exec(line);
      if (fence) {
        flushPara();
        flushList();
        const body = [];
        i += 1;
        while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++]);
        html.push(`<pre><code>${escapeHtml(body.join("\n"))}</code></pre>`);
        continue;
      }
      const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
      const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
      const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);
      if (bullet || numbered) {
        flushPara();
        const type = bullet ? "ul" : "ol";
        if (!list || list.type !== type) {
          flushList();
          list = { type, items: [] };
        }
        list.items.push((bullet || numbered)[1]);
      } else if (heading) {
        flushPara();
        flushList();
        html.push(`<h4>${inline(heading[1])}</h4>`);
      } else if (!line.trim()) {
        flushPara();
        flushList();
      } else if (list && /^\s{2,}\S/.test(line)) {
        list.items[list.items.length - 1] += ` ${line.trim()}`;
      } else {
        flushList();
        para.push(line);
      }
    }
    flushPara();
    flushList();
    return html.join("");
  }

  function quoteOf(current) {
    const source = current.code || current.text;
    if (source) return source.replace(/\s+/g, " ").slice(0, 120);
    return current.mode === "area" ? `${t().area} (${t().image})` : "";
  }

  function buildCard(current) {
    const s = t();
    ui.card.replaceChildren();
    const head = el("div", "head");
    const title = el("div", "title");
    const quote = el("div", "quote", quoteOf(current));
    const copy = el("button", "icon");
    copy.innerHTML = ICON_COPY;
    copy.title = s.copyAnswer;
    const close = el("button", "icon");
    close.innerHTML = ICON_CLOSE;
    close.title = s.close;
    const gear = el("button", "icon");
    gear.innerHTML = ICON_GEAR;
    gear.title = s.settings;
    gear.addEventListener("click", () => openSettings());
    head.append(title, quote, copy, gear, close);
    const body = el("div", "body");
    const foot = el("div", "foot");
    const input = el("input");
    input.placeholder = s.followUp;
    const stop = el("button", "", s.stop);
    const replace = el("button", "", s.replace);
    replace.hidden = true;
    foot.append(input, replace, stop);
    ui.card.append(head, body, foot);
    close.addEventListener("click", () => dismiss());
    copy.addEventListener("click", () => {
      if (!ask || !ask.text) return;
      navigator.clipboard.writeText(unmark(ask.text)).then(() => {
        copy.innerHTML = ICON_DONE;
        setTimeout(() => (copy.innerHTML = ICON_COPY), 900);
      }, () => {});
    });
    stop.addEventListener("click", () => {
      if (!ask || ask.finished) return;
      stopAsk();
      ask.stopped = true;
      render();
    });
    replace.addEventListener("click", () => {
      if (!ask || !ask.text || !current.range) return;
      try {
        const range = current.range;
        tighten(range);
        range.deleteContents();
        const plain = ask.text
          .trim()
          .replace(/\*\*([^*]+)\*\*/g, "$1")
          .replace(/`([^`]+)`/g, "$1");
        const nodes = current.marked ? current.marked.nodes : [];
        range.insertNode(nodes.length ? markedFragment(plain, nodes) : document.createTextNode(unmark(plain)));
        replace.textContent = s.replaced;
        replace.disabled = true;
        window.getSelection()?.removeAllRanges();
      } catch {}
    });
    input.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.key === "Escape") dismiss();
      if (event.key === "Enter" && input.value.trim() && ask && ask.finished) {
        const question = input.value.trim();
        input.value = "";
        run({ title: t().ask, question }, true);
      }
    });
    ui.card.addEventListener("keydown", (event) => {
      if (event.key === "Escape") dismiss();
    });
    ui.parts = { title, body, input, stop, replace, quote };
  }

  function render() {
    if (!ask || !ui.parts) return;
    const { title, body, stop, replace } = ui.parts;
    title.textContent = ask.title;
    const html = [];
    for (const turn of ask.history) {
      html.push(`<p class="muted"><strong>›</strong> ${escapeHtml(turn.question)}</p>`, markdown(turn.answer));
    }
    if (ask.question) html.push(`<p class="muted"><strong>›</strong> ${escapeHtml(ask.question)}</p>`);
    if (ask.error) html.push(`<p class="error">${escapeHtml(ask.error)}</p>`);
    else if (ask.text) html.push(markdown(ask.text));
    if (ask.stopped) html.push(`<p class="muted">${escapeHtml(t().stopped)}</p>`);
    else if (!ask.finished) html.push('<div class="dots"><i></i><i></i><i></i></div>');
    const stick = body.scrollHeight - body.scrollTop - body.clientHeight < 30;
    body.innerHTML = html.join("");
    if (stick) body.scrollTop = body.scrollHeight;
    stop.hidden = ask.finished;
    replace.hidden = !(
      ask.finished &&
      !ask.error &&
      !ask.question &&
      ask.history.length === 0 &&
      target &&
      target.mode === "selection" &&
      target.range &&
      !target.code
    );
  }

  function sizeCard(anchor) {
    const vh = window.innerHeight;
    const gap = 10;
    const spaceBelow = vh - anchor.bottom - gap - 12;
    const spaceAbove = anchor.top - gap - 12;
    const card = ui.card;
    const width = card.offsetWidth;
    const vw = window.innerWidth;
    const left = Math.max(8, Math.min(vw - width - 8, anchor.left));
    card.style.left = `${Math.round(left)}px`;
    const roomy = 300;
    if (spaceBelow < roomy && spaceAbove < roomy) {
      const right = vw - anchor.right - gap - 8;
      const leftRoom = anchor.left - gap - 8;
      if (right >= width || leftRoom >= width) {
        const x = right >= width ? anchor.right + gap : anchor.left - gap - width;
        const top = Math.max(12, Math.min(anchor.top, vh - 320));
        card.style.left = `${Math.round(x)}px`;
        card.style.top = `${Math.round(top)}px`;
        card.style.bottom = "";
        card.style.maxHeight = `${Math.max(200, Math.min(560, vh - top - 12))}px`;
        return;
      }
    }
    if (spaceBelow >= 260 || spaceBelow >= spaceAbove) {
      card.style.top = `${Math.round(Math.min(anchor.bottom + gap, vh - 140))}px`;
      card.style.bottom = "";
      card.style.maxHeight = `${Math.max(140, Math.min(560, vh - Math.min(anchor.bottom + gap, vh - 140) - 12))}px`;
    } else {
      card.style.top = "";
      card.style.bottom = `${Math.round(vh - anchor.top + gap)}px`;
      card.style.maxHeight = `${Math.max(140, Math.min(560, spaceAbove))}px`;
    }
  }

  function newId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  async function run(spec, followUp) {
    if (!target) return;
    const current = target;
    const history = [];
    if (followUp && ask) {
      history.push(...ask.history);
      if (ask.text) history.push({ question: ask.question || ask.instruction || ask.title, answer: ask.text });
    } else {
      stopAsk();
    }
    hideBar();
    state = "answer";
    if (current.mode === "area") {
      conceal(ui.overlay);
      hideTrace();
    }
    if (current.mode === "selection") window.getSelection()?.removeAllRanges();
    const id = newId();
    ask = {
      id,
      title: spec.title || t().ask,
      instruction: spec.instruction || "",
      question: spec.question || "",
      text: "",
      error: "",
      finished: false,
      stopped: false,
      history,
    };
    const mine = ask;
    if (!followUp || !ui.parts || !shown(ui.card)) {
      buildCard(current);
      reveal(ui.card);
      sizeCard(current.anchor);
    }
    render();
    const needsImage = current.mode === "area" && (current.visual || !(current.text || current.code));
    const shot = needsImage || current.mode === "area" ? await current.shotReady : null;
    if (ask !== mine) return;
    const payload = {
      id,
      title: ask.title,
      instruction: ask.instruction,
      question: ask.question,
      mode: current.mode,
      text: current.marked ? current.marked.text : current.text,
      code: current.code,
      context: current.context,
      shot: shot || undefined,
      page: { url: location.href, title: document.title },
      history,
    };
    let result;
    try {
      result = await bridge.request("ask", payload);
    } catch (error) {
      result = { error: t().bridgeDown };
    }
    if (ask !== mine) return;
    mine.finished = true;
    if (result && result.cancelled) mine.stopped = true;
    else if (result && typeof result.text === "string") mine.text = result.text;
    else mine.error = (result && result.error) || t().bridgeDown;
    render();
    if (ui.parts && !followUp) ui.parts.input.focus({ preventScroll: true });
  }

  bridge.on("loupe:chunk", (payload) => {
    if (!ask || !payload || payload.id !== ask.id || ask.finished) return;
    ask.text += payload.text || "";
    render();
  });

  bridge.on("loupe:settings", (value) => {
    if (value && typeof value === "object") settings = { ...settings, ...value };
  });

  bridge.on("loupe:start", (payload) => {
    if (document.visibilityState !== "visible") return;
    if (payload && payload.url && payload.url !== location.href) return;
    startCircle();
  });

  let lastTap = 0;
  let armed = false;
  const MODIFIERS = ["Alt", "Shift", "Control", "Meta"];

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && state !== "idle") {
        event.preventDefault();
        event.stopPropagation();
        dismiss();
        return;
      }
      if (!event.isTrusted || event.key !== settings.hotkey || event.repeat) {
        armed = false;
        lastTap = 0;
        return;
      }
      armed = !MODIFIERS.some((key) => key !== settings.hotkey && event.getModifierState(key));
    },
    true,
  );

  window.addEventListener(
    "keyup",
    (event) => {
      if (!event.isTrusted || event.key !== settings.hotkey || !armed) return;
      armed = false;
      const now = performance.now();
      if (now - lastTap < 420) {
        lastTap = 0;
        if (state === "drawing") dismiss();
        else startCircle();
      } else {
        lastTap = now;
      }
    },
    true,
  );

  window.addEventListener(
    "mousedown",
    (event) => {
      lastTap = 0;
      if (inside(event)) return;
      if (state === "selbar" || state === "seldot" || state === "answer") dismiss();
    },
    true,
  );

  window.addEventListener(
    "mouseup",
    (event) => {
      if (inside(event) || state === "drawing" || state === "circled") return;
      setTimeout(() => {
        if (state === "answer" && ask) return;
        const next = selectionTarget();
        if (!next) {
          if (state === "selbar" || state === "seldot") dismiss();
          return;
        }
        dismiss();
        target = next;
        state = "seldot";
        showDot(next);
      }, 0);
    },
    true,
  );

  let followFrame = 0;
  const scheduleFollow = () => {
    if ((state !== "selbar" && state !== "seldot") || followFrame) return;
    followFrame = requestAnimationFrame(() => {
      followFrame = 0;
      followSelection();
    });
  };
  window.addEventListener("scroll", scheduleFollow, true);
  window.addEventListener("resize", scheduleFollow);
})();
