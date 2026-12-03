/* Black Block — theme toggle, FAQ accordion, mobile nav, local account, board engine. */
(function () {
  "use strict";

  /* ---------- Helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function hashStr(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function seedOf(sym) { var h = 0; for (var i = 0; i < sym.length; i++) { h = (h * 31 + sym.charCodeAt(i)) | 0; } return h; }

  /* SHA-256 hex via WebCrypto, with a deterministic fallback for non-secure contexts.
     Only a hash is ever stored — never a plain-text password. */
  function sha256Hex(text) {
    if (window.crypto && crypto.subtle && crypto.subtle.digest) {
      return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
      });
    }
    return Promise.resolve("fb1-" + hashStr(text) + "-" + hashStr("bb:" + text));
  }

  /* ---------- Theme ---------- */
  var root = document.documentElement;
  var savedTheme = null;
  try { savedTheme = localStorage.getItem("bb_theme"); } catch (e) {}
  if (savedTheme === "light" || savedTheme === "dark") { root.setAttribute("data-theme", savedTheme); }
  function syncThemeBtn() {
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      b.textContent = root.getAttribute("data-theme") === "light" ? "🌙" : "☀️";
    });
  }
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-theme-toggle]");
    if (!t) { return; }
    var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("bb_theme", next); } catch (e) {}
    syncThemeBtn();
  });
  syncThemeBtn();

  /* ---------- Mobile nav ---------- */
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-menu-toggle]");
    if (!t) { return; }
    var nav = document.getElementById("nav-links");
    if (nav) { nav.classList.toggle("open"); }
  });

  /* ---------- FAQ accordion ---------- */
  document.addEventListener("click", function (ev) {
    var q = ev.target.closest(".faq-q");
    if (!q) { return; }
    var item = q.parentElement;
    var wasOpen = item.classList.contains("open");
    document.querySelectorAll(".faq-item.open").forEach(function (el) { el.classList.remove("open"); });
    if (!wasOpen) { item.classList.add("open"); }
  });

  /* ---------- Local account (login.html + header) ---------- */
  var ACCT_KEY = "bb_account", SESS_KEY = "bb_session";
  function getAccount() { try { return JSON.parse(localStorage.getItem(ACCT_KEY) || "null"); } catch (e) { return null; } }
  function getSession() { try { return localStorage.getItem(SESS_KEY) || ""; } catch (e) { return ""; } }
  function setSession(email) { try { if (email) { localStorage.setItem(SESS_KEY, email); } else { localStorage.removeItem(SESS_KEY); } } catch (e) {} }

  /* Show the signed-in user's name in the header on every page. */
  (function showUserInHeader() {
    var acct = getAccount(), sess = getSession();
    if (!acct || !sess || acct.email !== sess) { return; }
    var btn = document.querySelector('a[href="login.html"].btn');
    if (btn) { btn.textContent = "Hi, " + acct.name.split(" ")[0]; btn.setAttribute("href", "board.html"); }
  })();

  /* Login page logic. */
  (function authPage() {
    var tabIn = $("tab-signin"), tabUp = $("tab-signup");
    if (!tabIn || !tabUp) { return; }
    var formIn = $("form-signin"), formUp = $("form-signup"), msg = $("auth-msg");
    var signedBox = $("signed-in-box"), signedText = $("signed-in-text");
    function showMsg(text, kind) {
      msg.textContent = text;
      msg.className = "auth-msg show " + (kind === "ok" ? "ok" : "err");
    }
    function hideMsg() { msg.className = "auth-msg"; msg.textContent = ""; }
    function showTab(which) {
      var inOn = which === "in";
      tabIn.classList.toggle("active", inOn);
      tabUp.classList.toggle("active", !inOn);
      formIn.style.display = inOn ? "" : "none";
      formUp.style.display = inOn ? "none" : "";
      hideMsg();
    }
    function refreshSignedIn() {
      var acct = getAccount(), sess = getSession();
      if (acct && sess && acct.email === sess) {
        formIn.style.display = "none"; formUp.style.display = "none";
        signedBox.style.display = "";
        signedText.textContent = "Signed in as " + acct.name + " (" + acct.email + ").";
        return true;
      }
      signedBox.style.display = "none";
      return false;
    }
    tabIn.addEventListener("click", function () { showTab("in"); });
    tabUp.addEventListener("click", function () { showTab("up"); });
    $("goto-signup").addEventListener("click", function (ev) { ev.preventDefault(); showTab("up"); });
    $("goto-signin").addEventListener("click", function (ev) { ev.preventDefault(); showTab("in"); });

    formUp.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var name = $("su-name").value.trim();
      var email = $("su-email").value.trim().toLowerCase();
      var pass = $("su-pass").value;
      if (!name || !email || pass.length < 6) { showMsg("Please fill all fields — password needs at least 6 characters.", "err"); return; }
      if (getAccount()) { showMsg("An account already exists on this device — please sign in instead.", "err"); return; }
      sha256Hex("bb-account:" + email + ":" + pass).then(function (hash) {
        try { localStorage.setItem(ACCT_KEY, JSON.stringify({ name: name, email: email, passHash: hash })); } catch (e) {}
        setSession(email);
        showMsg("Account created. Welcome, " + name + "!", "ok");
        setTimeout(function () { window.location.href = "board.html"; }, 900);
      });
    });

    formIn.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var email = $("si-email").value.trim().toLowerCase();
      var pass = $("si-pass").value;
      var acct = getAccount();
      if (!acct) { showMsg("No account yet — please sign up first.", "err"); return; }
      sha256Hex("bb-account:" + email + ":" + pass).then(function (hash) {
        if (acct.email === email && acct.passHash === hash) {
          setSession(email);
          showMsg("Signed in. Opening your board…", "ok");
          setTimeout(function () { window.location.href = "board.html"; }, 700);
        } else {
          showMsg("Incorrect email or password. Please try again.", "err");
        }
      });
    });

    $("signout-btn").addEventListener("click", function () {
      setSession("");
      showTab("in");
      refreshSignedIn();
      showMsg("Signed out.", "ok");
    });

    refreshSignedIn();
  })();

  /* ---------- Sample model (baseline figures; live feed overrides price/change) ---------- */
  var SAMPLE = [
    { sym: "SBIN", price: 842.35, chg: 2.84, strength: 94, liq: 91, sector: "Banks", oi: "18.2L", conv: 87, ob: "Holding", rule: "Rule 2 · OB + Liquidity", r1: 1.8, r2: 3.4, s1: -1.9, s2: -3.6, rr: "1:2.4" },
    { sym: "AXISBANK", price: 1187.20, chg: 2.31, strength: 91, liq: 88, sector: "Banks", oi: "14.6L", conv: 84, ob: "Holding", rule: "Rule 2 · OB + Liquidity", r1: 1.6, r2: 3.1, s1: -1.7, s2: -3.2, rr: "1:2.2" },
    { sym: "TITAN", price: 3412.55, chg: 2.06, strength: 89, liq: 84, sector: "Consumption", oi: "9.8L", conv: 82, ob: "Holding", rule: "Rule 1 · Breakout retest", r1: 1.5, r2: 2.9, s1: -1.6, s2: -3.0, rr: "1:2.1" },
    { sym: "HDFCBANK", price: 1745.10, chg: 1.62, strength: 86, liq: 90, sector: "Banks", oi: "21.4L", conv: 79, ob: "Forming", rule: "Rule 3 · VWAP reclaim", r1: 1.3, r2: 2.6, s1: -1.4, s2: -2.8, rr: "1:1.9" },
    { sym: "RELIANCE", price: 2987.40, chg: 1.44, strength: 84, liq: 86, sector: "Energy", oi: "16.9L", conv: 78, ob: "Holding", rule: "Rule 2 · OB + Liquidity", r1: 1.2, r2: 2.5, s1: -1.3, s2: -2.6, rr: "1:1.8" },
    { sym: "TCS", price: 4210.75, chg: 1.18, strength: 81, liq: 82, sector: "IT", oi: "11.3L", conv: 76, ob: "Forming", rule: "Rule 1 · Breakout retest", r1: 1.1, r2: 2.2, s1: -1.2, s2: -2.4, rr: "1:1.7" },
    { sym: "LT", price: 3654.30, chg: 0.92, strength: 78, liq: 79, sector: "Infra", oi: "8.7L", conv: 74, ob: "Forming", rule: "Rule 3 · VWAP reclaim", r1: 0.9, r2: 1.9, s1: -1.0, s2: -2.1, rr: "1:1.6" },
    { sym: "MARUTI", price: 12480.00, chg: 0.74, strength: 75, liq: 77, sector: "Auto", oi: "6.2L", conv: 71, ob: "Forming", rule: "Rule 1 · Breakout retest", r1: 0.8, r2: 1.7, s1: -0.9, s2: -1.9, rr: "1:1.5" },
    { sym: "INFY", price: 1854.60, chg: -2.47, strength: 93, liq: 89, sector: "IT", oi: "19.5L", conv: 86, ob: "Broken", rule: "Rule 2 · OB + Liquidity", r1: -1.6, r2: -3.0, s1: 1.7, s2: 3.3, rr: "1:2.3" },
    { sym: "TATASTEEL", price: 162.35, chg: -1.85, strength: 88, liq: 83, sector: "Metals", oi: "22.8L", conv: 83, ob: "Broken", rule: "Rule 1 · Breakout retest", r1: -1.4, r2: -2.7, s1: 1.5, s2: 2.9, rr: "1:2.0" },
    { sym: "HINDALCO", price: 684.20, chg: -1.42, strength: 85, liq: 80, sector: "Metals", oi: "13.1L", conv: 80, ob: "Broken", rule: "Rule 3 · VWAP reclaim", r1: -1.2, r2: -2.4, s1: 1.3, s2: 2.6, rr: "1:1.9" },
    { sym: "ONGC", price: 312.45, chg: -1.10, strength: 82, liq: 78, sector: "Energy", oi: "15.7L", conv: 77, ob: "Forming", rule: "Rule 2 · OB + Liquidity", r1: -1.0, r2: -2.0, s1: 1.1, s2: 2.2, rr: "1:1.8" },
    { sym: "WIPRO", price: 512.80, chg: -0.86, strength: 79, liq: 76, sector: "IT", oi: "10.4L", conv: 75, ob: "Forming", rule: "Rule 1 · Breakout retest", r1: -0.8, r2: -1.7, s1: 0.9, s2: 1.9, rr: "1:1.6" },
    { sym: "ITC", price: 468.15, chg: -0.61, strength: 74, liq: 81, sector: "Consumption", oi: "12.9L", conv: 72, ob: "Forming", rule: "Rule 3 · VWAP reclaim", r1: -0.6, r2: -1.3, s1: 0.7, s2: 1.5, rr: "1:1.5" }
  ];

  function fmt(n) { return n.toFixed(2); }
  function cls(chg) { return chg >= 0 ? "up" : "down"; }
  function sign(chg) { return (chg >= 0 ? "+" : "") + fmt(chg) + "%"; }
  function money(n) { return "Rs " + n.toLocaleString("en-IN", { maximumFractionDigits: 2 }); }
  function bulls() { return SAMPLE.filter(function (s) { return s.chg >= 0; }).sort(function (a, b) { return b.strength - a.strength; }); }
  function bears() { return SAMPLE.filter(function (s) { return s.chg < 0; }).sort(function (a, b) { return b.strength - a.strength; }); }
  function pct(v) { return (v >= 0 ? "+" : "") + v.toFixed(1) + "%"; }

  /* ---------- Canvas charts ---------- */
  function genCandles(sym, n) {
    var rnd = mulberry32(seedOf(sym));
    var s = SAMPLE.find(function (x) { return x.sym === sym; });
    var drift = s ? (s.chg >= 0 ? 0.9 : -0.9) : 0;
    var candles = [], v = 100;
    for (var i = 0; i < n; i++) {
      var o = v;
      var c = o + drift + (rnd() - 0.48) * 3.4;
      var h = Math.max(o, c) + rnd() * 1.4;
      var l = Math.min(o, c) - rnd() * 1.4;
      candles.push({ o: o, h: h, l: l, c: c });
      v = c;
    }
    return candles;
  }
  function drawCandles(canvas, sym, opts) {
    if (!canvas) { return; }
    opts = opts || {};
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.offsetWidth || 300, h = canvas.offsetHeight || 90;
    canvas.width = w * dpr; canvas.height = h * dpr;
    var ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    var candles = genCandles(sym, opts.count || 26);
    var all = [];
    candles.forEach(function (c) { all.push(c.h, c.l); });
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.15 || 1;
    lo -= pad; hi += pad;
    function y(v) { return h - ((v - lo) / (hi - lo)) * (h - 8) - 4; }
    var bw = w / candles.length;
    /* order-block zone */
    var s = SAMPLE.find(function (x) { return x.sym === sym; });
    var bull = !s || s.chg >= 0;
    ctx.fillStyle = bull ? "rgba(0,200,83,.10)" : "rgba(239,68,68,.10)";
    ctx.fillRect(0, y(hi - (hi - lo) * 0.42), w, y(lo + (hi - lo) * 0.22) - y(hi - (hi - lo) * 0.42));
    candles.forEach(function (c, i) {
      var x = i * bw + bw / 2, up = c.c >= c.o;
      ctx.strokeStyle = up ? "#00c853" : "#ff3b5c";
      ctx.fillStyle = up ? "#00c853" : "#ff3b5c";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y(c.h)); ctx.lineTo(x, y(c.l)); ctx.stroke();
      var bw2 = Math.max(2, bw * 0.55);
      ctx.fillRect(x - bw2 / 2, y(Math.max(c.o, c.c)), bw2, Math.max(1.5, Math.abs(y(c.o) - y(c.c))));
    });
    if (opts.lines && s) {
      ctx.setLineDash([4, 4]);
      ctx.font = "10px sans-serif";
      var lv = [
        ["R1", 100 + s.r1 * 2.2, "#e8c87a"], ["R2", 100 + s.r2 * 2.2, "#e8c87a"],
        ["S1", 100 + s.s1 * 2.2, "#ff8a8a"], ["S2", 100 + s.s2 * 2.2, "#ff8a8a"]
      ];
      lv.forEach(function (L) {
        ctx.strokeStyle = L[2]; ctx.fillStyle = L[2];
        ctx.beginPath(); ctx.moveTo(0, y(L[1])); ctx.lineTo(w, y(L[1])); ctx.stroke();
        ctx.fillText(L[0], 6, y(L[1]) - 3);
      });
      ctx.setLineDash([]);
    }
  }
  function drawSpark(canvas, sym) {
    if (!canvas) { return; }
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.offsetWidth || 120, h = canvas.offsetHeight || 34;
    canvas.width = w * dpr; canvas.height = h * dpr;
    var ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    var rnd = mulberry32(seedOf(sym));
    var s = SAMPLE.find(function (x) { return x.sym === sym; });
    var bull = !s || s.chg >= 0, v = h * 0.6, pts = [];
    for (var i = 0; i <= 20; i++) { v += (rnd() - 0.5) * 7 + (bull ? -0.7 : 0.7); v = Math.max(4, Math.min(h - 4, v)); pts.push([i * (w / 20), v]); }
    ctx.beginPath();
    pts.forEach(function (p, i) { i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); });
    ctx.strokeStyle = bull ? "#00c853" : "#ff3b5c"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    ctx.fillStyle = bull ? "rgba(0,200,83,.14)" : "rgba(239,68,68,.14)"; ctx.fill();
  }
  function drawLineChart(canvas, chg) {
    if (!canvas) { return; }
    var ctx = canvas.getContext("2d");
    var w = canvas.width = canvas.offsetWidth || 480, h = canvas.height = 220;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = chg >= 0 ? "rgba(0,200,83,.14)" : "rgba(239,68,68,.14)";
    ctx.fillRect(0, h * 0.55, w, h * 0.18);
    ctx.fillStyle = chg >= 0 ? "#00c853" : "#ff3b5c";
    ctx.font = "12px sans-serif";
    ctx.fillText("Order block zone", 10, h * 0.55 - 6);
    var rnd = mulberry32(42), pts = [], i, v = h * 0.62;
    for (i = 0; i <= 24; i++) { v += (rnd() - 0.5) * 10 + (chg >= 0 ? -3.2 : 3.2); pts.push([i * (w / 24), v]); }
    ctx.beginPath();
    pts.forEach(function (p, idx) { idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); });
    ctx.strokeStyle = chg >= 0 ? "#00c853" : "#ff3b5c"; ctx.lineWidth = 2; ctx.stroke();
    ctx.setLineDash([5, 5]); ctx.strokeStyle = "#e8c87a";
    ctx.beginPath(); ctx.moveTo(0, h * 0.30); ctx.lineTo(w, h * 0.30); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#e8c87a"; ctx.fillText("Liquidity level", 10, h * 0.30 - 6);
  }

  /* ---------- Board rendering ---------- */
  function rowHtml(s) {
    var bull = s.chg >= 0;
    return "<div class='flow-row" + (bull ? "" : " bear") + "' data-sym='" + s.sym + "' data-sector='" + s.sector + "'>" +
      "<div style='min-width:0'><b>" + s.sym + "</b><div class='str'><i style='width:" + s.strength + "%'></i></div></div>" +
      "<div style='text-align:right'><span class='" + cls(s.chg) + "' style='font-weight:800'>" + sign(s.chg) + "</span><br>" +
      "<span class='muted' style='font-size:.72rem'>" + s.strength + " · " + s.sector + "</span></div></div>";
  }
  function miniHtml(s) {
    var bull = s.chg >= 0;
    return "<div class='mini-card " + (bull ? "bull" : "bear") + "' data-sym='" + s.sym + "' data-sector='" + s.sector + "'>" +
      "<div class='mc-top'><span>" + s.sym + " <span class='" + cls(s.chg) + "'>" + sign(s.chg) + "</span></span>" +
      "<span class='mc-tag'>" + (bull ? "LONG BUILD-UP" : "SHORT BUILD-UP") + "</span></div>" +
      "<canvas data-spark='" + s.sym + "'></canvas></div>";
  }
  function bigHtml(s) {
    var bull = s.chg >= 0;
    var stats = bull
      ? [["ZONE", s.ob], ["R1", pct(s.r1)], ["R2", pct(s.r2)], ["S1", pct(s.s1)], ["RISK", s.rr]]
      : [["R1", pct(s.r1)], ["ZONE", s.ob], ["S1", pct(s.s1)], ["S2", pct(s.s2)], ["RISK", s.rr]];
    return "<div class='big-card " + (bull ? "bull" : "bear") + "' data-sym='" + s.sym + "' data-sector='" + s.sector + "'>" +
      "<div class='bc-head'><span class='bc-badge'>" + (bull ? "BULL" : "BEAR") + "</span>" +
      "<span class='bc-sym'>" + s.sym + "</span>" +
      "<span class='bc-chg " + cls(s.chg) + "'>" + sign(s.chg) + "</span></div>" +
      "<div class='bc-tag'>" + (bull ? "LONG BUILD-UP" : "SHORT BUILD-UP") + " · OI " + s.oi + "</div>" +
      "<canvas data-candles='" + s.sym + "'></canvas>" +
      "<div class='bc-stats'>" + stats.map(function (st) { return "<div><span>" + st[0] + "</span><b>" + st[1] + "</b></div>"; }).join("") + "</div></div>";
  }

  function renderFlow() {
    var rows = $("flow-rows"), midB = $("mid-bull"), midR = $("mid-bear"), right = $("flow-right");
    if (!rows || !midB || !midR || !right) { return; }
    var up = bulls(), dn = bears();
    rows.querySelectorAll(".flow-row").forEach(function (el) { el.remove(); });
    rows.insertAdjacentHTML("beforeend", up.concat(dn).map(rowHtml).join(""));
    midB.innerHTML = "<h4>Long build-up</h4>" + up.map(miniHtml).join("");
    midR.innerHTML = "<h4>Short build-up</h4>" + dn.map(miniHtml).join("");
    right.innerHTML = "<h4>Top picks</h4>" + up.slice(0, 3).map(bigHtml).join("") + dn.slice(0, 3).map(bigHtml).join("");
    document.querySelectorAll("[data-spark]").forEach(function (c) { drawSpark(c, c.getAttribute("data-spark")); });
    document.querySelectorAll("[data-candles]").forEach(function (c) { drawCandles(c, c.getAttribute("data-candles"), { count: 22 }); });
    requestAnimationFrame(buildFlow);
  }

  /* ---------- Animated flow canvas ---------- */
  var flowPaths = [], particles = [];
  function pointIn(el, edge) {
    var board = $("flow-board").getBoundingClientRect();
    var r = el.getBoundingClientRect();
    return { x: (edge === "left" ? r.left : r.right) - board.left, y: r.top + r.height / 2 - board.top };
  }
  function cubic(p0, p1, t) {
    var mx = (p0.x + p1.x) / 2;
    var u = 1 - t;
    return {
      x: u * u * u * p0.x + 3 * u * u * t * mx + 3 * u * t * t * mx + t * t * t * p1.x,
      y: u * u * u * p0.y + 3 * u * u * t * p0.y + 3 * u * t * t * p1.y + t * t * t * p1.y
    };
  }
  function buildFlow() {
    var canvas = $("flow-canvas"), board = $("flow-board");
    if (!canvas || !board) { return; }
    var dpr = window.devicePixelRatio || 1;
    var w = board.offsetWidth, h = board.offsetHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = w + "px"; canvas.style.height = h + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flowPaths = [];
    document.querySelectorAll(".flow-row").forEach(function (row) {
      if (row.offsetParent === null) { return; }
      var sym = row.getAttribute("data-sym");
      var mini = document.querySelector(".mini-card[data-sym='" + sym + "']");
      if (!mini || mini.offsetParent === null) { return; }
      var s = SAMPLE.find(function (x) { return x.sym === sym; });
      var bull = s && s.chg >= 0;
      var p0 = pointIn(row, "right"), p1 = pointIn(mini, "left");
      flowPaths.push({ p0: p0, p1: p1, bull: bull, w: 1 });
      var big = document.querySelector(".big-card[data-sym='" + sym + "']");
      if (big && big.offsetParent !== null) {
        var q0 = pointIn(mini, "right"), q1 = pointIn(big, "left");
        flowPaths.push({ p0: q0, p1: q1, bull: bull, w: 2 });
      }
    });
    particles = [];
    flowPaths.forEach(function (fp, i) {
      var n = fp.w === 2 ? 2 : 1;
      for (var k = 0; k < n; k++) {
        particles.push({ path: i, t: (k / n + (i % 5) * 0.13) % 1, speed: 0.0016 + (i % 3) * 0.0005 });
      }
    });
  }
  function drawFlowFrame() {
    var canvas = $("flow-canvas");
    if (canvas && !document.hidden) {
      var ctx = canvas.getContext("2d");
      var dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.offsetWidth, canvas.offsetHeight);
      flowPaths.forEach(function (fp) {
        var mx = (fp.p0.x + fp.p1.x) / 2;
        ctx.beginPath();
        ctx.moveTo(fp.p0.x, fp.p0.y);
        ctx.bezierCurveTo(mx, fp.p0.y, mx, fp.p1.y, fp.p1.x, fp.p1.y);
        ctx.strokeStyle = fp.bull ? "rgba(0,200,83," + (fp.w === 2 ? 0.5 : 0.28) + ")" : "rgba(255,59,92," + (fp.w === 2 ? 0.5 : 0.28) + ")";
        ctx.lineWidth = fp.w === 2 ? 1.6 : 1;
        ctx.stroke();
      });
      particles.forEach(function (pt) {
        pt.t += pt.speed;
        if (pt.t > 1) { pt.t = 0; }
        var fp = flowPaths[pt.path];
        if (!fp) { return; }
        var pos = cubic(fp.p0, fp.p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, fp.w === 2 ? 3 : 2.2, 0, Math.PI * 2);
        ctx.fillStyle = fp.bull ? "rgba(74,222,128,.95)" : "rgba(255,120,140,.95)";
        ctx.shadowColor = fp.bull ? "#00c853" : "#ff3b5c";
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      });
    }
    requestAnimationFrame(drawFlowFrame);
  }

  /* ---------- Detail popup ---------- */
  function openPopup(sym) {
    var s = SAMPLE.find(function (x) { return x.sym === sym; });
    if (!s) { return; }
    var m = $("stock-modal"), title = $("modal-title"), body = $("modal-body");
    if (!m || !title || !body) { return; }
    var bull = s.chg >= 0;
    var rank = (bull ? bulls() : bears()).findIndex(function (x) { return x.sym === sym; }) + 1;
    var vwap = s.price * (bull ? 0.998 : 1.002);
    title.innerHTML = s.sym + " <span class='" + cls(s.chg) + "'>" + sign(s.chg) + "</span> <span class='muted' style='font-size:.9rem'>" + money(s.price) + "</span>";
    var stats = [
      ["RANK", "#" + rank + " " + (bull ? "Bullish" : "Bearish")],
      ["OI", s.oi + " (est.)"],
      ["VWAP", money(vwap)],
      ["Z1R1", pct(s.r1)],
      ["R:R", s.rr],
      ["CONV", s.conv + "%"],
      ["OB", s.ob],
      ["S1 / S2", pct(s.s1) + " / " + pct(s.s2)],
      ["RULE", s.rule],
      ["STRENGTH", s.strength + " / 100"],
      ["LIQUIDITY", s.liq + " / 100"],
      ["SECTOR", s.sector]
    ];
    var inWl = getWL().indexOf(sym) !== -1;
    body.innerHTML =
      "<div class='stat-grid'>" + stats.map(function (st) { return "<div><span>" + st[0] + "</span><b>" + esc(st[1]) + "</b></div>"; }).join("") + "</div>" +
      "<canvas id='modal-chart' style='width:100%;height:280px'></canvas>" +
      "<p class='muted' style='margin-top:10px'>OI &amp; scores are estimates — demo model. Price and day-change come from the live delayed feed when available. Not a buy or sell recommendation.</p>" +
      "<div class='modal-actions'><button class='btn small' id='modal-wl'>" + (inWl ? "✓ In watchlist" : "Add to watchlist") + "</button>" +
      "<a class='btn ghost small' href='board.html'>Back to board</a></div>";
    m.classList.add("open");
    var mc = $("modal-chart");
    if (mc) { mc.style.height = "280px"; drawCandles(mc, sym, { count: 40, lines: true }); }
    var wlBtn = $("modal-wl");
    if (wlBtn) {
      wlBtn.addEventListener("click", function () {
        var list = getWL();
        if (list.indexOf(sym) === -1) { list.push(sym); saveWL(list); renderWL(); }
        wlBtn.textContent = "✓ In watchlist";
      });
    }
  }

  /* ---------- Watchlist / journal / heatmap / sectors ---------- */
  var WL_KEY = "bb_watchlist";
  function getWL() { try { return JSON.parse(localStorage.getItem(WL_KEY) || "[]"); } catch (e) { return []; } }
  function saveWL(list) { try { localStorage.setItem(WL_KEY, JSON.stringify(list)); } catch (e) {} }
  function renderWL() {
    var el = $("watchlist");
    if (!el) { return; }
    var list = getWL();
    if (!list.length) { el.innerHTML = "<p class='muted'>Watchlist empty. Click a stock on the board, then add it, or use the quick-add below.</p>"; return; }
    el.innerHTML = list.map(function (sym) {
      return "<span class='pill' style='margin:0 6px 6px 0'>" + sym + " <a href='#' data-wl-remove='" + sym + "' style='color:var(--red)'>✕</a></span>";
    }).join("");
  }
  var J_KEY = "bb_journal";
  function getJournal() { try { return JSON.parse(localStorage.getItem(J_KEY) || "[]"); } catch (e) { return []; } }
  function renderJournal() {
    var el = $("journal-list");
    if (!el) { return; }
    var list = getJournal();
    if (!list.length) { el.innerHTML = "<p class='muted'>No journal entries yet. Add your first trade note below.</p>"; return; }
    el.innerHTML = list.map(function (j) {
      return "<div class='card' style='padding:14px;margin-bottom:10px'><b>" + esc(j.sym) + "</b> — " + esc(j.note) +
        "<br><span class='muted'>" + esc(j.date) + " · " + esc(j.result) + "</span></div>";
    }).join("");
  }
  function renderHeatmap() {
    var el = $("heatmap");
    if (!el) { return; }
    el.innerHTML = SAMPLE.map(function (s) {
      var c = s.chg > 1 ? "g" : (s.chg < -1 ? "r" : "n");
      return "<div class='heat " + c + "'>" + s.sym + "<br>" + sign(s.chg) + "</div>";
    }).join("");
  }
  function renderSectors() {
    var el = $("sector-chips");
    if (!el) { return; }
    var sectors = {};
    SAMPLE.forEach(function (s) { sectors[s.sector] = (sectors[s.sector] || 0) + s.chg; });
    el.innerHTML = Object.keys(sectors).map(function (k) {
      var v = sectors[k];
      return "<span class='pill " + (v >= 0 ? "green" : "red") + "'>" + k + " " + (v >= 0 ? "+" : "") + v.toFixed(2) + "%</span>";
    }).join("");
  }

  /* ---------- Live-quote hook (called by live.js) ---------- */
  window.BB = window.BB || {};
  window.BB.applyLiveQuotes = function (data) {
    var changed = false;
    Object.keys(data).forEach(function (sym) {
      var s = SAMPLE.find(function (x) { return x.sym === sym; });
      if (!s) { return; }
      if (typeof data[sym].price === "number" && data[sym].price > 0) { s.price = data[sym].price; changed = true; }
      if (typeof data[sym].chg === "number" && isFinite(data[sym].chg)) { s.chg = data[sym].chg; changed = true; }
    });
    if (!changed) { return; }
    if ($("flow-rows")) { renderFlow(); renderHeatmap(); renderSectors(); }
  };

  /* ---------- Board init + events ---------- */
  if ($("flow-rows")) {
    renderFlow();
    renderHeatmap();
    renderSectors();
    renderWL();
    renderJournal();
    drawLineChart($("sample-chart"), 2.84);
    requestAnimationFrame(drawFlowFrame);
    var rsT = null;
    window.addEventListener("resize", function () {
      if (rsT) { clearTimeout(rsT); }
      rsT = setTimeout(buildFlow, 200);
    });

    var currentSector = "All";
    function applyFilters() {
      var q = ($("stock-search").value || "").trim().toUpperCase();
      document.querySelectorAll("[data-sym]").forEach(function (el) {
        var s = SAMPLE.find(function (x) { return x.sym === el.getAttribute("data-sym"); });
        var okQ = !q || (s && (s.sym.indexOf(q) !== -1 || s.sector.toUpperCase().indexOf(q) !== -1));
        var okS = currentSector === "All" || (s && s.sector === currentSector);
        el.style.display = okQ && okS ? "" : "none";
      });
      setTimeout(buildFlow, 60);
    }
    var search = $("stock-search");
    if (search) {
      search.addEventListener("input", applyFilters);
      document.addEventListener("keydown", function (ev) {
        if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") { ev.preventDefault(); search.focus(); }
        if (ev.key === "Escape") {
          var m = $("stock-modal");
          if (m) { m.classList.remove("open"); }
        }
      });
    }

    document.addEventListener("click", function (ev) {
      var card = ev.target.closest("[data-sym]");
      if (card && (card.classList.contains("flow-row") || card.classList.contains("mini-card") || card.classList.contains("big-card"))) {
        openPopup(card.getAttribute("data-sym"));
        return;
      }
      var rm = ev.target.closest("[data-wl-remove]");
      if (rm) { ev.preventDefault(); saveWL(getWL().filter(function (s) { return s !== rm.getAttribute("data-wl-remove"); })); renderWL(); return; }
      var close = ev.target.closest("[data-modal-close]");
      if (close) { var m = $("stock-modal"); if (m) { m.classList.remove("open"); } return; }
      var modal = ev.target.closest("#stock-modal");
      if (modal && ev.target === modal) { modal.classList.remove("open"); return; }
      var chip = ev.target.closest("[data-sector]");
      if (chip) {
        document.querySelectorAll("[data-sector]").forEach(function (c) { c.classList.remove("active"); });
        chip.classList.add("active");
        currentSector = chip.getAttribute("data-sector");
        applyFilters();
      }
    });

    var wlForm = $("wl-form");
    if (wlForm) {
      wlForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var sel = $("wl-select"), sym = sel ? sel.value : "";
        if (!sym) { return; }
        var list = getWL();
        if (list.indexOf(sym) === -1) { list.push(sym); saveWL(list); }
        renderWL();
      });
    }
    var jForm = $("journal-form");
    if (jForm) {
      jForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var sym = $("j-sym").value.trim().toUpperCase();
        var note = $("j-note").value.trim();
        var result = $("j-result").value;
        if (!sym || !note) { return; }
        var list = getJournal();
        list.unshift({ sym: sym, note: note, result: result, date: new Date().toLocaleDateString("en-IN") });
        try { localStorage.setItem(J_KEY, JSON.stringify(list)); } catch (e) {}
        renderJournal();
        jForm.reset();
      });
    }
  }

  /* Index sample chart */
  var idx = $("index-sample-chart");
  if (idx) { drawLineChart(idx, 2.84); }
})();
