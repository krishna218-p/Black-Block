/* Black Block — theme toggle, FAQ accordion, mobile nav, demo board logic. */
(function () {
  "use strict";

  /* ---------- Theme ---------- */
  var root = document.documentElement;
  var savedTheme = null;
  try { savedTheme = localStorage.getItem("bb_theme"); } catch (e) {}
  if (savedTheme === "light" || savedTheme === "dark") {
    root.setAttribute("data-theme", savedTheme);
  }
  function syncThemeBtn() {
    var btns = document.querySelectorAll("[data-theme-toggle]");
    btns.forEach(function (b) {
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
    document.querySelectorAll(".faq-item.open").forEach(function (el) {
      el.classList.remove("open");
    });
    if (!wasOpen) { item.classList.add("open"); }
  });

  /* ---------- Demo board (board.html only) ---------- */
  var SAMPLE = [
    { sym: "SBIN", price: 842.35, chg: 2.84, strength: 94, liq: 91, sector: "Banks" },
    { sym: "AXISBANK", price: 1187.20, chg: 2.31, strength: 91, liq: 88, sector: "Banks" },
    { sym: "TITAN", price: 3412.55, chg: 2.06, strength: 89, liq: 84, sector: "Consumption" },
    { sym: "HDFCBANK", price: 1745.10, chg: 1.62, strength: 86, liq: 90, sector: "Banks" },
    { sym: "RELIANCE", price: 2987.40, chg: 1.44, strength: 84, liq: 86, sector: "Energy" },
    { sym: "TCS", price: 4210.75, chg: 1.18, strength: 81, liq: 82, sector: "IT" },
    { sym: "LT", price: 3654.30, chg: 0.92, strength: 78, liq: 79, sector: "Infra" },
    { sym: "MARUTI", price: 12480.00, chg: 0.74, strength: 75, liq: 77, sector: "Auto" },
    { sym: "INFY", price: 1854.60, chg: -2.47, strength: 93, liq: 89, sector: "IT" },
    { sym: "TATASTEEL", price: 162.35, chg: -1.85, strength: 88, liq: 83, sector: "Metals" },
    { sym: "HINDALCO", price: 684.20, chg: -1.42, strength: 85, liq: 80, sector: "Metals" },
    { sym: "ONGC", price: 312.45, chg: -1.10, strength: 82, liq: 78, sector: "Energy" },
    { sym: "WIPRO", price: 512.80, chg: -0.86, strength: 79, liq: 76, sector: "IT" },
    { sym: "ITC", price: 468.15, chg: -0.61, strength: 74, liq: 81, sector: "Consumption" }
  ];

  function fmt(n) { return n.toFixed(2); }
  function cls(chg) { return chg >= 0 ? "up" : "down"; }
  function sign(chg) { return (chg >= 0 ? "+" : "") + fmt(chg) + "%"; }

  function renderBoard() {
    var bull = document.getElementById("bullish-body");
    var bear = document.getElementById("bearish-body");
    if (!bull || !bear) { return; }
    var up = SAMPLE.filter(function (s) { return s.chg >= 0; })
      .sort(function (a, b) { return b.strength - a.strength; });
    var dn = SAMPLE.filter(function (s) { return s.chg < 0; })
      .sort(function (a, b) { return b.strength - a.strength; });
    function row(s) {
      return "<tr data-sym=\"" + s.sym + "\"><td><b>" + s.sym + "</b><br><span class='muted'>" + s.sector + "</span></td>" +
        "<td>Rs " + s.price.toLocaleString("en-IN") + "</td>" +
        "<td class='" + cls(s.chg) + "'>" + sign(s.chg) + "</td>" +
        "<td>" + s.strength + "</td><td>" + s.liq + "</td></tr>";
    }
    bull.innerHTML = up.map(row).join("");
    bear.innerHTML = dn.map(row).join("");
  }

  function drawScatter() {
    var c = document.getElementById("market-canvas");
    if (!c) { return; }
    var ctx = c.getContext("2d");
    var w = c.width = c.offsetWidth || 600, h = c.height = 320;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(154,154,176,.25)";
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
    SAMPLE.forEach(function (s, i) {
      var x = 30 + (i * 37) % (w - 60);
      var y = h / 2 - s.chg * 42;
      var r = 4 + s.strength / 22;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = s.chg >= 0 ? "rgba(34,197,94,.85)" : "rgba(239,68,68,.85)";
      ctx.fill();
      ctx.fillStyle = "#9a9ab0";
      ctx.font = "11px sans-serif";
      ctx.fillText(s.sym, x - 12, y + r + 13);
    });
  }

  function drawChart(canvas, chg) {
    if (!canvas) { return; }
    var ctx = canvas.getContext("2d");
    var w = canvas.width = canvas.offsetWidth || 480, h = canvas.height = 220;
    ctx.clearRect(0, 0, w, h);
    /* order-block zone */
    ctx.fillStyle = chg >= 0 ? "rgba(34,197,94,.14)" : "rgba(239,68,68,.14)";
    ctx.fillRect(0, h * 0.55, w, h * 0.18);
    ctx.fillStyle = chg >= 0 ? "#22c55e" : "#ef4444";
    ctx.font = "12px sans-serif";
    ctx.fillText("Order block zone", 10, h * 0.55 - 6);
    /* price line */
    var pts = [], i;
    var v = h * 0.62;
    for (i = 0; i <= 24; i++) {
      v += (Math.sin(i * 0.9) * 6) + (chg >= 0 ? -3.2 : 3.2) + (Math.random() * 6 - 3);
      pts.push([i * (w / 24), v]);
    }
    ctx.beginPath();
    pts.forEach(function (p, idx) { idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); });
    ctx.strokeStyle = chg >= 0 ? "#22c55e" : "#ef4444";
    ctx.lineWidth = 2;
    ctx.stroke();
    /* liquidity line */
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "#e8c87a";
    ctx.beginPath(); ctx.moveTo(0, h * 0.30); ctx.lineTo(w, h * 0.30); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#e8c87a";
    ctx.fillText("Liquidity level", 10, h * 0.30 - 6);
  }

  function openPopup(sym) {
    var s = SAMPLE.find(function (x) { return x.sym === sym; });
    if (!s) { return; }
    var m = document.getElementById("stock-modal");
    var title = document.getElementById("modal-title");
    var body = document.getElementById("modal-body");
    if (!m || !title || !body) { return; }
    title.textContent = s.sym + " — Order Block Chart (Demo)";
    body.innerHTML =
      "<div class='kv'><span>Price</span><b>Rs " + s.price.toLocaleString("en-IN") + "</b></div>" +
      "<div class='kv'><span>Change</span><b class='" + cls(s.chg) + "'>" + sign(s.chg) + "</b></div>" +
      "<div class='kv'><span>Strength score</span><b>" + s.strength + " / 100</b></div>" +
      "<div class='kv'><span>Liquidity score</span><b>" + s.liq + " / 100</b></div>" +
      "<div class='kv'><span>Sector</span><b>" + s.sector + "</b></div>" +
      "<canvas id='modal-chart' style='width:100%;margin-top:14px'></canvas>" +
      "<p class='muted' style='margin-top:10px'>Demo data only — not live market data and not a buy or sell recommendation.</p>";
    m.classList.add("open");
    drawChart(document.getElementById("modal-chart"), s.chg);
  }

  /* Watchlist (localStorage) */
  var WL_KEY = "bb_watchlist";
  function getWL() {
    try { return JSON.parse(localStorage.getItem(WL_KEY) || "[]"); } catch (e) { return []; }
  }
  function saveWL(list) {
    try { localStorage.setItem(WL_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function renderWL() {
    var el = document.getElementById("watchlist");
    if (!el) { return; }
    var list = getWL();
    if (!list.length) {
      el.innerHTML = "<p class='muted'>Watchlist empty. Click a stock on the board, then add it here, or use the quick-add below.</p>";
      return;
    }
    el.innerHTML = list.map(function (sym) {
      return "<span class='pill' style='margin:0 6px 6px 0'>" + sym +
        " <a href='#' data-wl-remove='" + sym + "' style='color:var(--red)'>✕</a></span>";
    }).join("");
  }

  /* Journal (localStorage) */
  var J_KEY = "bb_journal";
  function getJournal() {
    try { return JSON.parse(localStorage.getItem(J_KEY) || "[]"); } catch (e) { return []; }
  }
  function renderJournal() {
    var el = document.getElementById("journal-list");
    if (!el) { return; }
    var list = getJournal();
    if (!list.length) {
      el.innerHTML = "<p class='muted'>No journal entries yet. Add your first trade note below.</p>";
      return;
    }
    el.innerHTML = list.map(function (j) {
      return "<div class='card' style='padding:14px;margin-bottom:10px'><b>" + j.sym + "</b> — " + j.note +
        "<br><span class='muted'>" + j.date + " · " + j.result + "</span></div>";
    }).join("");
  }

  function renderHeatmap() {
    var el = document.getElementById("heatmap");
    if (!el) { return; }
    el.innerHTML = SAMPLE.map(function (s) {
      var c = s.chg > 1 ? "g" : (s.chg < -1 ? "r" : "n");
      return "<div class='heat " + c + "'>" + s.sym + "<br>" + sign(s.chg) + "</div>";
    }).join("");
  }

  function renderSectors() {
    var el = document.getElementById("sector-chips");
    if (!el) { return; }
    var sectors = {};
    SAMPLE.forEach(function (s) {
      sectors[s.sector] = (sectors[s.sector] || 0) + s.chg;
    });
    el.innerHTML = Object.keys(sectors).map(function (k) {
      var v = sectors[k];
      return "<span class='pill " + (v >= 0 ? "green" : "red") + "'>" + k + " " + (v >= 0 ? "+" : "") + v.toFixed(2) + "%</span>";
    }).join("");
  }

  /* Board init + events */
  if (document.getElementById("bullish-body")) {
    renderBoard();
    drawScatter();
    renderHeatmap();
    renderSectors();
    renderWL();
    renderJournal();
    drawChart(document.getElementById("sample-chart"), 2.84);
    window.addEventListener("resize", drawScatter);

    document.addEventListener("click", function (ev) {
      var row = ev.target.closest("tr[data-sym]");
      if (row) { openPopup(row.getAttribute("data-sym")); return; }
      var rm = ev.target.closest("[data-wl-remove]");
      if (rm) {
        ev.preventDefault();
        saveWL(getWL().filter(function (s) { return s !== rm.getAttribute("data-wl-remove"); }));
        renderWL();
        return;
      }
      var close = ev.target.closest("[data-modal-close]");
      if (close) {
        var m = document.getElementById("stock-modal");
        if (m) { m.classList.remove("open"); }
        return;
      }
      var chip = ev.target.closest("[data-sector]");
      if (chip) {
        document.querySelectorAll("[data-sector]").forEach(function (c) { c.classList.remove("active"); });
        chip.classList.add("active");
        var sector = chip.getAttribute("data-sector");
        document.querySelectorAll("tr[data-sym]").forEach(function (tr) {
          var s = SAMPLE.find(function (x) { return x.sym === tr.getAttribute("data-sym"); });
          tr.style.display = (!sector || sector === "All" || (s && s.sector === sector)) ? "" : "none";
        });
      }
    });

    var wlForm = document.getElementById("wl-form");
    if (wlForm) {
      wlForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var sel = document.getElementById("wl-select");
        var sym = sel ? sel.value : "";
        if (!sym) { return; }
        var list = getWL();
        if (list.indexOf(sym) === -1) { list.push(sym); saveWL(list); }
        renderWL();
      });
    }
    var jForm = document.getElementById("journal-form");
    if (jForm) {
      jForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var sym = document.getElementById("j-sym").value.trim().toUpperCase();
        var note = document.getElementById("j-note").value.trim();
        var result = document.getElementById("j-result").value;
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
  var idx = document.getElementById("index-sample-chart");
  if (idx) { drawChart(idx, 2.84); }
})();
