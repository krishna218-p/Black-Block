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
    { sym: "ITC", price: 468.15, chg: -0.61, strength: 74, liq: 81, sector: "Consumption", oi: "12.9L", conv: 72, ob: "Forming", rule: "Rule 3 · VWAP reclaim", r1: -0.6, r2: -1.3, s1: 0.7, s2: 1.5, rr: "1:1.5" },
    { sym: "ICICIBANK", price: 1325.40, chg: 1.88, strength: 87, liq: 89, sector: "Banks", oi: "17.3L", conv: 81, ob: "Holding", rule: "Rule 2 · OB + Liquidity", r1: 1.4, r2: 2.8, s1: -1.5, s2: -2.9, rr: "1:2.0" },
    { sym: "KOTAKBANK", price: 2145.60, chg: 1.35, strength: 83, liq: 85, sector: "Banks", oi: "8.9L", conv: 77, ob: "Forming", rule: "Rule 3 · VWAP reclaim", r1: 1.1, r2: 2.3, s1: -1.2, s2: -2.5, rr: "1:1.8" },
    { sym: "BAJFINANCE", price: 7420.25, chg: 1.58, strength: 85, liq: 83, sector: "Banks", oi: "7.4L", conv: 79, ob: "Holding", rule: "Rule 1 · Breakout retest", r1: 1.3, r2: 2.7, s1: -1.4, s2: -2.7, rr: "1:1.9" },
    { sym: "BHARTIARTL", price: 1685.90, chg: 1.12, strength: 80, liq: 81, sector: "Consumption", oi: "10.8L", conv: 75, ob: "Forming", rule: "Rule 2 · OB + Liquidity", r1: 1.0, r2: 2.1, s1: -1.1, s2: -2.3, rr: "1:1.7" },
    { sym: "SUNPHARMA", price: 1892.35, chg: 0.98, strength: 77, liq: 78, sector: "Consumption", oi: "6.8L", conv: 73, ob: "Forming", rule: "Rule 3 · VWAP reclaim", r1: 0.9, r2: 1.8, s1: -1.0, s2: -2.0, rr: "1:1.6" },
    { sym: "ULTRACEMCO", price: 11240.75, chg: 0.86, strength: 76, liq: 76, sector: "Infra", oi: "4.9L", conv: 72, ob: "Forming", rule: "Rule 1 · Breakout retest", r1: 0.8, r2: 1.6, s1: -0.9, s2: -1.8, rr: "1:1.5" },
    { sym: "ADANIENT", price: 3125.50, chg: -2.18, strength: 90, liq: 84, sector: "Infra", oi: "11.6L", conv: 84, ob: "Broken", rule: "Rule 2 · OB + Liquidity", r1: -1.5, r2: -2.9, s1: 1.6, s2: 3.1, rr: "1:2.1" },
    { sym: "JSWSTEEL", price: 1024.60, chg: -1.64, strength: 86, liq: 82, sector: "Metals", oi: "14.2L", conv: 81, ob: "Broken", rule: "Rule 1 · Breakout retest", r1: -1.3, r2: -2.6, s1: 1.4, s2: 2.8, rr: "1:2.0" },
    { sym: "VEDL", price: 512.35, chg: -1.28, strength: 83, liq: 79, sector: "Metals", oi: "16.3L", conv: 78, ob: "Broken", rule: "Rule 3 · VWAP reclaim", r1: -1.1, r2: -2.2, s1: 1.2, s2: 2.4, rr: "1:1.8" },
    { sym: "INDIGO", price: 4685.20, chg: -1.05, strength: 80, liq: 77, sector: "Consumption", oi: "5.7L", conv: 76, ob: "Forming", rule: "Rule 2 · OB + Liquidity", r1: -0.9, r2: -1.9, s1: 1.0, s2: 2.1, rr: "1:1.7" },
    { sym: "EICHERMOT", price: 5420.80, chg: -0.94, strength: 78, liq: 75, sector: "Auto", oi: "4.3L", conv: 74, ob: "Forming", rule: "Rule 1 · Breakout retest", r1: -0.8, r2: -1.7, s1: 0.9, s2: 1.9, rr: "1:1.6" },
    { sym: "BPCL", price: 342.15, chg: -0.78, strength: 76, liq: 74, sector: "Energy", oi: "9.6L", conv: 73, ob: "Forming", rule: "Rule 3 · VWAP reclaim", r1: -0.7, r2: -1.5, s1: 0.8, s2: 1.7, rr: "1:1.5" },
    { sym: "NTPC", price: 412.60, chg: -0.69, strength: 75, liq: 73, sector: "Energy", oi: "12.4L", conv: 72, ob: "Forming", rule: "Rule 2 · OB + Liquidity", r1: -0.6, r2: -1.3, s1: 0.7, s2: 1.5, rr: "1:1.5" },
    { sym: "COALINDIA", price: 468.90, chg: -0.55, strength: 73, liq: 72, sector: "Energy", oi: "13.8L", conv: 71, ob: "Forming", rule: "Rule 1 · Breakout retest", r1: -0.5, r2: -1.1, s1: 0.6, s2: 1.3, rr: "1:1.4" }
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
      candles.push({ o: o, h: h, l: l, c: c, v: 0.35 + rnd() * 0.65 });
      v = c;
    }
    return candles;
  }
  function drawCandles(canvas, sym, opts) {
    if (!canvas) { return; }
    opts = opts || {};
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = canvas.offsetWidth || 300, h = canvas.offsetHeight || 90;
    canvas.width = w * dpr; canvas.height = h * dpr;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var candles = genCandles(sym, opts.count || 26);
    var showVol = !!opts.volume;
    var volH = showVol ? Math.max(18, Math.round(h * 0.18)) : 0;
    var chartH = h - volH;
    var all = [];
    candles.forEach(function (c) { all.push(c.h, c.l); });
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.15 || 1;
    lo -= pad; hi += pad;
    function y(v) { return chartH - ((v - lo) / (hi - lo)) * (chartH - 8) - 4; }
    var bw = w / candles.length;
    /* order-block zone */
    var s = SAMPLE.find(function (x) { return x.sym === sym; });
    var bull = !s || s.chg >= 0;
    /* faint horizontal grid */
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    [0.25, 0.5, 0.75].forEach(function (f) {
      ctx.beginPath(); ctx.moveTo(0, chartH * f); ctx.lineTo(w, chartH * f); ctx.stroke();
    });
    /* order-block zone with a vertical gradient */
    var zTop = y(hi - (hi - lo) * 0.42), zBot = y(lo + (hi - lo) * 0.22);
    var zg = ctx.createLinearGradient(0, zTop, 0, zBot);
    zg.addColorStop(0, bull ? "rgba(0,200,83,.20)" : "rgba(239,68,68,.20)");
    zg.addColorStop(1, bull ? "rgba(0,200,83,.02)" : "rgba(239,68,68,.02)");
    ctx.fillStyle = zg;
    ctx.fillRect(0, zTop, w, zBot - zTop);
    candles.forEach(function (c, i) {
      var x = i * bw + bw / 2, up = c.c >= c.o;
      ctx.strokeStyle = up ? "#00c853" : "#ff3b5c";
      ctx.fillStyle = up ? "#00c853" : "#ff3b5c";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y(c.h)); ctx.lineTo(x, y(c.l)); ctx.stroke();
      var bw2 = Math.max(2, bw * 0.55);
      ctx.fillRect(x - bw2 / 2, y(Math.max(c.o, c.c)), bw2, Math.max(1.5, Math.abs(y(c.o) - y(c.c))));
    });
    /* volume bars along the bottom */
    if (showVol) {
      candles.forEach(function (c, i) {
        var x = i * bw + bw / 2, up = c.c >= c.o;
        var bh = Math.max(1, c.v * volH);
        ctx.fillStyle = up ? "rgba(0,200,83,.45)" : "rgba(255,59,92,.45)";
        ctx.fillRect(x - Math.max(1.5, bw * 0.28), h - bh, Math.max(2, bw * 0.56), bh);
      });
    }
    /* glowing last-close dot */
    var last = candles[candles.length - 1];
    if (last) {
      var lx = (candles.length - 0.5) * bw, ly = y(last.c);
      ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2);
      ctx.fillStyle = bull ? "rgba(0,255,136,.25)" : "rgba(255,51,85,.25)"; ctx.fill();
      ctx.beginPath(); ctx.arc(lx, ly, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff"; ctx.fill();
    }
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
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = canvas.offsetWidth || 120, h = canvas.offsetHeight || 34;
    canvas.width = w * dpr; canvas.height = h * dpr;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var rnd = mulberry32(seedOf(sym));
    var s = SAMPLE.find(function (x) { return x.sym === sym; });
    var bull = !s || s.chg >= 0, v = h * 0.6, pts = [];
    for (var i = 0; i <= 20; i++) { v += (rnd() - 0.5) * 7 + (bull ? -0.7 : 0.7); v = Math.max(4, Math.min(h - 4, v)); pts.push([i * (w / 20), v]); }
    /* faint grid */
    ctx.strokeStyle = "rgba(255,255,255,0.07)";
    ctx.lineWidth = 1;
    [0.33, 0.66].forEach(function (f) {
      ctx.beginPath(); ctx.moveTo(0, h * f); ctx.lineTo(w, h * f); ctx.stroke();
    });
    var col = bull ? "#00ff88" : "#ff3355";
    var rgb = bull ? "0,255,136" : "255,51,85";
    /* gradient fill under the line */
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(" + rgb + ",.32)");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    ctx.beginPath();
    pts.forEach(function (p, i) { i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); });
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    /* glowing line: wide faint pass + bright pass */
    ctx.beginPath();
    pts.forEach(function (p, i) { i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); });
    ctx.strokeStyle = "rgba(" + rgb + ",.25)"; ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
    /* glowing last point */
    var last = pts[pts.length - 1];
    ctx.beginPath(); ctx.arc(last[0], last[1], 5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(" + rgb + ",.3)"; ctx.fill();
    ctx.beginPath(); ctx.arc(last[0], last[1], 2, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff"; ctx.fill();
  }
  function drawLineChart(canvas, chg) {
    if (!canvas) { return; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = canvas.offsetWidth || 480, h = 220;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.height = h + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var rgb = chg >= 0 ? "0,200,83" : "239,68,68";
    var col = chg >= 0 ? "#00c853" : "#ff3b5c";
    /* faint grid */
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    [0.25, 0.5, 0.75].forEach(function (f) {
      ctx.beginPath(); ctx.moveTo(0, h * f); ctx.lineTo(w, h * f); ctx.stroke();
    });
    /* order-block zone with a vertical gradient */
    var zg = ctx.createLinearGradient(0, h * 0.55, 0, h * 0.73);
    zg.addColorStop(0, "rgba(" + rgb + ",.20)");
    zg.addColorStop(1, "rgba(" + rgb + ",.03)");
    ctx.fillStyle = zg;
    ctx.fillRect(0, h * 0.55, w, h * 0.18);
    ctx.fillStyle = col;
    ctx.font = "12px sans-serif";
    ctx.fillText("Order block zone", 10, h * 0.55 - 6);
    var rnd = mulberry32(42), pts = [], i, v = h * 0.62;
    for (i = 0; i <= 24; i++) { v += (rnd() - 0.5) * 10 + (chg >= 0 ? -3.2 : 3.2); v = Math.max(10, Math.min(h - 10, v)); pts.push([i * (w / 24), v]); }
    /* gradient fill under the line */
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(" + rgb + ",.30)");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    ctx.beginPath();
    pts.forEach(function (p, idx) { idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); });
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    /* glowing line: wide faint pass + bright pass */
    ctx.beginPath();
    pts.forEach(function (p, idx) { idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); });
    ctx.strokeStyle = "rgba(" + rgb + ",.28)"; ctx.lineWidth = 5; ctx.lineJoin = "round"; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    /* glowing end dot */
    var last = pts[pts.length - 1];
    ctx.beginPath(); ctx.arc(last[0], last[1], 7, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(" + rgb + ",.3)"; ctx.fill();
    ctx.beginPath(); ctx.arc(last[0], last[1], 3, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.setLineDash([5, 5]); ctx.strokeStyle = "#e8c87a";
    ctx.beginPath(); ctx.moveTo(0, h * 0.30); ctx.lineTo(w, h * 0.30); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#e8c87a"; ctx.fillText("Liquidity level", 10, h * 0.30 - 6);
  }

  /* ---------- Board rendering ---------- */
  function rowHtml(s, d) {
    var bull = s.chg >= 0;
    return "<div class='flow-row" + (bull ? "" : " bear") + "' style='--d:" + (d || 0) + "ms' data-sym='" + s.sym + "' data-sector='" + s.sector + "'>" +
      "<div style='min-width:0'><b>" + s.sym + "</b><div class='str'><i style='width:" + s.strength + "%'></i></div></div>" +
      "<div style='text-align:right'><span class='" + cls(s.chg) + "' style='font-weight:800'>" + sign(s.chg) + "</span><br>" +
      "<span class='muted' style='font-size:.72rem'>" + s.strength + " · " + s.sector + "</span></div></div>";
  }
  function miniHtml(s, d) {
    var bull = s.chg >= 0;
    return "<div class='mini-card " + (bull ? "bull" : "bear") + "' style='--d:" + (d || 0) + "ms' data-sym='" + s.sym + "' data-sector='" + s.sector + "'>" +
      "<div class='mc-top'><span>" + s.sym + " <span class='" + cls(s.chg) + "'>" + sign(s.chg) + "</span></span>" +
      "<span class='mc-tag'>" + (bull ? "LONG BUILD-UP" : "SHORT BUILD-UP") + "</span></div>" +
      "<canvas data-spark='" + s.sym + "'></canvas></div>";
  }
  function bigHtml(s, d) {
    var bull = s.chg >= 0;
    var stats = bull
      ? [["ZONE", s.ob], ["R1", pct(s.r1)], ["R2", pct(s.r2)], ["S1", pct(s.s1)], ["RISK", s.rr]]
      : [["R1", pct(s.r1)], ["ZONE", s.ob], ["S1", pct(s.s1)], ["S2", pct(s.s2)], ["RISK", s.rr]];
    return "<div class='big-card " + (bull ? "bull" : "bear") + "' style='--d:" + (d || 0) + "ms' data-sym='" + s.sym + "' data-sector='" + s.sector + "'>" +
      "<div class='bc-head'><span class='bc-badge'>" + (bull ? "BULL" : "BEAR") + "</span>" +
      "<span class='bc-sym'>" + s.sym + "</span>" +
      "<span class='bc-chg " + cls(s.chg) + "'>" + sign(s.chg) + "</span></div>" +
      "<div class='bc-tag'>" + (bull ? "LONG BUILD-UP" : "SHORT BUILD-UP") + " · OI " + s.oi + "</div>" +
      "<canvas data-candles='" + s.sym + "'></canvas>" +
      "<div class='bc-stats'>" + stats.map(function (st) { return "<div><span>" + st[0] + "</span><b>" + st[1] + "</b></div>"; }).join("") + "</div></div>";
  }

  var FLOW_FIRST = true;
  function renderFlow() {
    var rows = $("flow-rows"), midB = $("mid-bull"), midR = $("mid-bear"), right = $("flow-right");
    if (!rows || !midB || !midR || !right) { return; }
    var up = bulls(), dn = bears();
    var step = FLOW_FIRST ? 22 : 0;
    rows.querySelectorAll(".flow-row").forEach(function (el) { el.remove(); });
    rows.insertAdjacentHTML("beforeend", up.concat(dn).map(function (s, i) { return rowHtml(s, i * step); }).join(""));
    midB.innerHTML = "<h4>Long build-up</h4>" + up.map(function (s, i) { return miniHtml(s, i * step); }).join("");
    midR.innerHTML = "<h4>Short build-up</h4>" + dn.map(function (s, i) { return miniHtml(s, i * step); }).join("");
    right.innerHTML = "<h4>Top picks</h4>" + up.slice(0, 3).map(function (s, i) { return bigHtml(s, i * step); }).join("") + dn.slice(0, 3).map(function (s, i) { return bigHtml(s, (i + 3) * step); }).join("");
    var topPick = right.querySelector(".big-card");
    if (topPick) { topPick.classList.add("top-pick"); }
    document.querySelectorAll("[data-spark]").forEach(function (c) { drawSpark(c, c.getAttribute("data-spark")); });
    document.querySelectorAll("[data-candles]").forEach(function (c) { drawCandles(c, c.getAttribute("data-candles"), { count: 22 }); });
    if (FLOW_FIRST) {
      FLOW_FIRST = false;
      setTimeout(function () { var b = $("flow-board"); if (b) { b.classList.add("rendered"); } }, 1400);
    }
    requestAnimationFrame(buildFlow);
  }

  /* ---------- Animated flow canvas: 40+ layered glowing strands ---------- */
  var flowPaths = [], particles = [], bgLayer = null;
  var flowVisible = true, flowStatic = false;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { flowStatic = true; }
  function pointIn(el, edge) {
    var board = $("flow-board").getBoundingClientRect();
    var r = el.getBoundingClientRect();
    return { x: (edge === "left" ? r.left : r.right) - board.left, y: r.top + r.height / 2 - board.top };
  }
  /* Point on a strand's cubic bezier at t (control x stored per strand). */
  function pathPoint(fp, t) {
    var mx = fp.mx, u = 1 - t;
    return {
      x: u * u * u * fp.p0.x + 3 * u * u * t * mx + 3 * u * t * t * mx + t * t * t * fp.p1.x,
      y: u * u * u * fp.p0.y + 3 * u * u * t * fp.p0.y + 3 * u * t * t * fp.p1.y + t * t * t * fp.p1.y
    };
  }
  function strokePath(ctx, fp, width, color) {
    ctx.beginPath();
    ctx.moveTo(fp.p0.x, fp.p0.y);
    ctx.bezierCurveTo(fp.mx, fp.p0.y, fp.mx, fp.p1.y, fp.p1.x, fp.p1.y);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
    ctx.stroke();
  }
  function buildFlow() {
    var canvas = $("flow-canvas"), board = $("flow-board");
    if (!canvas || !board) { return; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = board.offsetWidth, h = board.offsetHeight;
    if (!w || !h) { return; }
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = w + "px"; canvas.style.height = h + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flowPaths = [];
    var rnd = mulberry32(20240 + (w ^ h));
    function j(v, amt) { return v + (rnd() - 0.5) * amt; }
    function addStrand(p0, p1, bull, layer, width, alpha, comet) {
      flowPaths.push({ p0: p0, p1: p1, mx: (p0.x + p1.x) / 2 + (rnd() - 0.5) * 50, bull: bull, layer: layer, w: width, alpha: alpha, comet: !!comet, ct: rnd() });
    }
    document.querySelectorAll(".flow-row").forEach(function (row) {
      if (row.offsetParent === null) { return; }
      var sym = row.getAttribute("data-sym");
      var mini = document.querySelector(".mini-card[data-sym='" + sym + "']");
      if (!mini || mini.offsetParent === null) { return; }
      var s = SAMPLE.find(function (x) { return x.sym === sym; });
      var bull = s && s.chg >= 0;
      var p0 = pointIn(row, "right"), p1 = pointIn(mini, "left");
      /* ambient background strand (jittered, thick, dim) */
      addStrand({ x: p0.x, y: j(p0.y, 12) }, { x: p1.x, y: j(p1.y, 12) }, bull, "bg", 2.6 + rnd() * 2, 0.09 + rnd() * 0.08, false);
      /* main foreground strand */
      addStrand(p0, p1, bull, "fg", 1.05 + rnd() * 0.5, 0.5 + rnd() * 0.25, rnd() < 0.55);
      var big = document.querySelector(".big-card[data-sym='" + sym + "']");
      if (big && big.offsetParent !== null) {
        var q0 = pointIn(mini, "right"), q1 = pointIn(big, "left");
        addStrand({ x: q0.x, y: j(q0.y, 10) }, { x: q1.x, y: j(q1.y, 10) }, bull, "bg", 2.4 + rnd() * 1.8, 0.09 + rnd() * 0.08, false);
        addStrand(q0, q1, bull, "fg", 1.15 + rnd() * 0.5, 0.55 + rnd() * 0.25, true);
      }
    });
    /* pre-render the background layer once (blurred, dim) — cheap per frame */
    bgLayer = document.createElement("canvas");
    bgLayer.width = w * dpr; bgLayer.height = h * dpr;
    var bctx = bgLayer.getContext("2d");
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    try { bctx.filter = "blur(2px)"; } catch (e) {}
    flowPaths.forEach(function (fp) {
      if (fp.layer !== "bg") { return; }
      strokePath(bctx, fp, fp.w, fp.bull ? "rgba(0,255,136," + fp.alpha + ")" : "rgba(255,51,85," + fp.alpha + ")");
    });
    try { bctx.filter = "none"; } catch (e) {}
    /* glowing particles ride the foreground strands */
    particles = [];
    flowPaths.forEach(function (fp, i) {
      if (fp.layer !== "fg") { return; }
      particles.push({ path: i, t: rnd(), speed: 0.0016 + rnd() * 0.0018, r: 1.7 + rnd() * 1.3 });
    });
    if (flowStatic) { drawFlowFrame(); }
  }
  function drawFlowFrame() {
    var canvas = $("flow-canvas");
    if (canvas && !document.hidden && flowVisible) {
      var ctx = canvas.getContext("2d");
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = canvas.offsetWidth, h = canvas.offsetHeight;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (bgLayer) { ctx.drawImage(bgLayer, 0, 0, w, h); }
      /* foreground strands: wide faint pass (fake glow) + narrow bright pass */
      flowPaths.forEach(function (fp) {
        if (fp.layer !== "fg") { return; }
        var base = fp.bull ? "0,255,136" : "255,51,85";
        strokePath(ctx, fp, fp.w * 3.2, "rgba(" + base + ",0.10)");
        strokePath(ctx, fp, fp.w, "rgba(" + base + "," + fp.alpha + ")");
      });
      /* bright comets sliding along some strands */
      flowPaths.forEach(function (fp) {
        if (fp.layer !== "fg" || !fp.comet) { return; }
        fp.ct = (fp.ct + 0.0018) % 1;
        var t1 = fp.ct, t0 = Math.max(0, t1 - 0.12);
        var base = fp.bull ? "0,255,136" : "255,51,85";
        ctx.beginPath();
        for (var i = 0; i <= 10; i++) {
          var p = pathPoint(fp, t0 + (t1 - t0) * i / 10);
          if (i === 0) { ctx.moveTo(p.x, p.y); } else { ctx.lineTo(p.x, p.y); }
        }
        ctx.strokeStyle = "rgba(" + base + ",0.30)"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 1.4; ctx.stroke();
      });
      /* particles */
      particles.forEach(function (pt) {
        pt.t += pt.speed;
        if (pt.t > 1) { pt.t = 0; }
        var fp = flowPaths[pt.path];
        if (!fp) { return; }
        var pos = pathPoint(fp, pt.t);
        var base = fp.bull ? "0,255,136" : "255,51,85";
        ctx.beginPath(); ctx.arc(pos.x, pos.y, pt.r * 2.6, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(" + base + ",0.18)"; ctx.fill();
        ctx.beginPath(); ctx.arc(pos.x, pos.y, pt.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.95)"; ctx.fill();
      });
    }
    if (!flowStatic) { requestAnimationFrame(drawFlowFrame); }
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
    if (mc) { mc.style.height = "280px"; drawCandles(mc, sym, { count: 40, lines: true, volume: true }); }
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
    /* pause the flow animation while the board is off-screen */
    if ("IntersectionObserver" in window && $("flow-board")) {
      new IntersectionObserver(function (entries) { flowVisible = entries[0].isIntersecting; }).observe($("flow-board"));
    }
    /* mouse-move 3D tilt on the big BULL/BEAR cards (up to ~6deg) */
    var flowRight = $("flow-right");
    if (flowRight) {
      flowRight.addEventListener("mousemove", function (ev) {
        var card = ev.target.closest(".big-card");
        if (!card) { return; }
        var r = card.getBoundingClientRect();
        var rx = (0.5 - (ev.clientY - r.top) / r.height) * 12;
        var ry = ((ev.clientX - r.left) / r.width - 0.5) * 12;
        card.style.transform = "perspective(700px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg) translateY(-3px)";
      });
      flowRight.addEventListener("mouseout", function (ev) {
        var card = ev.target.closest(".big-card");
        if (card && !card.contains(ev.relatedTarget)) { card.style.transform = ""; }
      });
    }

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
