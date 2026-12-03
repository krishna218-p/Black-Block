/* Black Block — live delayed quotes for the board (board.html only).
   Free endpoints only, no API key, no paid service.
   1) Stooq CSV (multi-symbol, one request) for last prices.
   2) Yahoo Finance via the free allorigins proxy for previous closes / full fallback.
   Only price and day-change come from the feed. OI, strength, liquidity and
   order-block zones stay sample-model estimates. If the feed fails, the board
   keeps its sample data and the LIVE badge stays hidden. */
(function () {
  "use strict";

  var SYMBOLS = ["SBIN", "AXISBANK", "TITAN", "HDFCBANK", "RELIANCE", "TCS", "LT", "MARUTI",
    "ICICIBANK", "KOTAKBANK", "BAJFINANCE", "BHARTIARTL", "SUNPHARMA", "ULTRACEMCO",
    "INFY", "TATASTEEL", "HINDALCO", "ONGC", "WIPRO", "ITC",
    "ADANIENT", "JSWSTEEL", "VEDL", "INDIGO", "EICHERMOT", "BPCL", "NTPC", "COALINDIA"];
  var REFRESH_MS = 60000;
  var TIMEOUT_MS = 9000;

  function stooqSym(s) { return s.toLowerCase() + ".ns"; }
  function yahooSym(s) { return s + ".NS"; }

  function fetchWithTimeout(url, ms) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, ms || TIMEOUT_MS);
    return fetch(url, { signal: ctrl.signal }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) { throw new Error("HTTP " + r.status); }
      return r;
    }).catch(function (e) { clearTimeout(timer); throw e; });
  }

  /* Stooq CSV: Symbol,Date,Time,Open,High,Low,Close,Volume */
  function fetchStooq() {
    var url = "https://stooq.com/q/l/?s=" + SYMBOLS.map(stooqSym).join(",") +
      "&f=sd2t2ohlcv&h&e=csv";
    return fetchWithTimeout(url).then(function (r) { return r.text(); }).then(function (txt) {
      var out = {};
      txt.trim().split(/\r?\n/).slice(1).forEach(function (line) {
        var c = line.split(",");
        if (c.length < 8) { return; }
        var sym = (c[0] || "").toUpperCase().replace(".NS", "");
        var close = parseFloat(c[6]), open = parseFloat(c[3]);
        if (sym && isFinite(close) && close > 0) { out[sym] = { price: close, open: open }; }
      });
      return out;
    });
  }

  /* Yahoo v7 quote (all symbols, one request) via allorigins — gives previous closes. */
  function fetchYahooPrevClose() {
    var inner = "https://query1.finance.yahoo.com/v7/finance/quote?symbols=" +
      SYMBOLS.map(yahooSym).join(",");
    var url = "https://api.allorigins.win/raw?url=" + encodeURIComponent(inner);
    return fetchWithTimeout(url).then(function (r) { return r.json(); }).then(function (j) {
      var out = {};
      (j.quoteResponse && j.quoteResponse.result || []).forEach(function (q) {
        var sym = (q.symbol || "").replace(".NS", "").toUpperCase();
        if (sym && isFinite(q.regularMarketPreviousClose)) { out[sym] = q.regularMarketPreviousClose; }
      });
      return out;
    });
  }

  /* Yahoo v8 chart (one symbol per request) via allorigins — full fallback. */
  function fetchYahooChart(sym) {
    var inner = "https://query1.finance.yahoo.com/v8/finance/chart/" + yahooSym(sym);
    var url = "https://api.allorigins.win/raw?url=" + encodeURIComponent(inner);
    return fetchWithTimeout(url).then(function (r) { return r.json(); }).then(function (j) {
      var meta = j && j.chart && j.chart.result && j.chart.result[0] && j.chart.result[0].meta;
      if (!meta || !isFinite(meta.regularMarketPrice)) { throw new Error("no price for " + sym); }
      return {
        sym: sym,
        price: meta.regularMarketPrice,
        prevClose: meta.chartPreviousClose || meta.previousClose || null
      };
    });
  }

  function setLiveUI(ok, when) {
    var badge = document.getElementById("live-badge");
    var meta = document.getElementById("live-meta");
    var demo = document.getElementById("demo-label");
    if (!badge || !meta || !demo) { return; }
    if (ok) {
      badge.hidden = false;
      meta.hidden = false;
      meta.textContent = "delayed ~15 min · updated " + when;
      demo.style.display = "none";
    } else {
      badge.hidden = true;
      meta.hidden = true;
      demo.style.display = "";
    }
  }
  function istTime(d) {
    return d.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  }

  function refresh() {
    var updates = {};
    var havePrice = 0;
    return fetchStooq().then(function (stooq) {
      Object.keys(stooq).forEach(function (sym) {
        updates[sym] = { price: stooq[sym].price };
        havePrice++;
      });
      if (havePrice < SYMBOLS.length / 2) { throw new Error("stooq incomplete"); }
      /* Prefer exact day-change vs previous close from Yahoo. */
      return fetchYahooPrevClose().then(function (prev) {
        Object.keys(updates).forEach(function (sym) {
          if (prev[sym] && prev[sym] > 0) {
            updates[sym].chg = (updates[sym].price - prev[sym]) / prev[sym] * 100;
          } else if (stooq[sym].open > 0) {
            updates[sym].chg = (updates[sym].price - stooq[sym].open) / stooq[sym].open * 100;
          }
        });
        return updates;
      }).catch(function () {
        /* Yahoo prev-close failed — fall back to change vs today's open. */
        Object.keys(updates).forEach(function (sym) {
          if (stooq[sym].open > 0) {
            updates[sym].chg = (updates[sym].price - stooq[sym].open) / stooq[sym].open * 100;
          }
        });
        return updates;
      });
    }).catch(function () {
      /* Stooq failed — full fallback to Yahoo chart API per symbol. */
      return Promise.all(SYMBOLS.map(function (sym) {
        return fetchYahooChart(sym).catch(function () { return null; });
      })).then(function (rows) {
        var out = {};
        rows.forEach(function (r) {
          if (!r) { return; }
          out[r.sym] = { price: r.price };
          if (r.prevClose && r.prevClose > 0) {
            out[r.sym].chg = (r.price - r.prevClose) / r.prevClose * 100;
          }
        });
        if (Object.keys(out).length < SYMBOLS.length / 2) { throw new Error("yahoo incomplete"); }
        return out;
      });
    }).then(function (data) {
      if (window.BB && window.BB.applyLiveQuotes) { window.BB.applyLiveQuotes(data); }
      setLiveUI(true, istTime(new Date()));
    }).catch(function () {
      /* Feed unreachable — keep sample data, keep the demo label. */
      setLiveUI(false);
    });
  }

  if (document.getElementById("flow-rows")) {
    refresh();
    setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) { refresh(); }
    });
  }
})();
