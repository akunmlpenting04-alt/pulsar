/* Pulsar Live: satu koneksi WebSocket ke proxy Pulsar -> CoinGecko WebSocket (kunci tetap di server).
   Channel: OnchainTrade (transaksi pool real time), OnchainOHLCV (candle berjalan), OnchainNewToken (token baru Solana).
   Kalau gagal tersambung, aplikasi tetap jalan dengan data REST biasa (polling). */
(function () {
  "use strict";
  const A = window.APP, URL_WS = A.CG.replace("https://", "wss://") + "/ws";
  const L = A.live = { ok: false, subs: {}, fns: {}, ws: null, wait: 1000, hidT: 0 };
  const idf = ch => JSON.stringify({ channel: ch });
  const send = o => { try { if (L.ws && L.ws.readyState === 1) L.ws.send(JSON.stringify(o)); } catch (e) {} };
  function resub() { Object.keys(L.subs).forEach(ch => { send({ command: "subscribe", identifier: idf(ch) }); setTimeout(() => send({ command: "message", identifier: idf(ch), data: JSON.stringify(L.subs[ch]) }), 400); }); }
  function open() {
    if (L.ws || document.hidden) return;
    let ws; try { ws = new WebSocket(URL_WS); } catch (e) { return retry(); }
    L.ws = ws;
    ws.onopen = () => { L.wait = 1000; };
    ws.onmessage = ev => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.type === "welcome") { L.ok = true; badge(); resub(); return; }
      const c = typeof m.ch === "string" ? m.ch : m.c; if (typeof c === "string" && L.fns[c]) L.fns[c].forEach(f => { try { f(m); } catch (e) {} });
    };
    ws.onclose = () => { L.ws = null; L.ok = false; badge(); retry(); };
    ws.onerror = () => { try { ws.close(); } catch (e) {} };
  }
  function retry() { if (document.hidden) return; setTimeout(open, L.wait); L.wait = Math.min(30000, L.wait * 2); }
  function badge() { document.querySelectorAll(".livebadge").forEach(b => b.classList.toggle("on", L.ok)); }
  // set / ganti langganan satu channel. data = isi "message" (tanpa action) atau null untuk berhenti
  L.set = (ch, data, act) => {
    const prev = L.subs[ch];
    if (prev && L.ok) send({ command: "message", identifier: idf(ch), data: JSON.stringify(Object.assign({}, prev, { action: prev.action.replace("set_", "unset_") })) });
    if (!data) { delete L.subs[ch]; return; }
    const first = !prev; L.subs[ch] = Object.assign({}, data, { action: act });
    if (L.ok) { if (first) send({ command: "subscribe", identifier: idf(ch) }); setTimeout(() => send({ command: "message", identifier: idf(ch), data: JSON.stringify(L.subs[ch]) }), first ? 400 : 0); }
    else open();
  };
  L.on = (code, fn) => { (L.fns[code] = L.fns[code] || []).push(fn); };
  // hemat baterai: tutup saat aplikasi di belakang > 60 dtk, buka lagi saat kembali
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { L.hidT = setTimeout(() => { if (L.ws) { const w = L.ws; L.ws = null; w.onclose = null; try { w.close(); } catch (e) {} L.ok = false; badge(); } }, 60000); }
    else { clearTimeout(L.hidT); open(); }
  });
  setTimeout(open, 800);
})();
