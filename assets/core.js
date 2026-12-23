/* 中国古代文学史（一）题库 · 核心 */
(function () {
  "use strict";

  /* ---------- 简繁归一 ---------- */
  const T2S = new Map();
  (function () {
    const s = window.T2S_PAIRS || "";
    for (let i = 0; i + 1 < s.length; i += 2) T2S.set(s[i], s[i + 1]);
  })();

  const PUNCT_RE = /[\s\u3000，。；：、？！“”‘’《》〈〉（）()「」『』【】…—－·,.;:?!'"<>\[\]~`]/g;

  function norm(s) {
    if (!s) return "";
    return s
      .replace(PUNCT_RE, "")
      .split("")
      .map((c) => T2S.get(c) || c)
      .join("");
  }

  /* ---------- DOM ---------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- 图标 ----------
     单色线性图标：统一 24 网格、1.5 描边、颜色跟随文字（currentColor）。
     页面里不再用 emoji 和字符箭头，需要图形的地方都从这里取。 */
  const ICONS = {
    back: '<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>',
    settings: '<path d="M4 7h10"/><path d="M18 7h2"/><path d="M4 17h4"/><path d="M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.3-4.3"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    exam: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h6"/><path d="M9 16h6"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="M9 7h6"/>',
    text: '<path d="M5 6h14"/><path d="M5 12h14"/><path d="M5 18h9"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-5"/><path d="M12 16V8"/><path d="M16 16v-8"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    redo: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
    download: '<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
    upload: '<path d="M12 15V4"/><path d="M7 8l5-5 5 5"/><path d="M5 20h14"/>',
    inbox: '<path d="M4 13l2-8h12l2 8v6H4z"/><path d="M4 13h5l1 3h4l1-3h5"/>',
    next: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
    pen: '<path d="M4 20h4L20 8l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  };
  const icon = (name, cls) => `<svg class="ico${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;

  let toastTimer = null;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("on"), 1800);
  }

  /* ---------- 存储 ---------- */
  const KEY = "gdwx.bank.v1";
  const DEFAULT_DB = () => ({
    history: [],
    mistakes: {},
    settings: {
      duration: 150,
      showPinyin: false,
      ai: { key: "", base: "https://api.deepseek.com", model: "deepseek-chat" },
    },
    stats: { started: 0, finished: 0 },
  });

  const DB = {
    data: DEFAULT_DB(),
    load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
          const d = JSON.parse(raw);
          this.data = Object.assign(DEFAULT_DB(), d);
          this.data.settings = Object.assign(DEFAULT_DB().settings, d.settings || {});
          this.data.settings.ai = Object.assign(DEFAULT_DB().settings.ai, (d.settings || {}).ai || {});
        }
      } catch (e) {
        console.warn("读取本地记录失败", e);
      }
    },
    save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.data));
      } catch (e) {
        toast("保存失败：浏览器存储空间不足");
      }
    },
  };

  /* ---------- 题库索引 ---------- */
  const INDEX = new Map();
  function buildIndex() {
    const add = (type, arr) => (arr || []).forEach((it) => INDEX.set(type + ":" + it.id, it));
    add("term", window.TERMS);
    add("fill", window.FILLS);
    add("short", window.SHORTS);
    add("essay", window.ESSAYS);
    add("recite", window.RECITES);
  }
  const getItem = (type, id) => INDEX.get(type + ":" + id) || null;

  /* ---------- 词库工具 ---------- */
  const shuffle = (a) => {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  };
  const sample = (a, n) => shuffle(a).slice(0, n);
  const uniqBy = (a, f) => {
    const seen = new Set();
    return a.filter((x) => {
      const k = f(x);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  function chapterList() {
    const set = new Set();
    (window.TERMS || []).forEach((x) => set.add(x.ch));
    (window.SHORTS || []).forEach((x) => set.add(x.ch));
    (window.ESSAYS || []).forEach((x) => set.add(x.ch));
    (window.RECITES || []).forEach((x) => set.add(x.ch));
    (window.FILLS || []).forEach((x) => set.add(x.ch));
    return Array.from(set);
  }

  /* ---------- 成绩 ---------- */
  function pct(n) {
    return Math.round(n * 100);
  }
  const r1 = (n) => Math.round(n * 10) / 10;
  // 增减统一写成 +6 / −2（用真正的减号，不拿连字符凑）
  function fmtDelta(d) {
    if (d == null || isNaN(d)) return "";
    const v = r1(d);
    return (v > 0 ? "+" : v < 0 ? "−" : "±") + Math.abs(v);
  }
  function fmtDate(ts) {
    const d = new Date(ts);
    const p = (x) => String(x).padStart(2, "0");
    return `${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  function fmtDay(ts) {
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }

  /* ---------- 路由 ---------- */
  const VIEWS = {};
  let currentView = "";

  // 返回栈：记录走过的路由，返回键优先回上一页；栈里没有目标时用各页声明的 fallback
  const NAV_STACK = [];
  let pendingBack = null;

  function routeOf() {
    const raw = (location.hash || "#/home").replace(/^#/, "");
    const [path, qs] = raw.split("?");
    return (path || "/home") + (qs ? "?" + qs : "");
  }

  function go(hash) {
    if (location.hash === "#" + hash) render();
    else location.hash = hash;
  }

  // fixed=true 时忽略返回栈，直接回 fallback（交卷后的成绩单回考试页只会被重定向回来）
  function goBack(fallback, fixed) {
    let target = "";
    if (!fixed) {
      if (NAV_STACK[NAV_STACK.length - 1] === routeOf()) NAV_STACK.pop();
      target = NAV_STACK[NAV_STACK.length - 1] || "";
    }
    if (!target) target = fallback || "/home";
    pendingBack = target; // 返回本身不再入栈，否则连按两次会原地打转
    go(target);
  }

  function render() {
    const route = routeOf();
    if (pendingBack !== null && route === pendingBack) pendingBack = null;
    else if (NAV_STACK[NAV_STACK.length - 2] === route) NAV_STACK.pop(); // 浏览器后退键
    else if (NAV_STACK[NAV_STACK.length - 1] !== route) {
      NAV_STACK.push(route);
      if (NAV_STACK.length > 60) NAV_STACK.shift();
    }

    const raw = (location.hash || "#/home").replace(/^#/, "");
    const [path, qs] = raw.split("?");
    const name = (path || "/home").replace(/^\//, "") || "home";
    if (window.APP && window.APP.stopTimer) window.APP.stopTimer();
    const fn = VIEWS[name] || VIEWS.home;
    currentView = name;
    const app = $("#app");
    app.innerHTML = "";
    app.onclick = null;
    app.oninput = null;
    app.onchange = null;
    try {
      fn(app, new URLSearchParams(qs || ""));
    } catch (e) {
      console.error(e);
      app.innerHTML = `<div class="empty">页面出错了：${esc(e.message)}</div>`;
    }
    window.scrollTo(0, 0);
  }

  /* ---------- 顶栏 ---------- */
  // back 传路由显示返回键，传 null 表示不显示（首页）；fixed 见 goBack；confirm 为点击时的确认文案
  function topBar(o) {
    const opt = o || {};
    const back = opt.back === undefined ? "/home" : opt.back;
    const title = opt.title || "中国古代文学史（一）";
    const sub = opt.sub === undefined ? "期末题库 · 复习使用" : opt.sub;
    const right =
      opt.right === undefined
        ? `<button class="iconbtn" data-nav="/settings" aria-label="设置" title="设置">${icon("settings")}</button>`
        : opt.right;
    const backBtn = back
      ? `<button class="iconbtn back" data-back="${esc(back)}"${opt.fixed ? ' data-back-fixed="1"' : ""}${
          opt.confirm ? ` data-back-confirm="${esc(opt.confirm)}"` : ""
        } aria-label="返回">${icon("back")}<span>返回</span></button>`
      : "";
    return `<div class="top">
      ${backBtn}
      <div class="brand">${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ""}</div>
      <div class="sp"></div>
      ${right}
    </div>`;
  }

  /* ---------- 首页 ---------- */
  function viewHome(root) {
    const counts = {
      term: (window.TERMS || []).length,
      fill: (window.FILLS || []).length,
      recite: (window.RECITES || []).length,
      short: (window.SHORTS || []).length,
      essay: (window.ESSAYS || []).length,
    };
    const totalQ = counts.term + counts.fill + counts.short + counts.essay;
    const textsN = (window.TEXTS || []).length;
    const groups = scopeGroups();
    const scopeN = groups.reduce((n, g) => n + g.texts.length, 0);
    const h = DB.data.history;
    const last = h[h.length - 1];
    const prev = h[h.length - 2];
    const wrongN = Object.keys(DB.data.mistakes).length;
    const best = h.reduce((m, x) => Math.max(m, x.total || 0), 0);
    const dur = DB.data.settings.duration;

    const statsLine = last
      ? `最近 ${last.total} 分${prev ? ` · 较上次 ${fmtDelta(last.total - prev.total)}` : ""} · 最高 ${best} 分 · 已完成 ${h.length} 次`
      : "还没有成绩，完成一次模拟考后这里会记录分数走势";

    // 最近 10 次分数的迷你走势
    const spark = h.length
      ? `<div class="spark">${h
          .slice(-10)
          .map((x) => `<i style="height:${Math.max(4, Math.min(100, x.total || 0))}%"></i>`)
          .join("")}</div>`
      : "";

    root.innerHTML = `${topBar({ back: null })}
    <div class="hero">
      <h1>考前复习</h1>
      <p>2026 期末卷 · 满分 100 分 · 限时 ${dur} 分钟</p>
    </div>
    <div class="grid">
      <div class="tile wide primary" data-nav="/exam">
        <div class="tilehead">${icon("exam")}<b>开始模拟考</b><span class="tag">100 分</span></div>
        <span>名词解释 5 · 填空 30 空 · 默写 3 选 1 · 简答 2 · 论述 2</span>
        <span>交卷后逐题对答案，填空和默写自动判分</span>
      </div>
      <div class="tile" data-nav="/lite">
        <div class="tilehead">${icon("book")}<b>背诵精简版</b></div>
        <span>${scopeN} 篇 / ${groups.length} 类，占全文 ${textsN ? Math.round((scopeN / textsN) * 100) : 0}%</span>
      </div>
      <div class="tile" data-nav="/dictation">
        <div class="tilehead">${icon("pen")}<b>默写模拟</b></div>
        <span>填空 30 空 + 默写 3 选 1，只考背诵题</span>
      </div>
      <div class="tile" data-nav="/practice">
        <div class="tilehead">${icon("layers")}<b>分章练习</b></div>
        <span>${totalQ} 题，按章节或题型抽题</span>
      </div>
      <div class="tile" data-nav="/mistakes">
        <div class="tilehead">${icon("flag")}<b>错题本</b></div>
        <span>${wrongN ? wrongN + " 道待复习" : "暂无错题"}</span>
      </div>
      <div class="tile" data-nav="/texts">
        <div class="tilehead">${icon("text")}<b>背诵篇目</b></div>
        <span>${textsN} 篇原文，可检索、可默写</span>
      </div>
      <div class="tile wide" data-nav="/stats">
        <div class="tilehead">${icon("chart")}<b>成绩统计</b>${last ? `<span class="tag">${last.total} 分</span>` : ""}</div>
        <span>${statsLine}</span>
        ${spark}
      </div>
    </div>
    <div class="statrow">
      <div><b>${counts.term}</b><span>名词解释</span></div>
      <div><b>${counts.fill}</b><span>填空</span></div>
      <div><b>${counts.recite}</b><span>默写</span></div>
      <div><b>${counts.short}</b><span>简答</span></div>
      <div><b>${counts.essay}</b><span>论述</span></div>
    </div>
    <div class="foot">题库依据：课堂笔记（神话、《诗经》、毛诗序、《尚书》、《左传》）· 背诵文本 · 2026 题型说明</div>`;
  }

  /* ---------- 背诵篇目 ---------- */
  // 篇目原文按「段」存（lines），这里再切到句子级：标点留在句尾，段落之间空一行
  // 「……」是原文省略标记，不是正文，直接丢掉
  function splitSentences(lines) {
    const out = [];
    let para = 0;
    (lines || []).forEach((line) => {
      const text = String(line || "").trim();
      if (!text || /^[…·.\s]+$/.test(text)) return;
      para += 1;
      (text.match(/[^。！？；]+[。！？；]*/g) || []).forEach((part) => {
        const s = part.trim();
        if (s) out.push({ text: s, para });
      });
    });
    return out;
  }

  function sentenceTextOf(x) {
    const sents = splitSentences(x.lines && x.lines.length ? x.lines : [x.text]);
    return sents.map((s, i) => (i && s.para !== sents[i - 1].para ? "\n\n" : i ? "\n" : "") + s.text).join("");
  }

  /* ---------- 注音：点字在上方显示拼音 ---------- */
  const CJK_RE = /[\u3400-\u9fff]/;
  const textByTitle = (title) => (window.TEXTS || []).find((t) => t.title === title) || null;

  function pinyinInfoOf(title) {
    const info = (window.PINYIN_TEXTS || {})[title];
    if (!info) return null;
    return { py: info.py ? info.py.split(" ") : [], notes: info.notes || {} };
  }

  // 每个汉字包一层 .pyc，拼音放在 data-py 里由 CSS ::after 显示，不进入可选中文本
  function poemHTML(x) {
    const display = sentenceTextOf(x);
    const info = pinyinInfoOf(x.title);
    const py = info ? info.py : [];
    let idx = 0;
    let out = "";
    for (const ch of display) {
      if (ch === "\n") {
        out += "\n";
        continue;
      }
      const p = (py[idx] || "").trim();
      if (CJK_RE.test(ch)) {
        out += `<span class="pyc" data-i="${idx}" data-ch="${esc(ch)}"${p ? ` data-py="${esc(p)}"` : ""}>${esc(ch)}</span>`;
      } else {
        out += esc(ch);
      }
      idx++;
    }
    return out;
  }

  function titemHTML(x) {
    return `<div class="titem" data-ti="${esc(x.title)}">
      <div class="thead"><b>${esc(x.title)}</b><span class="meta">${x.text.length} 字</span>${icon("chevron", "chev")}</div>
      <div class="tbody" hidden></div>
      <div class="actions" hidden><button class="btn small" data-recite="${esc(x.title)}">默写自测</button></div>
    </div>`;
  }

  function ensurePyBar() {
    let bar = document.getElementById("pybar");
    if (bar) return bar;
    bar = document.createElement("div");
    bar.id = "pybar";
    bar.className = "pybar";
    bar.hidden = true;
    document.body.appendChild(bar);
    return bar;
  }
  function hidePyBar(clearActive) {
    const bar = document.getElementById("pybar");
    if (bar) {
      bar.hidden = true;
      bar.innerHTML = "";
    }
    if (clearActive) $$(".pyc.on").forEach((el) => el.classList.remove("on"));
  }

  // 展开时才渲染原文，避免首屏生成上万个注音节点
  function syncTitem(it, open) {
    const body = it.querySelector(".tbody");
    const act = it.querySelector(".actions");
    body.hidden = !open;
    act.hidden = !open;
    if (!open) {
      const active = it.querySelector(".pyc.on");
      if (active) hidePyBar(true);
    } else if (body.dataset.rendered !== "1") {
      const t = textByTitle(it.dataset.ti);
      if (t) body.innerHTML = poemHTML(t);
      body.dataset.rendered = "1";
    }
    it.classList.toggle("open", open);
  }

  // 单个字所在的那一句，作为解释面板的上下文
  function sentenceAround(title, idx) {
    const t = textByTitle(title);
    if (!t) return "";
    const flat = sentenceTextOf(t).replace(/\n/g, "");
    let a = idx, b = idx + 1;
    while (a > 0 && !/[。！？；]/.test(flat[a - 1])) a--;
    while (b < flat.length && !/[。！？；]/.test(flat[b])) b++;
    if (b < flat.length && /[。！？；]/.test(flat[b])) b++;
    return flat.slice(a, b);
  }

  // 把某个注音字包成 openExplain 需要的结构（与长按选区同一套）
  function charExplainState(it, idx, ch) {
    const title = it.dataset.ti || "";
    const t = textByTitle(title);
    return { text: ch || "", title, book: (t && t.book) || "", context: sentenceAround(title, idx), start: idx };
  }

  function togglePinyin(c) {
    const it = c.closest(".titem");
    if (!it) return;
    const was = c.classList.contains("on");
    hidePyBar(true);
    if (was) return;
    hideSelBar();
    c.classList.add("on");
    const pin = pinyinInfoOf(it.dataset.ti);
    const idx = +c.dataset.i;
    const ch = c.dataset.ch || c.textContent;
    const py = (pin && pin.py[idx]) || c.dataset.py || "";
    const note = (pin && pin.notes[String(idx)]) || "";
    const alts = ((window.PINYIN_ALTS || {})[ch] || []).filter((r) => r && r !== py);
    let h = `<b>${esc(ch)}</b><span class="pybig">${esc(py)}</span>`;
    if (note) h += `<span class="pynote">${esc(note)}</span>`;
    if (alts.length) h += `<span class="pyalt">多音字，另读：${esc(alts.slice(0, 6).join("、"))}</span>`;
    h += `<span class="pyhint">查解释 ›</span>`;
    const bar = ensurePyBar();
    bar.innerHTML = h;
    bar.hidden = false;
    bar.onclick = () => openExplain(charExplainState(it, idx, ch));
  }

  // 点篇名展开原文；点汉字显示拼音；点「默写自测」跳转
  function bindTextList(list) {
    list.addEventListener("click", (e) => {
      const rc = e.target.closest("[data-recite]");
      if (rc) {
        e.stopPropagation();
        go("/recite?t=" + encodeURIComponent(rc.dataset.recite));
        return;
      }
      const pyc = e.target.closest(".pyc");
      if (pyc) {
        e.stopPropagation();
        const sel = window.getSelection && String(window.getSelection() || "").trim();
        if (sel) return; // 长按选词时不切换拼音
        // 已经点开读音时，再点字上方那个拼音小框 = 查解释（小框浮在字的上沿之上）
        const rect = pyc.getBoundingClientRect();
        if (pyc.classList.contains("on") && e.clientY > 0 && e.clientY < rect.top + 1) {
          const it = pyc.closest(".titem");
          openExplain(charExplainState(it, +pyc.dataset.i, pyc.dataset.ch || pyc.textContent));
          return;
        }
        togglePinyin(pyc);
        return;
      }
      const it = e.target.closest(".titem");
      if (!it) return;
      syncTitem(it, it.querySelector(".tbody").hidden);
    });
  }

  /* ---------- 字词解释：长按选词 → 本地字词库 + AI 详解 + 在线词典 ---------- */
  const EXPLAIN_CACHE_KEY = "gdwx.explain.v1";
  const SEL_TRIM_RE = /^[，。；：、？！“”‘’《》〈〉（）()「」『』…—·\s]+|[，。；：、？！“”‘’《》〈〉（）()「」『』…—·\s]+$/g;
  let glossDict = null;
  let selState = null;
  let selTimer = null;
  const sheet = { mask: null, body: null, state: null };

  function buildGlossDict() {
    if (glossDict) return glossDict;
    const seen = new Set();
    const list = [];
    const add = (w, py, def, note, src) => {
      w = String(w || "").trim();
      if (!w || seen.has(w)) return;
      seen.add(w);
      list.push({ w, py: py || "", def: String(def || ""), note: note || "", src: src || "" });
    };
    (window.GLOSS || []).forEach((g) => add(g.w, g.py, g.def, g.note, "字词库"));
    (window.TERMS || []).forEach((t) => {
      const w = String(t.term || "").replace(/^《|》$/g, "");
      add(w, "", t.answer, "", "名词解释");
      add(t.term, "", t.answer, "", "名词解释");
    });
    (window.ESSAYS || []).forEach((e) => (e.terms || []).forEach((t) => add(t.w, "", t.a, "", "论述字词")));
    list.sort((a, b) => b.w.length - a.w.length);
    glossDict = list;
    return list;
  }

  function lookupGloss(q) {
    const text = String(q || "").replace(PUNCT_RE, "");
    if (!text) return [];
    const dict = buildGlossDict();
    const byW = new Map(dict.map((e) => [e.w, e]));
    const out = [];
    const push = (e) => {
      if (e && out.indexOf(e) < 0) out.push(e);
    };
    if (byW.has(text)) push(byW.get(text));
    if (text.length > 1) dict.forEach((e) => { if (e.w.length >= 2 && text.indexOf(e.w) >= 0) push(e); });
    // 正向最长匹配，把长句切成词条
    let i = 0;
    while (i < text.length) {
      let hit = null;
      for (const e of dict) {
        if (e.w.length <= text.length - i && text.startsWith(e.w, i)) { hit = e; break; }
      }
      if (hit) {
        push(hit);
        i += hit.w.length;
      } else i += 1;
    }
    return out.slice(0, 12);
  }

  function readExplainCache() {
    try { return JSON.parse(localStorage.getItem(EXPLAIN_CACHE_KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function writeExplainCache(obj) {
    try { localStorage.setItem(EXPLAIN_CACHE_KEY, JSON.stringify(obj)); } catch (e) {}
  }
  function hashStr(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  function ensureExplainUI() {
    if (sheet.mask) return;
    const bar = document.createElement("div");
    bar.id = "selbar";
    bar.className = "selbar";
    bar.hidden = true;
    bar.innerHTML = `<span class="selbar-txt"></span><button type="button" class="btn small primary" id="selExplain">解释</button>`;
    document.body.appendChild(bar);

    const mask = document.createElement("div");
    mask.id = "sheetMask";
    mask.className = "sheet-mask";
    mask.hidden = true;
    mask.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="字词解释">
      <div class="sheet-head"><b>字词解释</b><button type="button" class="btn small ghost" id="sheetClose">关闭</button></div>
      <div class="sheet-body" id="sheetBody"></div>
    </div>`;
    document.body.appendChild(mask);
    sheet.mask = mask;
    sheet.body = mask.querySelector("#sheetBody");

    bar.querySelector("#selExplain").addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const st = selState;
      hideSelBar();
      if (st) openExplain(st);
    });
    mask.addEventListener("click", (e) => { if (e.target === mask) closeSheet(); });
    mask.querySelector("#sheetClose").addEventListener("click", closeSheet);
    sheet.body.addEventListener("click", (e) => { if (e.target.closest("[data-nav]")) closeSheet(); });
  }

  function hideSelBar() {
    const bar = document.getElementById("selbar");
    if (bar) bar.hidden = true;
  }
  function closeSheet() {
    if (!sheet.mask) return;
    sheet.mask.hidden = true;
    sheet.body.innerHTML = "";
    sheet.state = null;
    hideSelBar();
    try { const s = window.getSelection(); if (s) s.removeAllRanges(); } catch (e) {}
  }

  // 判断当前选区是不是在展开的篇目原文里，并提取选中文字、上下文与来源
  function selectionInPoem() {
    const sel = window.getSelection ? window.getSelection() : null;
    if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
    const raw = String(sel.toString() || "");
    if (!raw.trim()) return null;
    const range = sel.getRangeAt(0);
    const nodeOf = (n) => (n && n.nodeType === 3 ? n.parentElement : n);
    const sEl = nodeOf(range.startContainer);
    const eEl = nodeOf(range.endContainer);
    const body = sEl && sEl.closest ? sEl.closest(".tbody") : null;
    const endBody = eEl && eEl.closest ? eEl.closest(".tbody") : null;
    if (!body || body !== endBody) return null;
    const text = raw.replace(/\s+/g, "").replace(SEL_TRIM_RE, "");
    if (!text) return null;
    const item = body.closest(".titem");
    const title = item ? item.dataset.ti : "";
    const t = textByTitle(title);
    const display = t ? sentenceTextOf(t) : "";
    const flat = display.replace(/\n/g, "");
    const flatAt = flat.indexOf(text);
    let context = text;
    if (flatAt >= 0) {
      // 上下文按原文（含分行）截取；start 返回注音数组下标（不含换行）
      const dpos = display.replace(/\n/g, "").length === display.length ? flatAt : display.indexOf(text);
      if (dpos >= 0) {
        let a = dpos, b = dpos + text.length;
        while (a > 0 && !/[。！？；\n]/.test(display[a - 1])) a--;
        while (b < display.length && !/[。！？；\n]/.test(display[b])) b++;
        if (b < display.length && /[。！？；]/.test(display[b])) b++;
        context = display.slice(a, b).replace(/\s+/g, "");
      }
    }
    return { text, title, book: (t && t.book) || "", context, start: flatAt };
  }

  function refreshSelBar() {
    ensureExplainUI();
    if (sheet.mask && !sheet.mask.hidden) return;
    const st = selectionInPoem();
    const bar = document.getElementById("selbar");
    if (!st) {
      hideSelBar();
      return;
    }
    selState = st;
    hidePyBar(true);
    bar.querySelector(".selbar-txt").textContent = st.text.length > 12 ? st.text.slice(0, 12) + "…" : st.text;
    bar.hidden = false;
  }

  // 给选中内容拼一行拼音（逐字），取不到就留空；start 为不含换行的注音下标
  function pinyinOfSelection(title, start, text) {
    const pin = pinyinInfoOf(title);
    const t = textByTitle(title);
    if (!pin || !t) return "";
    const flat = sentenceTextOf(t).replace(/\n/g, "");
    let at = flat.indexOf(text, Math.max(0, start - 2));
    if (at < 0) at = flat.indexOf(text);
    if (at < 0) return "";
    const out = [];
    let di = at;
    for (const ch of text) {
      if (flat[di] !== ch) {
        const k = flat.indexOf(ch, di);
        if (k >= 0 && k - di < 4) di = k;
        else continue;
      }
      const p = (pin.py[di] || "").trim();
      if (CJK_RE.test(ch) && p) out.push(ch + " " + p);
      di++;
    }
    return out.join("  ");
  }

  function openExplain(st) {
    ensureExplainUI();
    sheet.state = st;
    const cfg = DB.data.settings.ai || {};
    const local = lookupGloss(st.text);
    const pyLine = pinyinOfSelection(st.title, st.start, st.text);
    const qForLink = st.text.length <= 10 ? st.text : ((local[0] && local[0].w) || st.text.slice(0, 8));
    const localHTML = local.length
      ? local
          .map(
            (e) => `<div class="gloss"><div class="gloss-head"><b>${esc(e.w)}</b>${e.py ? `<span class="gloss-py">${esc(e.py)}</span>` : ""}${
              e.src ? `<span class="tag">${esc(e.src)}</span>` : ""
            }</div><div class="gloss-def">${esc(e.def)}</div>${e.note ? `<div class="gloss-note">${esc(e.note)}</div>` : ""}</div>`
          )
          .join("")
      : `<div class="muted" style="margin:0">本地字词库暂未直接收录这个词语${cfg.key ? "，正在请 AI 结合语境解释。" : "，可以试试 AI 详解或在线词典。"}</div>`;
    const links = `<div class="gloss-links"><a class="btn small" href="https://www.zdic.net/hans/${encodeURIComponent(qForLink)}" target="_blank" rel="noopener">汉典</a><a class="btn small" href="https://hanyu.baidu.com/s?wd=${encodeURIComponent(qForLink)}" target="_blank" rel="noopener">百度汉语</a></div>`;
    sheet.body.innerHTML = `
      <div class="sel-preview">
        <div class="sel-word">${esc(st.text)}</div>
        ${pyLine ? `<div class="sel-py">${esc(pyLine)}</div>` : ""}
        <div class="tiny">${esc(st.book ? st.book + " · " : "")}${esc(st.title)}</div>
        ${st.context && st.context !== st.text ? `<div class="sel-ctx">${esc(st.context)}</div>` : ""}
      </div>
      <div class="sheet-sec"><h3>本地字词库</h3>${localHTML}</div>
      <div class="sheet-sec"><h3>AI 语境详解</h3><div id="aiExplainBox"></div></div>
      <div class="sheet-sec"><h3>在线词典</h3><div class="muted" style="margin:0">第三方词典网站在新标签页打开，可作为补充参考。</div>${links}</div>`;
    sheet.mask.hidden = false;
    hideSelBar();
    const box = sheet.body.querySelector("#aiExplainBox");
    if (!cfg.key) {
      box.innerHTML = `<div class="fb info">尚未配置 AI Key。在「设置 → AI 批改与字词解释」填写自己的 API Key 后，长按选词点「解释」，或点字后再点读音框，就会结合上下文给出详解；结果缓存在本机，重复查询不再消耗额度。<div class="actions" style="margin-top:8px"><button type="button" class="btn small" data-nav="/settings">去设置</button></div></div>`;
      return;
    }
    const cacheKey = hashStr([cfg.model || "", st.title, st.context, st.text].join("|"));
    const cache = readExplainCache();
    if (cache[cacheKey] && cache[cacheKey].out) {
      box.innerHTML = `<div class="ai-out">${esc(cache[cacheKey].out)}</div><div class="tiny" style="margin-top:6px">AI 详解 · 本机缓存（${fmtDate(cache[cacheKey].ts)}）</div>`;
      return;
    }
    box.innerHTML = `<div class="muted ai-loading">AI 正在结合上下文解释…</div>`;
    const prompt = `你是一位中国古代文学与古汉语助教。请解释下面选中的字词或句子在给定语境中的含义。
出处：${st.book ? st.book + " · " : ""}${st.title}
上下文：${st.context || st.text}
所选：${st.text}
要求：
1. 先说明所选字词的读音；遇到通假字、异体字、多音字务必注明；
2. 逐词解释在句中的含义，如有通假、词类活用、特殊句式也请指出；
3. 如果选中的是整句，请给出直译；
4. 语言简洁准确，面向期末复习的学生，控制在 220 字以内，不要客套话。`;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 45000) : null;
    fetch((cfg.base || "").replace(/\/$/, "") + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + cfg.key },
      body: JSON.stringify({ model: cfg.model, temperature: 0.2, max_tokens: 600, messages: [{ role: "user", content: prompt }] }),
      signal: ctrl ? ctrl.signal : undefined,
    })
      .then((res) => {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then((data) => {
        if (timer) clearTimeout(timer);
        const out = (((data.choices || [])[0] || {}).message || {}).content || "";
        if (!out.trim()) throw new Error("返回内容为空");
        if (!sheet.mask || sheet.mask.hidden || sheet.state !== st) return;
        box.innerHTML = `<div class="ai-out">${esc(out.trim())}</div><div class="tiny" style="margin-top:6px">AI 详解 · 已缓存在本机</div>`;
        cache[cacheKey] = { out: out.trim(), ts: Date.now() };
        const keys = Object.keys(cache);
        if (keys.length > 200) {
          keys.sort((a, b) => (cache[a].ts || 0) - (cache[b].ts || 0)).slice(0, keys.length - 200).forEach((k) => delete cache[k]);
        }
        writeExplainCache(cache);
      })
      .catch((err) => {
        if (timer) clearTimeout(timer);
        if (!sheet.mask || sheet.mask.hidden || sheet.state !== st) return;
        const msg = err && err.name === "AbortError" ? "请求超时" : (err && err.message) || "请求失败";
        box.innerHTML = `<div class="fb bad">AI 解释失败：${esc(msg)}（可能是浏览器跨域限制或网络问题）。本地字词库与在线词典仍可使用。</div>`;
      });
  }

  document.addEventListener("selectionchange", () => {
    clearTimeout(selTimer);
    selTimer = setTimeout(refreshSelBar, 160);
  });
  document.addEventListener("mouseup", () => setTimeout(refreshSelBar, 30));
  document.addEventListener("touchend", () => setTimeout(refreshSelBar, 260));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sheet.mask && !sheet.mask.hidden) closeSheet();
  });

  /* ---------- 背诵范围 ---------- */
  const SCOPE_ITEMS = (window.SCOPE && window.SCOPE.items) || [];

  function inScope(t, item) {
    if (item.books) return item.books.indexOf(t.book) >= 0;
    if (item.book && t.book !== item.book) return false;
    if (!item.sections) return true;
    return item.sections.some((s) => (t.section || "").indexOf(s) >= 0);
  }

  // 按范围顺序给出每组篇目；范围内没收录的组也会返回（texts 为空）
  function scopeGroups() {
    return SCOPE_ITEMS.map((item) => ({ item, texts: (window.TEXTS || []).filter((t) => inScope(t, item)) }));
  }

  function scopeCount() {
    return scopeGroups().reduce((n, g) => n + g.texts.length, 0);
  }

  function viewLite(root) {
    const groups = scopeGroups();
    const total = groups.reduce((n, g) => n + g.texts.length, 0);
    root.innerHTML = `${topBar()}
      <div class="pagehead">
        <h2>背诵精简版</h2>
        <p>${esc((window.SCOPE && window.SCOPE.label) || "期末背诵范围")}共 ${groups.length} 类、${total} 篇，全文版 ${(window.TEXTS || []).length} 篇里的 ${(window.TEXTS || []).length ? Math.round((total / (window.TEXTS || []).length) * 100) : 0}%。点篇名展开原文；点字显示拼音，再点读音框（或长按选词）查解释。</p>
      </div>
      <div class="actions">
        <button class="btn small primary" id="expandAll">展开全部</button>
        <button class="btn small" data-nav="/texts">看全文版（${(window.TEXTS || []).length} 篇）</button>
      </div>
      <div id="tlist">${groups
        .map(
          ({ item, texts }) => `<div class="section"><h2>${esc(item.no)}、${esc(item.name)}</h2>
          <div class="rule">${esc(item.detail || "")}${item.detail ? " · " : ""}${texts.length} 篇</div></div>
          <div class="card">${texts.length ? texts.map(titemHTML).join("") : `<div class="empty">题库暂未收录这部分原文</div>`}</div>`
        )
        .join("")}</div>`;

    bindTextList($("#tlist"));
    const btn = $("#expandAll");
    btn.addEventListener("click", () => {
      const open = btn.dataset.open !== "1";
      btn.dataset.open = open ? "1" : "0";
      btn.textContent = open ? "收起全部" : "展开全部";
      $$("#tlist .titem").forEach((it) => syncTitem(it, open));
    });
  }

  function viewTexts(root) {
    const all = window.TEXTS || [];
    root.innerHTML = `${topBar()}
      <div class="pagehead">
        <h2>背诵篇目</h2>
        <p>共 ${all.length} 篇，其中 ${scopeCount()} 篇在期末背诵范围内。点篇名展开原文，点字显示拼音，再点读音框（或长按选词）可查解释；也可「默写自测」。</p>
      </div>
      <div class="actions"><button class="btn small" data-nav="/lite">只看期末范围（${scopeCount()} 篇）</button></div>
      <div class="searchwrap">${icon("search")}<input class="search" id="tsearch" placeholder="搜索篇名、句子或书名" aria-label="搜索篇名、句子或书名"></div>
      <div id="tlist"></div>`;

    const list = $("#tlist");
    const draw = (kw) => {
      const q = (kw || "").trim();
      const items = all.filter((x) => !q || (x.title + x.book + x.text).includes(q));
      const groups = {};
      items.forEach((x) => {
        const k = x.book;
        (groups[k] = groups[k] || []).push(x);
      });
      list.innerHTML =
        Object.keys(groups)
          .map((book) => `<div class="card"><h3>${esc(book)}</h3>${groups[book].map(titemHTML).join("")}</div>`)
          .join("") || `<div class="empty">没有找到「${esc(q)}」</div>`;
    };
    draw("");
    $("#tsearch").addEventListener("input", (e) => draw(e.target.value));
    bindTextList(list);
  }

  /* ---------- 成绩统计 ---------- */
  const SECTION_ORDER = ["term", "fill", "recite", "short", "essay"];

  function viewStats(root) {
    const h = DB.data.history;
    const byType = {};
    h.forEach((x) => {
      Object.entries(x.bySection || {}).forEach(([k, v]) => {
        byType[k] = byType[k] || { got: 0, max: 0 };
        byType[k].got += v.got;
        byType[k].max += v.max;
      });
    });
    const avg = h.length ? Math.round(h.reduce((s, x) => s + (x.total || 0), 0) / h.length) : 0;
    const best = h.reduce((m, x) => Math.max(m, x.total || 0), 0);
    const worst = h.reduce((m, x) => Math.min(m, x.total == null ? 100 : x.total), 100);
    const last = h[h.length - 1];
    const prev = h[h.length - 2];
    const rateOf = (rec, k) => {
      const s = rec && rec.bySection && rec.bySection[k];
      return s && s.max ? s.got / s.max : null;
    };

    // 最近 10 次的分数走势：细柱，最近一次用墨色
    const recent = h.slice(-10);
    const trendHTML = recent.length
      ? `<div class="trend">${recent
          .map((x) => `<div class="col"><i class="bar" style="height:${Math.max(2, Math.min(100, x.total || 0))}%"></i></div>`)
          .join("")}</div>
         <div class="trendlabels">${recent.map((x) => `<span>${r1(x.total || 0)}</span>`).join("")}</div>
         <div class="trendaxis"><span>${fmtDay(recent[0].ts)}</span><span>${recent.length > 1 ? fmtDay(recent[recent.length - 1].ts) : ""}</span></div>`
      : `<div class="empty">${icon("chart")}完成一次模拟考后，这里会出现分数走势</div>`;

    // 分题型正确率：横向条 + 较上一次的增减（百分点）
    const typeRows = SECTION_ORDER.filter((k) => byType[k]).map((k) => {
      const v = byType[k];
      const p = v.max ? v.got / v.max : 0;
      const now = rateOf(last, k);
      const before = rateOf(prev, k);
      const d = now != null && before != null ? Math.round((now - before) * 100) : null;
      return `<div class="meter">
        <span>${sectionName(k)}</span>
        <div class="track"><i class="fill" style="width:${Math.round(p * 100)}%"></i></div>
        <span class="pct">${pct(p)}%</span>
        <span class="delta ${d > 0 ? "up" : d < 0 ? "down" : ""}">${d == null ? "" : fmtDelta(d)}</span>
      </div>`;
    });

    root.innerHTML = `${topBar()}
      <div class="pagehead">
        <h2>成绩统计</h2>
        <p>${h.length ? `共完成 ${h.length} 次模拟 · 错题本 ${Object.keys(DB.data.mistakes).length} 道` : "还没有成绩"}</p>
      </div>
      <div class="card">
        <div class="score"><b>${avg}</b><span>/ 100 平均分</span></div>
        ${
          h.length
            ? `<p class="muted" style="margin:0">最高 ${r1(best)} · 最低 ${r1(worst)}${
                prev ? ` · 最近一次较上次 ${fmtDelta(last.total - prev.total)} 分` : ""
              }</p>`
            : ""
        }
        ${trendHTML}
      </div>
      <div class="card"><h3>分题型正确率</h3>
        ${
          typeRows.length
            ? `${typeRows.join("")}<p class="tiny" style="margin:0">右列为最近一次较上一次的增减，单位：百分点</p>`
            : `<div class="empty">${icon("chart")}还没有成绩</div>`
        }
      </div>
      <div class="card"><h3>历次记录</h3>
        ${
          h.length
            ? `<table class="bt"><tr><th>时间</th><th class="n">得分</th><th class="n">用时</th></tr>${h
                .slice()
                .reverse()
                .slice(0, 20)
                .map((x) => `<tr><td>${fmtDate(x.ts)}</td><td class="n"><b>${r1(x.total)}</b> / ${x.max}</td><td class="n">${x.minutes || "—"} 分</td></tr>`)
                .join("")}</table>`
            : `<div class="empty">${icon("inbox")}完成一次模拟考后会出现在这里</div>`
        }
      </div>`;
  }

  function sectionName(k) {
    return { term: "名词解释", fill: "填空", recite: "默写", short: "简答", essay: "分析论述" }[k] || k;
  }

  /* ---------- 错题本 ---------- */
  // 错题来源分类：同一道题只存一条，src 里记它在哪些练习里错过、各错几次
  const MISTAKE_SRC = [
    { key: "exam", name: "模拟考" },
    { key: "practice", name: "分章练习" },
    { key: "recite", name: "默写自测" },
    { key: "recitemock", name: "默写模拟" },
  ];

  // 旧记录没有 src 字段，按模拟考归档；新记录一开始就是空对象，不能再补 exam
  function srcOf(m) {
    if (!m.src) return { exam: Math.max(1, m.count || 1) };
    return m.src;
  }

  function addMistake(type, id, src) {
    const k = type + ":" + id;
    const m = DB.data.mistakes[k] || { type, id, count: 0, ts: 0, src: {} };
    m.src = srcOf(m);
    m.src[src] = (m.src[src] || 0) + 1;
    m.count = (m.count || 0) + 1;
    m.ts = Date.now();
    DB.data.mistakes[k] = m;
    return m;
  }

  // 结果页勾得分点时用：只要还在错题本里就行，反复勾选不该把次数越加越多
  function touchMistake(type, id, src) {
    const k = type + ":" + id;
    const m = DB.data.mistakes[k] || { type, id, count: 0, ts: 0, src: {} };
    m.src = srcOf(m);
    m.src[src] = Math.max(1, m.src[src] || 0);
    m.count = Math.max(1, m.count || 1);
    m.ts = Date.now();
    DB.data.mistakes[k] = m;
    return m;
  }

  // 默写题不在 RECITES 里时用 t:篇名 当 id，展示和重做都要能还原篇名
  function reciteTitleOf(id) {
    const it = getItem("recite", id);
    return (it && it.title) || String(id || "").replace(/^t:/, "");
  }

  function retryRoute(m) {
    if (m.type === "recite") return "/recite?t=" + encodeURIComponent(reciteTitleOf(m.id));
    return "/practice?only=" + encodeURIComponent(m.type + ":" + m.id);
  }

  function viewMistakes(root) {
    const all = Object.entries(DB.data.mistakes).map(([k, m]) => ({ k, m, src: srcOf(m) }));
    const countOf = (key) => all.filter((x) => (x.src[key] || 0) > 0).length;
    const summary = MISTAKE_SRC.map((s) => `${s.name} ${countOf(s.key)}`).join(" · ");

    const cardOf = ({ k, m, src }, key) => {
      const it = getItem(m.type, m.id);
      return `<div class="card">
        <div class="bar"><span class="badge">${sectionName(m.type)}</span><span class="tiny">${esc((it && it.ch) || "")} · 错 ${src[key] || 1} 次</span></div>
        <div>${esc(previewOf(it, m.type, m.id))}</div>
        <div class="actions"><button class="btn small" data-redo="${esc(k)}">${icon("redo")}重做</button>
        <button class="btn small ghost" data-drop="${esc(k)}">${icon("check")}已掌握</button></div>
      </div>`;
    };

    root.innerHTML = `${topBar()}
      <div class="pagehead">
        <h2>错题本</h2>
        <p>${all.length ? `${all.length} 道 · ${summary}。重做后答对会自动移出。` : "错题本是空的。"}</p>
      </div>
      <div class="actions">
        <button class="btn small primary" id="redoAll">${icon("redo")}错题重练</button>
        <button class="btn small ghost" id="clearM">${icon("trash")}清空错题</button>
      </div>
      <div id="mlist">${
        all.length
          ? MISTAKE_SRC.map(({ key, name }) => {
              const items = all.filter((x) => (x.src[key] || 0) > 0).sort((a, b) => (b.m.ts || 0) - (a.m.ts || 0));
              return `<div class="section"><h2>${name}</h2><div class="rule">${items.length} 道</div></div>${
                items.length ? items.map((x) => cardOf(x, key)).join("") : `<div class="empty">${icon("inbox")}这一类还没有错题</div>`
              }`;
            }).join("")
          : `<div class="empty">${icon("inbox")}模拟考、分章练习、默写自测、默写模拟里答错的题会自动收进来</div>`
      }</div>`;

    $("#mlist").addEventListener("click", (e) => {
      const r = e.target.closest("[data-redo]");
      if (r) {
        const m = DB.data.mistakes[r.dataset.redo];
        if (m) go(retryRoute(m));
        return;
      }
      const d = e.target.closest("[data-drop]");
      if (d) {
        delete DB.data.mistakes[d.dataset.drop];
        DB.save();
        viewMistakes(root);
      }
    });
    $("#clearM").addEventListener("click", () => {
      if (!confirm("清空全部错题？")) return;
      DB.data.mistakes = {};
      DB.save();
      viewMistakes(root);
    });
    $("#redoAll").addEventListener("click", () => {
      const ids = all.filter((x) => x.m.type !== "recite").map(({ m }) => m.type + ":" + m.id);
      if (!ids.length) return toast("没有可重练的错题");
      go("/practice?only=" + encodeURIComponent(ids.join(",")));
    });
  }

  function previewOf(it, type, id) {
    if (type === "recite") return "默写：" + reciteTitleOf(id);
    if (!it) return "（题目已从题库移除）";
    if (type === "term") return it.term;
    if (type === "fill") return it.stem.replace(/＿+/g, "＿＿");
    if (type === "short") return it.q;
    if (type === "essay") return it.title;
    return "";
  }

  /* ---------- 设置 ---------- */
  function viewSettings(root) {
    const s = DB.data.settings;
    root.innerHTML = `${topBar()}
      <div class="pagehead">
        <h2>设置</h2>
        <p>考试时长、AI 批改与字词解释、本地记录</p>
      </div>
      <div class="card">
        <h3>考试</h3>
        <label class="field"><span>模拟考时长（分钟，30–300）</span>
          <input class="input" id="dur" type="number" min="30" max="300" value="${s.duration}" inputmode="numeric">
        </label>
        <div class="actions"><button class="btn small primary" id="saveDur">保存</button></div>
      </div>
      <div class="card">
        <h3>AI 批改与字词解释（可选）</h3>
        <p class="muted" style="margin:0">主观题可以交给大模型按得分点打分；背诵页点读音框或长按选词查解释时，也会先查本地字词库，再用这里的 API 结合语境详解。解释结果缓存在本机，同一处不会重复请求。Key 只保存在本机浏览器，不会传到仓库。</p>
        <label class="field"><span>API 地址</span><input class="input" id="aiBase" value="${esc(s.ai.base)}"></label>
        <label class="field"><span>模型</span><input class="input" id="aiModel" value="${esc(s.ai.model)}"></label>
        <label class="field"><span>API Key</span><input class="input" id="aiKey" type="password" value="${esc(s.ai.key)}" placeholder="sk-..."></label>
        <div class="actions"><button class="btn small primary" id="saveAi">保存</button><button class="btn small" id="testAi">测试连接</button><button class="btn small ghost" id="clearExplainCache">清理解释缓存</button></div>
      </div>
      <div class="card">
        <h3>数据</h3>
        <div class="actions">
          <button class="btn small" id="exp">${icon("download")}导出记录</button>
          <button class="btn small" id="imp">${icon("upload")}导入记录</button>
          <button class="btn small ghost" id="reset">${icon("trash")}清空全部</button>
        </div>
        <input type="file" id="impFile" accept="application/json" hidden>
        <p class="tiny" style="margin:0">换手机或换浏览器时，用导出/导入迁移成绩和错题。</p>
      </div>
      <div class="card">
        <h3>题库来源</h3>
        <p class="muted" style="margin:0">题目由课堂笔记和背诵文本整理，答案优先取背诵篇目原文，其次取笔记要点。发现错漏直接改 data/ 下的数据文件。</p>
      </div>`;

    $("#saveDur").addEventListener("click", () => {
      const v = Math.max(30, Math.min(300, parseInt($("#dur").value, 10) || 150));
      s.duration = v;
      DB.save();
      toast("已保存");
    });
    $("#saveAi").addEventListener("click", () => {
      s.ai = { base: $("#aiBase").value.trim().replace(/\/$/, ""), model: $("#aiModel").value.trim(), key: $("#aiKey").value.trim() };
      DB.save();
      toast("已保存");
    });
    $("#testAi").addEventListener("click", async () => {
      try {
        const r = await fetch(s.ai.base + "/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + ($("#aiKey").value.trim() || s.ai.key) },
          body: JSON.stringify({ model: $("#aiModel").value.trim() || s.ai.model, messages: [{ role: "user", content: "回复：好" }], max_tokens: 5 }),
        });
        toast(r.ok ? "连接成功" : "连接失败：" + r.status);
      } catch (e) {
        toast("连接失败（可能是浏览器跨域限制）");
      }
    });
    $("#clearExplainCache").addEventListener("click", () => {
      try { localStorage.removeItem(EXPLAIN_CACHE_KEY); } catch (e) {}
      toast("已清理解释缓存");
    });
    $("#exp").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(DB.data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "古代文学史题库-记录-" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    });
    $("#imp").addEventListener("click", () => $("#impFile").click());
    $("#impFile").addEventListener("change", (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const d = JSON.parse(rd.result);
          if (!d || typeof d !== "object") throw new Error("格式不对");
          DB.data = Object.assign(DEFAULT_DB(), d);
          DB.save();
          toast("导入成功");
          viewSettings(root);
        } catch (err) {
          toast("导入失败：" + err.message);
        }
      };
      rd.readAsText(f);
    });
    $("#reset").addEventListener("click", () => {
      if (!confirm("清空成绩、错题和设置？此操作不可撤销。")) return;
      DB.data = DEFAULT_DB();
      DB.save();
      toast("已清空");
      viewSettings(root);
    });
  }

  /* ---------- 事件委托：导航与返回 ---------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-back]");
    if (b) {
      if (b.dataset.backConfirm && !confirm(b.dataset.backConfirm)) return;
      e.preventDefault();
      goBack(b.dataset.back, b.dataset.backFixed === "1");
      return;
    }
    const n = e.target.closest("[data-nav]");
    if (n) {
      e.preventDefault();
      go(n.dataset.nav);
    }
  });

  /* ---------- 导出 ---------- */
  window.APP = {
    DB, INDEX, getItem, norm, esc, $, $$, toast, go, render, shuffle, sample, uniqBy, chapterList, buildIndex,
    sectionName, fmtDate, fmtDay, fmtDelta, r1, pct, icon, VIEWS, PUNCT_RE, topBar, goBack, addMistake, touchMistake, MISTAKE_SRC,
    splitSentences, sentenceTextOf, poemHTML, togglePinyin, lookupGloss, selectionInPoem, openExplain, closeSheet, pinyinInfoOf,
  };
  window.VIEWS = VIEWS;

  VIEWS.home = viewHome;
  VIEWS.texts = viewTexts;
  VIEWS.lite = viewLite;
  VIEWS.stats = viewStats;
  VIEWS.mistakes = viewMistakes;
  VIEWS.settings = viewSettings;

  DB.load();
  buildIndex();
  window.addEventListener("hashchange", render);
  // exam.js 排在本文件后面，等它的 VIEWS 注册完再首屏渲染，否则直接打开 #/exam 这类深链接会落到首页
  if (document.readyState === "complete") render();
  else window.addEventListener("load", render, { once: true });
})();
