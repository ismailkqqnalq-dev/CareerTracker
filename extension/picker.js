// Her tıklamada sayfaya yeniden yüklenebilir; bu yüzden her şey bir IIFE içinde.
(() => {
  const FLAG = "__careerTrackerPicker";
  const MIN_TEXT = 200;
  if (globalThis[FLAG] || !document.body) return;
  globalThis[FLAG] = true;

  const body = document.body;
  const abort = new AbortController();
  let x = 0;
  let y = 0;
  let hasPointer = false;
  let origin = null; // farenin altındaki gerçek öğe
  let current = null; // vurgulanan bölüm
  let manual = false; // bölüm klavyeyle değiştirildi mi
  let frame = 0;
  let busy = false;

  // --- Arayüz: sayfanın CSS'inden etkilenmesin diye shadow root içinde ---
  const host = document.createElement("div");
  // CSSOM üzerinden yazılır; sayfanın CSP'si satır içi stili engelleyebilir.
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;";
  const root = host.attachShadow({ mode: "closed" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    div { box-sizing: border-box; font: 14px/1.4 system-ui, sans-serif; }
    .box { position: fixed; display: none; border: 2px solid #2563eb; background: rgba(37, 99, 235, .15); }
    .stack { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%);
      display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: calc(100vw - 32px); }
    .bar, .note { padding: 8px 14px; border-radius: 8px; color: #fff; background: #111827;
      box-shadow: 0 2px 8px rgba(0, 0, 0, .35); text-align: center; }
    .error { background: #b91c1c; }
    .note:empty { display: none; }
  `);
  root.adoptedStyleSheets = [sheet];

  const make = (className, role) => {
    const el = document.createElement("div");
    el.className = className;
    if (role) el.setAttribute("role", role);
    return el;
  };
  const box = make("box");
  const stack = make("stack");
  const status = make("note", "status");
  const alertBox = make("note error", "alert");
  const bar = make("bar");
  bar.setAttribute("role", "status");
  stack.append(status, alertBox, bar);
  root.append(box, stack);
  document.documentElement.appendChild(host);
  // Ekran okuyucu sonradan değişen bölgeyi okur; bu yüzden metin eklendikten sonra yazılır.
  setTimeout(() => {
    bar.textContent = "İlan bölümü seçili: Enter ya da tıkla aktar · ↑ ↓ büyüt/küçült · Esc vazgeç";
  }, 50);

  const show = (kind, text = "") => {
    status.textContent = kind === "status" ? text : "";
    alertBox.textContent = kind === "error" ? text : "";
  };

  // --- Bölüm seçimi ---
  const rawAt = (px, py) => {
    const el = document.elementFromPoint(px, py);
    if (!el) return null;
    return body.contains(el) ? el : body;
  };

  const climb = (el) => {
    let node = el;
    while (node !== body && node.textContent.length < MIN_TEXT) node = node.parentElement;
    return node;
  };

  const textLength = (el) => (el.innerText ?? "").trim().length;
  const inView = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  };

  // Başlangıç bölümü: ana içerik öğesi; yoksa gövdeden başlayıp metnin çoğunu taşıyan çocuğa inilir.
  const pickInitial = () => {
    let best = null;
    for (const el of body.querySelectorAll("main, article, [role='main']")) {
      if (inView(el) && textLength(el) >= MIN_TEXT && (!best || textLength(el) > textLength(best))) best = el;
    }
    if (best) return best;
    let node = body;
    for (;;) {
      const total = textLength(node);
      let top = null;
      for (const child of node.children) {
        if (inView(child) && (!top || textLength(child) > textLength(top))) top = child;
      }
      if (!top || textLength(top) < total * 0.6 || textLength(top) < MIN_TEXT) break;
      node = top;
    }
    return textLength(node) > 0 ? node : null;
  };

  // Küçültme (↓) için seçili bölümün içinde metni en çok taşıyan yoldan bir başlangıç noktası.
  const deepest = (el) => {
    let node = el;
    for (;;) {
      let top = null;
      for (const child of node.children) {
        if (!top || textLength(child) > textLength(top)) top = child;
      }
      if (!top || textLength(top) === 0) return node;
      node = top;
    }
  };

  const draw = () => {
    if (current && !current.isConnected) current = null;
    if (!current) {
      box.style.display = "none";
      return;
    }
    const r = current.getBoundingClientRect();
    Object.assign(box.style, {
      display: "block",
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    });
  };

  const refresh = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    const raw = hasPointer ? rawAt(x, y) : null;
    if (raw) {
      origin = raw;
      // Klavyeyle seçilen bölümün içinde kalan küçük fare hareketleri seçimi bozmasın.
      if (!(manual && current?.isConnected && current.contains(raw))) {
        manual = false;
        const next = climb(raw);
        if (next !== current) {
          current = next;
          show(null);
        }
      }
    }
    draw();
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(refresh);
  };

  const resize = (up) => {
    if (!current) return;
    if (up) {
      if (current === body || !current.parentElement) return;
      current = current.parentElement;
    } else {
      if (!origin || current === origin || !current.contains(origin)) return;
      let child = origin;
      while (child.parentElement !== current) child = child.parentElement;
      current = child;
    }
    manual = true;
    show(null);
    draw();
  };

  const select = async (event) => {
    if (busy) return;
    // detail 0: klavyeyle tetiklenen tıklama; koordinatı anlamsızdır.
    if (event.detail > 0) {
      x = event.clientX;
      y = event.clientY;
      hasPointer = true;
      refresh();
    }
    if (!current) return;

    const text = current.innerText ?? current.textContent ?? "";
    const problem = globalThis.CareerTrackerTransfer.findProblem(text);
    if (problem === "too_large") {
      show("error", "Bu bölüm çok uzun. ↓ ile küçült ya da daha küçük bir bölüm seç.");
      return;
    }
    if (problem === "empty") {
      show("error", "Bu bölümde yazı bulunamadı. Başka bir bölüm seç.");
      return;
    }

    busy = true;
    show("status", "CareerTracker'a aktarılıyor…");
    try {
      const reply = await chrome.runtime.sendMessage({ type: "careertracker:import", text });
      if (reply?.ok) {
        close();
        return;
      }
      show("error", "Aktarma yapılamadı. Sayfayı yenileyip eklentiye tekrar bas.");
    } catch {
      show("error", "Eklentiyle bağlantı kurulamadı. Eklenti yeniden yüklenmiş olabilir: sayfayı yenile ve eklentiye tekrar bas.");
    }
    busy = false;
  };

  const close = () => {
    abort.abort();
    cancelAnimationFrame(frame);
    host.remove();
    delete globalThis[FLAG];
  };

  // --- Olaylar ---
  const on = (type, handler, passive) =>
    window.addEventListener(type, handler, { capture: true, passive, signal: abort.signal });

  // Fare kıpırdamadan da çalışsın: uygun bir bölüm hemen vurgulanır. Kendiliğinden hiçbir şey aktarılmaz.
  current = pickInitial();
  if (current) {
    origin = deepest(current);
    draw();
  }

  on("pointermove", (e) => {
    x = e.clientX;
    y = e.clientY;
    hasPointer = true;
    schedule();
  }, true);
  on("scroll", schedule, true);
  on("resize", schedule, true);

  // Sayfanın bağlantıları ve kendi işleyicileri hiç çalışmasın.
  const swallow = (e) => {
    if (!e.isTrusted) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === "click") select(e);
  };
  for (const type of ["pointerdown", "mousedown", "mouseup", "pointerup", "click"]) {
    on(type, swallow, false);
  }

  // Sayfanın klavye işleyicileri bu tuşları görmesin.
  const KEYS = ["Escape", "Enter", "ArrowUp", "ArrowDown"];
  on("keyup", (e) => {
    if (!KEYS.includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, false);
  on("keypress", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, false);

  // Seçim modu kapandıktan sonra gelen tuş bırakma olayı da sayfaya ulaşmasın.
  const swallowKeyUp = (key) => {
    const handler = (e) => {
      if (e.key !== key) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      window.removeEventListener("keyup", handler, true);
    };
    window.addEventListener("keyup", handler, true);
    setTimeout(() => window.removeEventListener("keyup", handler, true), 1500);
  };

  on("keydown", (e) => {
    if (e.key === "Enter" || e.key === "Escape") swallowKeyUp(e.key);
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopImmediatePropagation();
      // Yalnızca gerçek tuş vuruşu aktarır; sayfanın üreteceği sahte olay aktaramaz.
      if (e.isTrusted && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) select({ detail: 0 });
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
      return;
    }
    const arrow = e.key === "ArrowUp" || e.key === "ArrowDown";
    if (!arrow || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    resize(e.key === "ArrowUp");
  }, false);
})();
