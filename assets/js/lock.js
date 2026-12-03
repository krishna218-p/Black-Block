/* Black Block — password lock gate.
   The password itself is NEVER stored in this file. Only its SHA-256 hash
   is stored, and the entered value is hashed and compared against it. */
(function () {
  "use strict";
  var HASH = "83a46f00fc3ec07c4b3d42abfe50f482fe12bbae38f1616b78f6bb851bae22ab";
  var KEY = "bb_unlocked";

  function bufToHex(buf) {
    var bytes = new Uint8Array(buf), out = "";
    for (var i = 0; i < bytes.length; i++) {
      out += ("0" + bytes[i].toString(16)).slice(-2);
    }
    return out;
  }

  /* Pure-JS SHA-256 fallback (used only when crypto.subtle is unavailable,
     e.g. some file:// contexts). Standard implementation. */
  function sha256Ascii(str) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    var maxWord = Math.pow(2, 32), result = "";
    var words = [], asciiBitLength = str.length * 8;
    var hash = sha256Ascii.h = sha256Ascii.h || [], k = sha256Ascii.k = sha256Ascii.k || [];
    var primeCounter = k.length, isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (var i = 0; i < 313; i += candidate) { isComposite[i] = candidate; }
        hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    str += "\x80";
    while (str.length % 64 - 56) { str += "\x00"; }
    for (var j = 0; j < str.length; j++) {
      var word = str.charCodeAt(j);
      if (word >> 8) { return ""; } /* ASCII only */
      words[j >> 2] |= word << ((3 - j) % 4) * 8;
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (var b = 0; b < words.length;) {
      var w = words.slice(b, b += 16), oldHash = hash;
      hash = hash.slice(0, 8);
      for (var t = 0; t < 64; t++) {
        var w15 = w[t - 15], w2 = w[t - 2];
        var a = hash[0], e = hash[4];
        var temp1 = hash[7]
          + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25))
          + ((e & hash[5]) ^ (~e & hash[6]))
          + k[t]
          + (w[t] = t < 16 ? w[t] : (w[t - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[t - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        var temp2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (var h = 0; h < 8; h++) { hash[h] = (hash[h] + oldHash[h]) | 0; }
    }
    for (var x = 0; x < 8; x++) {
      for (var y = 3; y + 1; y--) {
        var b2 = (hash[x] >> (y * 8)) & 255;
        result += ((b2 < 16) ? "0" : "") + b2.toString(16);
      }
    }
    return result;
  }

  function hashPassword(text) {
    if (window.crypto && window.crypto.subtle && window.isSecureContext !== false) {
      return window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
        .then(bufToHex)
        .catch(function () { return sha256Ascii(text); });
    }
    return Promise.resolve(sha256Ascii(text));
  }

  function unlock() {
    try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
    var overlay = document.getElementById("lock-overlay");
    if (overlay) { overlay.style.display = "none"; }
    document.body.classList.remove("locked");
  }

  function init() {
    var overlay = document.getElementById("lock-overlay");
    var form = document.getElementById("lock-form");
    var input = document.getElementById("lock-password");
    var error = document.getElementById("lock-error");
    if (!overlay || !form || !input) { return; }

    var unlocked = false;
    try { unlocked = sessionStorage.getItem(KEY) === "1"; } catch (e) {}
    if (unlocked) { unlock(); return; }

    document.body.classList.add("locked");
    setTimeout(function () { input.focus(); }, 100);

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var value = input.value || "";
      if (!value) { return; }
      hashPassword(value).then(function (hex) {
        if (hex === HASH) {
          unlock();
        } else {
          if (error) { error.hidden = false; }
          input.value = "";
          input.focus();
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
