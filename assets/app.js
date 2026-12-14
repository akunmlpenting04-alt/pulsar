/* Pulsar — pemantau Solana (hanya pantau, tanpa transaksi). Data: Coingecko API, DEX Screener, GeckoTerminal, RugCheck, DefiLlama, node Solana. */
(function () {
  "use strict";
  const APP = window.APP = {};
  const B = window.SOL || null;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LS = { get(k, d) { try { const v = localStorage.getItem("vs_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem("vs_" + k, JSON.stringify(v)); } catch (e) {} } };
  const RPC = "rpc:";   // di aplikasi: Java mencoba beberapa node Solana publik bergantian

  /* ---------- jaringan ---------- */
  const CB = {}; let hid = 0;
  APP.LOGO_URI = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA1MTIgNTEyIj48ZGVmcz48bGluZWFyR3JhZGllbnQgaWQ9ImJlYW0iIHgxPSIwIiB5MT0iMSIgeDI9IjEiIHkyPSIwIj48c3RvcCBvZmZzZXQ9IjAiIHN0b3AtY29sb3I9IiM1YjZjZmYiIHN0b3Atb3BhY2l0eT0iMCIvPjxzdG9wIG9mZnNldD0iLjUiIHN0b3AtY29sb3I9IiM5ZDdiZmYiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiM1YjZjZmYiIHN0b3Atb3BhY2l0eT0iMCIvPjwvbGluZWFyR3JhZGllbnQ+CjxyYWRpYWxHcmFkaWVudCBpZD0iY29yZSI+PHN0b3Agb2Zmc2V0PSIwIiBzdG9wLWNvbG9yPSIjZmZmZmZmIi8+PHN0b3Agb2Zmc2V0PSIuMzUiIHN0b3AtY29sb3I9IiNkOWNjZmYiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiM4YTZiZmYiIHN0b3Atb3BhY2l0eT0iMCIvPjwvcmFkaWFsR3JhZGllbnQ+CjxsaW5lYXJHcmFkaWVudCBpZD0iaGwiIHgxPSIwIiB5MT0iMCIgeDI9IjAiIHkyPSIxIj48c3RvcCBvZmZzZXQ9IjAiIHN0b3AtY29sb3I9IiNmZmYiIHN0b3Atb3BhY2l0eT0iLjIyIi8+PHN0b3Agb2Zmc2V0PSIuNDUiIHN0b3AtY29sb3I9IiNmZmYiIHN0b3Atb3BhY2l0eT0iMCIvPjwvbGluZWFyR3JhZGllbnQ+CjxsaW5lYXJHcmFkaWVudCBpZD0iZWRnZSIgeDE9IjAiIHkxPSIwIiB4Mj0iMCIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iI2ZmZiIgc3RvcC1vcGFjaXR5PSIuMzUiLz48c3RvcCBvZmZzZXQ9Ii41IiBzdG9wLWNvbG9yPSIjZmZmIiBzdG9wLW9wYWNpdHk9Ii4wNCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzAwMCIgc3RvcC1vcGFjaXR5PSIuNSIvPjwvbGluZWFyR3JhZGllbnQ+CjxmaWx0ZXIgaWQ9InNoIiB4PSItMjAlIiB5PSItMjAlIiB3aWR0aD0iMTQwJSIgaGVpZ2h0PSIxNDAlIj48ZmVHYXVzc2lhbkJsdXIgaW49IlNvdXJjZUFscGhhIiBzdGREZXZpYXRpb249IjYiLz48ZmVPZmZzZXQgZHk9IjAiLz48ZmVDb21wb25lbnRUcmFuc2Zlcj48ZmVGdW5jQSB0eXBlPSJsaW5lYXIiIHNsb3BlPSIuNyIvPjwvZmVDb21wb25lbnRUcmFuc2Zlcj48ZmVNZXJnZT48ZmVNZXJnZU5vZGUvPjxmZU1lcmdlTm9kZSBpbj0iU291cmNlR3JhcGhpYyIvPjwvZmVNZXJnZT48L2ZpbHRlcj4KPGZpbHRlciBpZD0iZ2xvdyI+PGZlR2F1c3NpYW5CbHVyIHN0ZERldmlhdGlvbj0iOCIvPjwvZmlsdGVyPgo8bGluZWFyR3JhZGllbnQgaWQ9ImJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agb2Zmc2V0PSIwIiBzdG9wLWNvbG9yPSIjMTYxNjFmIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMDUwNTA3Ii8+PC9saW5lYXJHcmFkaWVudD4KPGxpbmVhckdyYWRpZW50IGlkPSJyaW5nIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agb2Zmc2V0PSIwIiBzdG9wLWNvbG9yPSIjOTk0NWZmIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMTRmMTk1Ii8+PC9saW5lYXJHcmFkaWVudD4KPGxpbmVhckdyYWRpZW50IGlkPSJyaW5nVCIgeDE9IjAiIHkxPSIwIiB4Mj0iMCIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iI2ZmZiIgc3RvcC1vcGFjaXR5PSIuNyIvPjxzdG9wIG9mZnNldD0iLjUiIHN0b3AtY29sb3I9IiNmZmYiIHN0b3Atb3BhY2l0eT0iMCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDI1NiAyNTYpIHNjYWxlKDEuNDgpIHRyYW5zbGF0ZSgtMjU2IC0yNTYpIj4KPGcgZmlsdGVyPSJ1cmwoI3NoKSIgZmlsbD0ibm9uZSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIj4KIDxnIHN0cm9rZT0idXJsKCNyaW5nKSI+PGNpcmNsZSBjeD0iMjU2IiBjeT0iMjU2IiByPSIxNTAiIHN0cm9rZS13aWR0aD0iMTAiIHN0cm9rZS1vcGFjaXR5PSIuMzUiLz4KIDxwYXRoIGQ9Ik0xNTAgMzYyIEExNTAgMTUwIDAgMCAxIDE1MCAxNTAiIHN0cm9rZS13aWR0aD0iMTYiLz48cGF0aCBkPSJNMzYyIDE1MCBBMTUwIDE1MCAwIDAgMSAzNjIgMzYyIiBzdHJva2Utd2lkdGg9IjE2Ii8+CiA8Y2lyY2xlIGN4PSIyNTYiIGN5PSIyNTYiIHI9IjkyIiBzdHJva2Utd2lkdGg9IjExIiBzdHJva2Utb3BhY2l0eT0iLjYiLz48L2c+CiA8ZyBzdHJva2U9InVybCgjcmluZ1QpIiBzdHJva2Utd2lkdGg9IjUiPjxwYXRoIGQ9Ik0xNDYgMzU2IEExNDYgMTQ2IDAgMCAxIDE0NiAxNTYiLz48cGF0aCBkPSJNMzY2IDE1NiBBMTQ2IDE0NiAwIDAgMSAzNjYgMzU2Ii8+PC9nPgo8L2c+Cjxwb2x5Z29uIHBvaW50cz0iMjU2LDI0MCA0MjQsODggMjcyLDI1NiA4OCw0MjQiIGZpbGw9InVybCgjYmVhbSkiIG9wYWNpdHk9Ii45NSIvPgo8Y2lyY2xlIGN4PSIyNTYiIGN5PSIyNTYiIHI9Ijg0IiBmaWxsPSIjOWQ3YmZmIiBvcGFjaXR5PSIuMzUiIGZpbHRlcj0idXJsKCNnbG93KSIvPgo8Y2lyY2xlIGN4PSIyNTYiIGN5PSIyNTYiIHI9IjcwIiBmaWxsPSJ1cmwoI2NvcmUpIi8+CjxjaXJjbGUgY3g9IjI1NiIgY3k9IjI1NiIgcj0iMjgiIGZpbGw9IiNmZmYiLz4KPGNpcmNsZSBjeD0iMjQ4IiBjeT0iMjQ2IiByPSIxMCIgZmlsbD0iI2ZmZiIgb3BhY2l0eT0iLjkiLz4KPC9nPjwvc3ZnPg=="; // logo tertanam: gambar dari file:// membuat canvas "tercemar" sehingga tidak bisa dibagikan
  APP.onHttp = (id, code, body) => { const c = CB[id]; if (!c) return; delete CB[id]; code === 200 ? c.res(body) : c.rej(new Error(body || "Gagal memuat")); };
  function bridge(fn, args, to) { return new Promise((res, rej) => { const id = "h" + (++hid); CB[id] = { res, rej }; setTimeout(() => { if (CB[id]) { delete CB[id]; rej(new Error("Waktu habis")); } }, to || 30000); B[fn].apply(B, [id].concat(args)); }); }
  function http(url, o) {
    o = o || {};
    if (B) return bridge("http", [url, o.body || "", o.filter || ""]);
    if (url === "rpc:") { // di browser (versi web): metode data dompet lewat proxy Pulsar (Helius), sisanya node publik
      const m = (/"method":"([A-Za-z]+)"/.exec(o.body || "") || [])[1];
      url = /^(getTokenAccountsByOwner|getSignaturesForAddress|getTransaction|getTokenLargestAccounts|getBalance)$/.test(m) ? "https://pulsar-api.bsvk-news-ai-cloud.workers.dev/rpc" : "https://solana-rpc.publicnode.com";
    }
    return fetch(url, o.body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: o.body } : {}).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); }).then(t => o.filter ? jsFilter(o.filter, t) : t);
  }
  const J = (url, o) => http(url, o).then(t => JSON.parse(t));
  const rpc = (method, params, filter) => J(RPC, { body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params || [] }), filter }).then(j => { if (j && j.error) throw new Error(j.error.message || "RPC gagal"); return filter ? j : j.result; });
  const cache = {};
  async function cached(key, ttl, fn) { const c = cache[key] || LS.get("c_" + key, null); if (c && Date.now() - c.t < ttl) { cache[key] = c; return c.v; } const v = await fn(); cache[key] = { t: Date.now(), v }; LS.set("c_" + key, cache[key]); return v; }
  function stale(key) { const c = cache[key] || LS.get("c_" + key, null); return c ? c.v : null; }
  // ringkasan saat dibuka di browser biasa (di aplikasi, ringkasan dikerjakan Java)
  function jsFilter(f, s) {
    const j = JSON.parse(s);
    if (f === "llama") { const o = {}; ["total24h", "total48hto24h", "total7d", "total30d", "change_1d", "change_7d", "change_1m", "totalAllTime"].forEach(k => { if (k in j) o[k] = j[k]; });
      o.top = (j.protocols || []).filter(p => p.total24h > 0).sort((a, b) => b.total24h - a.total24h).slice(0, 8).map(p => ({ n: p.displayName || p.name, c: p.category, v: p.total24h, ch: p.change_1d || 0 })); return JSON.stringify(o); }
    if (f === "tvl") return JSON.stringify(j.slice(-120).map(p => [p.date, p.tvl]));
    if (f === "stable") { const s2 = j.find(p => p.name === "Solana"); return JSON.stringify(s2 ? { usd: s2.totalCirculatingUSD.peggedUSD } : {}); }
    if (f === "vote") { const r = j.result, st = r.current.map(v => v.activatedStake).sort((a, b) => b - a), tot = st.reduce((a, b) => a + b, 0); let acc = 0, nak = 0; for (const v of st) { acc += v; nak++; if (acc > tot / 3) break; }
      return JSON.stringify({ active: r.current.length, delinquent: r.delinquent.length, stake: tot / 1e9, delStake: r.delinquent.reduce((a, v) => a + v.activatedStake, 0) / 1e9, nakamoto: nak }); }
    if (f === "rug") { const o = {}; ["mint", "creator", "mintAuthority", "freezeAuthority", "score", "score_normalised", "rugged", "totalHolders", "totalMarketLiquidity", "totalLPProviders", "graphInsidersDetected", "launchpad", "deployPlatform", "detectedAt", "price", "creatorBalance"].forEach(k => { if (k in j) o[k] = j[k]; });
      if (j.tokenMeta) Object.assign(o, { name: j.tokenMeta.name, symbol: j.tokenMeta.symbol, mutable: j.tokenMeta.mutable }); if (j.token) Object.assign(o, { supply: j.token.supply, decimals: j.token.decimals }); if (j.fileMeta) o.image = j.fileMeta.image;
      o.risks = j.risks || []; const th = (j.topHolders || []).slice(0, 10); o.top = th.map(h => ({ a: h.owner || h.address, p: h.pct, in: h.insider })); o.top10 = th.reduce((a, h) => a + (h.pct || 0), 0);
      const mk = j.markets || []; o.markets = mk.slice(0, 5).map(m => ({ t: m.marketType, lock: m.lp ? m.lp.lpLockedPct : 0, usd: m.lp ? (m.lp.quoteUSD || 0) + (m.lp.baseUSD || 0) : 0 })); o.lpLocked = mk.length ? mk.reduce((a, m) => a + (m.lp ? m.lp.lpLockedPct : 0), 0) / mk.length : 0;
      o.insiderNets = (j.insiderNetworks || []).length; return JSON.stringify(o); }
    return s;
  }

  /* ---------- format ---------- */
  const fmt = (v, d) => Number(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  function big(v, pre) { v = +v; if (!isFinite(v)) return "–"; const a = Math.abs(v), s = v < 0 ? "−" : "", p = pre == null ? "$" : pre;
    return s + p + (a >= 1e12 ? fmt(a / 1e12, 2) + " T" : a >= 1e9 ? fmt(a / 1e9, 2) + (APP.lang === "en" ? "B" : " M") : a >= 1e6 ? fmt(a / 1e6, 2) + (APP.lang === "en" ? "M" : " jt") : a >= 1e3 ? fmt(a / 1e3, 1) + (APP.lang === "en" ? "K" : " rb") : fmt(a, a < 10 ? 2 : 0)); }
  function price(v) { v = +v; if (!isFinite(v) || !v) return "–"; if (v >= 1000) return "$" + fmt(v, 2); if (v >= 1) return "$" + fmt(v, v >= 10 ? 2 : 3); if (v >= .01) return "$" + v.toFixed(4);
    const s = v.toFixed(20).split(".")[1], z = s.match(/^0*/)[0].length, sig = s.slice(z, z + 4).replace(/0+$/, "") || "0"; const sub = String(z).split("").map(d => "₀₁₂₃₄₅₆₇₈₉"[d]).join(""); return "$0.0" + sub + sig; }
  const pct = v => v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), Math.abs(v) >= 100 ? 0 : 2) + "%";
  const cls = v => v > 0 ? "up" : v < 0 ? "dn" : "";
  function age(ms) { const s = (Date.now() - ms) / 1000; if (!isFinite(s) || s < 0) return "–"; const en = APP.lang === "en"; return s < 60 ? Math.floor(s) + (en ? "s" : " dtk") : s < 3600 ? Math.floor(s / 60) + (en ? "m" : " mnt") : s < 86400 ? Math.floor(s / 3600) + (en ? "h" : " jam") : Math.floor(s / 86400) + (en ? "d" : " hari"); }
  const short = a => a ? a.slice(0, 4) + "…" + a.slice(-4) : "";
  const isAddr = a => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a || "");
  function addrFrom(t) { t = String(t || "").trim(); const m = t.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/g); return m ? m[m.length - 1] : ""; }

  /* ---------- ikon garis ---------- */
  const P = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    coin: '<path d="M12 3c2 3 5 4 5 8a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-7z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1.2"/><path d="M6 6l9-3 2 3"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    ext: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5v.5"/>', radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6-6"/>', spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
    dl: '<path d="M12 4v12"/><path d="M6.5 11L12 16.5 17.5 11"/><path d="M5 20h14"/>', ul: '<path d="M12 20V8"/><path d="M6.5 13L12 7.5 17.5 13"/><path d="M5 4h14"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.6 1-5.8-4.3-4.1 5.9-.9z"/>', bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4"/><path d="M12 17.5v.01"/>',
    paste: '<rect x="6" y="4" width="12" height="17" rx="2.5"/><path d="M9 4.5h6V3H9z"/><path d="M9 11h6M9 15h4"/>', ref: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    radar: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>'
  };
  const I = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n] || ""}</svg>`;
  APP.I = I;

  /* ---------- toast, sheet, navigasi ---------- */
  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.tm); toast.tm = setTimeout(() => el.classList.remove("on"), 2200); }
  APP.toast = toast;
  function sheet(html) { $("#sbody").innerHTML = html; $("#sbody").scrollTop = 0; $("#sheet").classList.add("on"); $("#veil").classList.add("on"); }
  function closeSheet() { $("#sheet").classList.remove("on"); $("#veil").classList.remove("on"); if (APP.sheetTok && APP.livePools) APP.livePools(null); APP.sheetTok = null; }
  APP.sheet = sheet; APP.closeSheet = closeSheet;
  $("#veil").addEventListener("click", closeSheet);
  (function () { let y0 = null; const s = $("#sheet"); s.addEventListener("touchstart", e => { if ($("#sbody").scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
    s.addEventListener("touchmove", e => { if (y0 == null) return; const d = e.touches[0].clientY - y0; if (d > 0) { s.style.transition = "none"; s.style.transform = `translate3d(0,${d}px,0)`; } }, { passive: true });
    s.addEventListener("touchend", e => { if (y0 == null) return; const d = e.changedTouches[0].clientY - y0; y0 = null; s.style.transition = ""; s.style.transform = ""; if (d > 110) closeSheet(); }); })();

  const TABS = [["home", "Beranda", "home"], ["coins", "Koin Baru", "coin"], ["check", "Cek Token", "shield"], ["wallet", "Dompet", "wallet"], ["fund", "Fundamental", "layers", 1], ["radar", "Radar", "radar"]];
  APP.tab = LS.get("tab", "home");
  $("#nav").insertAdjacentHTML("beforeend", TABS.filter(t => !t[3]).map(t => `<button class="press" data-tab="${t[0]}">${I(t[2])}<span>${t[1]}</span></button>`).join(""));
  function blob() { const b = $(`#nav [data-tab="${APP.tab}"]`), bl = $("#blob"); if (!b) { bl.style.opacity = 0; return; } bl.style.opacity = ""; bl.style.width = b.offsetWidth + "px"; bl.style.transform = `translateX(${b.offsetLeft - 6}px)`; bl.classList.remove("st"); void bl.offsetWidth; bl.classList.add("st"); }
  function go(t, quiet) {
    if (!TABS.some(x => x[0] === t)) t = "home";
    const prev = APP.tab; APP.tab = t; LS.set("tab", t);
    $$("#nav [data-tab]").forEach(b => b.classList.toggle("on", b.dataset.tab === t)); blob();
    $$(".page").forEach(p => p.classList.toggle("on", p.id === "p-" + t));
    if (!quiet && B && B.haptic) B.haptic();
    const m = APP.mods[t]; if (m && m.show) m.show(prev !== t);
  }
  APP.go = go; APP.mods = {};
  APP.back = () => { if ($("#sheet").classList.contains("on")) { closeSheet(); return true; } if (APP.tab !== "home") { go("home"); return true; } if (B && B.exit) B.exit(); return false; };
  window.addEventListener("resize", blob);

  /* ---------- segmen (dengan penanda yang meluncur) ---------- */
  APP.seg = (name, items, cur) => `<div class="seg" data-seg="${name}"><span class="sb"></span>${items.map(i => `<button data-segv="${i[0]}" class="${i[0] === cur ? "on" : ""}">${i[1]}</button>`).join("")}</div>`;
  APP.segFix = root => $$(".seg", root || document).forEach(s => { const on = $("button.on", s), sb = $(".sb", s); if (on && sb) { sb.style.width = on.offsetWidth + "px"; sb.style.transform = `translateX(${on.offsetLeft - 4}px)`; } });

  /* ---------- grafik garis halus dengan sentuh-geser ---------- */
  APP.chart = function (cv, pts, o) {
    o = o || {}; const dpr = Math.min(2.5, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h || !pts || pts.length < 2) return;
    cv.width = w * dpr; cv.height = h * dpr; const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vs = pts.map(p => p[1]), mn = Math.min(...vs), mx = Math.max(...vs), pad = (mx - mn) * .12 || mx * .01, lo = mn - pad, hi = mx + pad;
    const X = i => 6 + i / (pts.length - 1) * (w - 12), Y = v => 8 + (1 - (v - lo) / (hi - lo)) * (h - 20);
    const up = vs[vs.length - 1] >= vs[0], col = o.color || (up ? "#46f0a8" : "#ff6b8b");
    const draw = (hx) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = APP.ink(.06); g.lineWidth = 1; for (let k = 1; k < 4; k++) { const y = 8 + k * (h - 20) / 4; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      const path = () => { g.beginPath(); pts.forEach((p, i) => { const x = X(i), y = Y(p[1]); if (!i) g.moveTo(x, y); else { const px = X(i - 1), py = Y(pts[i - 1][1]), cx = (px + x) / 2; g.bezierCurveTo(cx, py, cx, y, x, y); } }); };
      path(); g.lineTo(X(pts.length - 1), h); g.lineTo(X(0), h); g.closePath();
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, col + "55"); gr.addColorStop(1, col + "00"); g.fillStyle = gr; g.fill();
      path(); g.strokeStyle = col + "33"; g.lineWidth = 7; g.lineJoin = "round"; g.stroke(); path(); g.strokeStyle = col; g.lineWidth = 2.2; g.stroke();
      const ly = Y(vs[vs.length - 1]); g.setLineDash([3, 4]); g.strokeStyle = APP.ink(.35); g.lineWidth = 1; g.beginPath(); g.moveTo(0, ly); g.lineTo(w, ly); g.stroke(); g.setLineDash([]);
      g.fillStyle = col; g.beginPath(); g.arc(X(pts.length - 1), ly, 3.5, 0, 7); g.fill();
      if (hx != null) { const i = Math.max(0, Math.min(pts.length - 1, Math.round((hx - 6) / (w - 12) * (pts.length - 1)))), x = X(i), y = Y(pts[i][1]);
        g.strokeStyle = APP.ink(.45); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.fillStyle = APP.ink(1); g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill();
        if (o.tip) o.tip(pts[i]); }
      else if (o.tip) o.tip(null);
    };
    draw(null);
    cv.ontouchstart = cv.ontouchmove = e => { const r = cv.getBoundingClientRect(); draw(e.touches[0].clientX - r.left); };
    cv.ontouchend = () => draw(null);
    cv.onmousemove = e => { const r = cv.getBoundingClientRect(); draw(e.clientX - r.left); }; cv.onmouseleave = () => draw(null);
  };
  /* ---------- grafik candle (OHLC) dengan sentuh-geser: k = [t, o, h, l, c] ---------- */
  APP.candles = function (cv, ks, o) {
    o = o || {}; const dpr = Math.min(2.5, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h || !ks || ks.length < 2) return;
    cv.width = w * dpr; cv.height = h * dpr; const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const AX = 46, PW = w - AX - 4;   // kolom skala harga di kanan, seperti chart bursa
    const mn = Math.min(...ks.map(k => k[3])), mx = Math.max(...ks.map(k => k[2])), pad = (mx - mn) * .06 || mx * .01, lo = mn - pad, hi = mx + pad;
    const step = PW / ks.length, bw = Math.max(2, step * .68), X = i => 2 + step * (i + .5), Y = v => 6 + (1 - (v - lo) / (hi - lo)) * (h - 22);
    const dp = hi >= 100 ? 2 : hi >= 1 ? 3 : 6, fx = v => v.toFixed(dp);
    const draw = hx => {
      g.clearRect(0, 0, w, h); g.font = "10px system-ui, sans-serif"; g.textBaseline = "middle";
      for (let j = 0; j <= 4; j++) { const v = lo + (hi - lo) * (1 - j / 4), y = Y(v); g.strokeStyle = APP.ink(.07); g.lineWidth = 1; g.beginPath(); g.moveTo(0, y); g.lineTo(PW + 2, y); g.stroke(); g.fillStyle = "rgba(255,255,255,.38)"; g.fillText(fx(v), PW + 8, y); }
      g.fillStyle = APP.ink(.42); g.textBaseline = "alphabetic";
      [0, Math.floor(ks.length / 2), ks.length - 1].forEach((i, n) => { const d = new Date(ks[i][0]), t = (ks[ks.length - 1][0] - ks[0][0]) > 2 * 864e5 ? d.getDate() + "/" + (d.getMonth() + 1) : String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); g.textAlign = n === 0 ? "left" : n === 1 ? "center" : "right"; g.fillText(t, Math.min(PW, Math.max(2, X(i))), h - 2); }); g.textAlign = "left";
      // candle digambar pas di piksel layar: badan lebar ganjil, sumbu (wick) tepat di tengah badan
      const P = v => Math.round(v * dpr) / dpr, px1 = 1 / dpr, bwd = Math.max(3, Math.round(bw * dpr) | 1);
      ks.forEach((k, i) => { const up = k[4] >= k[1], c = up ? "#26d9a0" : "#f6465d";
        const left = Math.round(X(i) * dpr - bwd / 2), cx = (left + (bwd >> 1) + .5) / dpr;
        g.strokeStyle = c; g.lineWidth = px1; g.beginPath(); g.moveTo(cx, P(Y(k[2]))); g.lineTo(cx, P(Y(k[3]))); g.stroke();
        let y1 = P(Y(Math.max(k[1], k[4]))), y2 = P(Y(Math.min(k[1], k[4]))); if (y2 - y1 < 2 * px1) { const m = (y1 + y2) / 2; y1 = P(m - px1); y2 = y1 + 2 * px1; }
        g.fillStyle = c; g.fillRect(left / dpr, y1, bwd / dpr, y2 - y1); });
      const last = ks[ks.length - 1], ly = Y(last[4]), lc = last[4] >= last[1] ? "#26d9a0" : "#f6465d";
      g.setLineDash([3, 3]); g.strokeStyle = lc; g.globalAlpha = .6; g.beginPath(); g.moveTo(0, ly); g.lineTo(PW + 2, ly); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      g.fillStyle = lc; g.fillRect(PW + 3, ly - 8, AX, 16); g.fillStyle = "#0b0b0f"; g.textBaseline = "middle"; g.font = "bold 10px system-ui, sans-serif"; g.fillText(fx(last[4]), PW + 7, ly);
      if (hx != null) { const i = Math.max(0, Math.min(ks.length - 1, Math.floor((hx - 2) / step))), x = X(i);
        g.strokeStyle = APP.ink(.4); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h - 14); g.stroke(); if (o.tip) o.tip(ks[i]); }
      else if (o.tip) o.tip(null);
    };
    draw(null);
    cv.ontouchstart = cv.ontouchmove = e => { const r = cv.getBoundingClientRect(); draw(e.touches[0].clientX - r.left); };
    cv.ontouchend = () => draw(null);
    cv.onmousemove = e => { const r = cv.getBoundingClientRect(); draw(e.clientX - r.left); }; cv.onmouseleave = () => draw(null);
  };
  APP.shareCard = async o => {
    const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#0b0d24"); bg.addColorStop(.55, "#17123a"); bg.addColorStop(1, "#071a2a"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const glow = (x, y, r, c) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(0, 0, W, H); };
    glow(900, 120, 520, "rgba(124,92,255,.35)"); glow(120, 1250, 560, "rgba(20,241,149,.16)");
    const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = APP.LOGO_URI; });
    if (img) g.drawImage(img, 72, 72, 96, 96);
    const F = (w, s) => w + " " + s + "px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
    g.fillStyle = "#fff"; g.font = F(800, 52); g.fillText("Pulsar", 190, 120); g.fillStyle = "rgba(255,255,255,.55)"; g.font = F(500, 30); g.fillText(o.sub || "Solana, live.", 190, 160);
    g.fillStyle = "rgba(255,255,255,.6)"; g.font = F(600, 34); g.fillText(o.title, 72, 290);
    g.fillStyle = "#fff"; g.font = F(800, 120); g.fillText(o.big, 72, 420);
    if (o.ch != null) { g.font = F(700, 44); g.fillStyle = o.ch >= 0 ? "#46f0a8" : "#ff6b8b"; g.fillText((o.ch >= 0 ? "▲ " : "▼ ") + Math.abs(o.ch).toFixed(2) + "%  24h", 72, 490); }
    if (o.series && o.series.length > 2) {
      const xs = o.series, mn = Math.min(...xs), mx = Math.max(...xs), x0 = 72, x1 = W - 72, y0 = 560, y1 = 860, X = i => x0 + (x1 - x0) * i / (xs.length - 1), Y = v => y1 - (y1 - y0) * (v - mn) / ((mx - mn) || 1);
      const col = xs[xs.length - 1] >= xs[0] ? "#46f0a8" : "#ff6b8b", fl = g.createLinearGradient(0, y0, 0, y1); fl.addColorStop(0, col + "55"); fl.addColorStop(1, col + "00");
      g.beginPath(); xs.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.lineTo(x1, y1 + 40); g.lineTo(x0, y1 + 40); g.closePath(); g.fillStyle = fl; g.fill();
      g.beginPath(); xs.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.strokeStyle = col; g.lineWidth = 6; g.lineJoin = "round"; g.stroke();
    }
    let y = o.series ? 960 : 600;
    (o.rows || []).slice(0, 4).forEach(r => { g.fillStyle = "rgba(255,255,255,.06)"; g.beginPath(); g.roundRect ? g.roundRect(72, y - 52, W - 144, 74, 20) : g.rect(72, y - 52, W - 144, 74); g.fill();
      g.fillStyle = "#fff"; g.font = F(700, 34); g.fillText(r[0], 100, y); g.textAlign = "right"; g.fillStyle = r[2] || "rgba(255,255,255,.75)"; g.fillText(r[1], W - 100, y); g.textAlign = "left"; y += 92; });
    g.fillStyle = "rgba(255,255,255,.45)"; g.font = F(500, 26); g.fillText(new Date().toLocaleString(APP.lang === "en" ? "en-US" : "id-ID", { dateStyle: "medium", timeStyle: "short" }), 72, H - 70);
    
    const url = cv.toDataURL("image/png");
    if (B && B.shareImage) B.shareImage(url, o.text || "Pulsar · Solana"); else { const a = document.createElement("a"); a.href = url; a.download = "pulsar.png"; a.click(); }
  };
  APP.spark = (vals, col) => { if (!vals || vals.length < 2) return ""; const mn = Math.min(...vals), mx = Math.max(...vals), w = 300, h = 60;
    const pts = vals.map((v, i) => [i / (vals.length - 1) * w, h - 4 - (v - mn) / ((mx - mn) || 1) * (h - 8)]); const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" "); col = col || "#5ff3cf";
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs><linearGradient id="sg${col.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${w} ${h} L0 ${h}Z" fill="url(#sg${col.slice(1)})"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2"/></svg>`; };

  /* ---------- token: normalisasi dari DEX Screener & GeckoTerminal ---------- */
  function fromDex(p) { return { addr: p.baseToken.address, pool: p.pairAddress, sym: p.baseToken.symbol, name: p.baseToken.name, img: p.info && p.info.imageUrl, price: +p.priceUsd, mcap: p.marketCap || p.fdv, liq: p.liquidity && p.liquidity.usd, vol: p.volume && p.volume.h24,
    ch: { m5: p.priceChange && p.priceChange.m5, h1: p.priceChange && p.priceChange.h1, h24: p.priceChange && p.priceChange.h24 }, tx: p.txns && p.txns.h1 ? { b: p.txns.h1.buys, s: p.txns.h1.sells } : null, created: p.pairCreatedAt, dex: p.dexId, url: p.url }; }
  function bestPairs(list) { const m = {}; (list || []).forEach(p => { if (!p || !p.baseToken) return; const k = p.baseToken.address, l = (p.liquidity && p.liquidity.usd) || 0; if (!m[k] || l > ((m[k].liquidity && m[k].liquidity.usd) || 0)) m[k] = p; }); return m; }
  function fromGecko(j) { const inc = {}; (j.included || []).forEach(t => { inc[t.id] = t.attributes; });
    return (j.data || []).map(d => { const a = d.attributes, bt = d.relationships.base_token.data.id, t = inc[bt] || {}; const pc = a.price_change_percentage || {}, tx = (a.transactions || {}).h1 || {};
      return { addr: bt.replace(/^solana_/, ""), pool: a.address, sym: t.symbol || (a.name || "").split(" / ")[0], name: t.name || a.name, img: t.image_url && t.image_url !== "missing.png" ? t.image_url : null, price: +a.base_token_price_usd,
        mcap: +(a.market_cap_usd || a.fdv_usd), liq: +a.reserve_in_usd, vol: +(a.volume_usd || {}).h24, ch: { m5: +pc.m5, h1: +pc.h1, h24: +pc.h24 }, tx: { b: tx.buys, s: tx.sells }, created: Date.parse(a.pool_created_at), dex: d.relationships.dex && d.relationships.dex.data.id }; }); }
  APP.tok = { fromDex, bestPairs, fromGecko };
  APP.dexTokens = async addrs => { const out = {}; for (let i = 0; i < addrs.length; i += 30) { const j = await J("https://api.dexscreener.com/tokens/v1/solana/" + addrs.slice(i, i + 30).join(",")); const m = bestPairs(j), tot = {}; (j || []).forEach(p => { if (!p || !p.liquidity) return; [p.baseToken, p.quoteToken].forEach(t => { if (t && t.address) tot[t.address] = (tot[t.address] || 0) + (+p.liquidity.usd || 0) / (t === p.baseToken ? 1 : 2); }); }); Object.keys(m).forEach(k => { out[k] = fromDex(m[k]); out[k].liqAll = tot[k] || out[k].liq; }); } return out; };
  APP.av = t => `<div class="av">${t.img ? `<img src="${E(t.img)}" loading="lazy" onerror="this.remove()">` : ""}${t.img ? "" : E((t.sym || "?").slice(0, 3).toUpperCase())}</div>`;


  /* ---------- pembaruan halus: angka berganti tanpa kedip ---------- */
  const KEEP = ["on", "open", "nu", "nd"];
  function patch(o, n) {
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || (o.nodeType === 1 && (o.getAttribute("data-tok") !== n.getAttribute("data-tok") || o.getAttribute("src") !== n.getAttribute("src")))) { o.replaceWith(n); return; }
    if (o.nodeType === 3) { if (o.nodeValue !== n.nodeValue) { o.nodeValue = n.nodeValue; const pe = o.parentNode; if (pe && pe.classList && (pe.classList.contains("num") || pe.closest(".num"))) glow(pe.closest(".num") || pe); } return; }
    if (o.nodeType !== 1) return;
    for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
    for (const a of [...n.attributes]) { if (a.name === "class") { const keep = KEEP.filter(k => o.classList.contains(k)), v = a.value + (keep.length ? " " + keep.join(" ") : ""); if (o.getAttribute("class") !== v) o.setAttribute("class", v); } else if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value); }
    if (o.tagName === "INPUT" || o.tagName === "svg" || o.tagName === "SVG") { if (o.tagName !== "INPUT" && o.innerHTML !== n.innerHTML) o.innerHTML = n.innerHTML; return; }
    const oc = [...o.childNodes], nc = [...n.childNodes];
    for (let i = 0; i < nc.length; i++) { if (i < oc.length) patch(oc[i], nc[i]); else o.appendChild(nc[i]); }
    for (let i = nc.length; i < oc.length; i++) oc[i].remove();
  }
  function glow(e) { e.classList.remove("chg"); void e.offsetWidth; e.classList.add("chg"); }
  /* ganti isi tanpa membuat ulang elemen (animasi masuk tidak diulang, gambar tidak dimuat ulang) */
  APP.morph = (box, html) => { if (!box) return; if (!box.firstChild) { box.innerHTML = html; return; } const t = document.createElement(box.tagName === "TBODY" ? "tbody" : "div"); t.innerHTML = html; const nc = [...t.childNodes], oc = [...box.childNodes];
    for (let i = 0; i < nc.length; i++) { if (i < oc.length) patch(oc[i], nc[i]); else box.appendChild(nc[i]); } for (let i = nc.length; i < oc.length; i++) oc[i].remove(); };
  /* angka bergulir halus ke nilai baru (60 fps) */
  APP.num = (e, v, f, tint) => { if (!e) return; const o = e._v; e._v = v; if (o == null || !isFinite(o) || !isFinite(v) || o === v || document.hidden) { cancelAnimationFrame(e._r); e.textContent = f(v); return; }
    if (tint !== false) { e.classList.remove("nu", "nd"); e.classList.add(v > o ? "nu" : "nd"); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove("nu", "nd"), 700); }
    const t0 = performance.now(), d = 520; cancelAnimationFrame(e._r);
    const st = k => { const p = Math.min(1, (k - t0) / d), z = 1 - Math.pow(1 - p, 3); e.textContent = f(o + (v - o) * z); if (p < 1) e._r = requestAnimationFrame(st); }; e._r = requestAnimationFrame(st); };
  Object.assign(APP, { jsFilter, $, $$, E, LS, http, J, rpc, cached, stale, fmt, big, price, pct, cls, age, short, isAddr, addrFrom, B });

  document.addEventListener("click", e => {
    const t = e.target.closest("[data-tab]"); if (t) { go(t.dataset.tab); return; }
    const sv = e.target.closest("[data-segv]"); if (sv) { const s = sv.closest(".seg"); $$("button", s).forEach(b => b.classList.toggle("on", b === sv)); APP.segFix(s.parentNode); const fn = APP.onSeg[s.dataset.seg]; if (fn) fn(sv.dataset.segv); return; }
    const cp = e.target.closest("[data-copy]"); if (cp) { if (B) B.copy(cp.dataset.copy); else try { navigator.clipboard.writeText(cp.dataset.copy); } catch (er) {} toast("Alamat disalin"); return; }
    const ou = e.target.closest("[data-open]"); if (ou) { if (B) B.openUrl(ou.dataset.open); else window.open(ou.dataset.open, "_blank"); return; }
    const tk = e.target.closest("[data-tok]"), ac = e.target.closest("[data-act]");
    if (ac && APP.acts[ac.dataset.act] && (!tk || tk.contains(ac))) { APP.acts[ac.dataset.act](ac, e); return; }   // tombol di dalam baris token didahulukan
    if (tk && APP.openToken) { APP.openToken(tk.dataset.tok, tk.dataset.pool); return; }
  });
  APP.onSeg = {}; APP.acts = {};
  /* kualitas kaca: "auto" mengukur fps saat menggulir; kalau berat (<48 fps) pindah ke mode ringan */
  if (!LS.get("fxV3", false)) { LS.set("fxV3", true); LS.set("fx", "clear"); }
  APP.fx = ["clear", "lite", "full"].includes(LS.get("fx", "clear")) ? LS.get("fx", "clear") : "clear";   // bawaan: super bening
  APP.CG = "https://pulsar-api.bsvk-news-ai-cloud.workers.dev";   // CoinGecko API lewat proxy (kunci aman di server)
  /* data on-chain: CoinGecko API (lewat proxy), cadangan GeckoTerminal publik */
  APP.cg = path => J(APP.CG + "/onchain" + path).catch(() => J("https://api.geckoterminal.com/api/v2" + path));
  /* satu tema: Solana. Pilihan hanya mode Gelap / Terang / Ikuti HP */
  document.documentElement.classList.add("solid"); document.documentElement.classList.remove("lite", "clear");
  APP.theme = "solid"; APP.setTheme = () => {};
  APP.mode = ["dark", "light", "auto"].includes(LS.get("mode", "dark")) ? LS.get("mode", "dark") : "dark";
  const mq = window.matchMedia ? matchMedia("(prefers-color-scheme: light)") : null;
  APP.isLight = () => APP.mode === "light" || (APP.mode === "auto" && !!(mq && mq.matches));
  APP.applyMode = () => { const l = APP.isLight(); document.documentElement.classList.toggle("light", l); try { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = l ? "#f7f6fc" : "#0b0b0f"; } catch (e) {} if (B && B.setLight) try { B.setLight(l); } catch (e) {} if (APP.onMode) APP.onMode(); };
  APP.setMode = m => { APP.mode = m; LS.set("mode", m); APP.applyMode(); };
  if (mq && mq.addEventListener) mq.addEventListener("change", () => { if (APP.mode === "auto") APP.applyMode(); });
  APP.ink = a => (document.documentElement.classList.contains("light") ? "rgba(24,20,48," : "rgba(255,255,255,") + a + ")";
  APP.setFx = () => {};
  (function meter() { let n = 0, t0 = 0, on = false, bad = 0;
    const tick = t => { n++; if (t - t0 < 1000) { requestAnimationFrame(tick); return; } on = false; const fps = n * 1000 / (t - t0);
      if (APP.fx === "auto" && !LS.get("fxAutoLite", false)) { if (fps < 48) bad++; else bad = Math.max(0, bad - 1); if (bad >= 2) { LS.set("fxAutoLite", true); APP.setFx("auto"); } } };
    document.addEventListener("scroll", () => { if (on || document.hidden) return; on = true; n = 0; requestAnimationFrame(t => { t0 = t; requestAnimationFrame(tick); }); }, true); })();
  /* Atribusi CoinGecko (wajib menurut aturan API & lomba): satu baris tertaut di bawah tiap halaman dan lembar */
  (function () {
    const html = '<a class="cgattr" href="https://www.coingecko.com" target="_blank" rel="noopener">Data provided by <b>CoinGecko</b></a>';
    const put = el => { if (!el || !el.firstElementChild) return; const a = el.querySelector(":scope > .cgattr"); if (!a) el.insertAdjacentHTML("beforeend", html); else if (el.lastElementChild !== a) el.appendChild(a); };
    const roots = () => [...document.querySelectorAll(".page"), document.getElementById("sbody")].filter(Boolean);
    const mo = new MutationObserver(ms => ms.forEach(m => put(m.target)));
    const init = () => roots().forEach(el => { put(el); mo.observe(el, { childList: true }); });
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  })();
  APP.start = () => { APP.applyMode(); setTimeout(() => { go("home", true); }, 30); };
  // aplikasi dibuka lagi setelah lebih dari 30 detik di belakang -> mulai dari Beranda
  let hidAt = 0; document.addEventListener("visibilitychange", () => { if (document.hidden) hidAt = Date.now(); else if (hidAt && Date.now() - hidAt > 30000) { closeSheet(); go("home", true); const p = $(".page.on"); if (p) p.scrollTop = 0; } });
})();
