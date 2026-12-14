/* Beranda: harga SOL live + grafik, ringkasan jaringan & ekonomi, koin ramai, berita. Juga alarm harga. */
(function () {
  "use strict";
  const A = window.APP, { $, $$, E, LS, J, rpc, cached, stale, fmt, big, price, pct, cls, age, I } = A;
  const H = A.mods.home = { kind: LS.get("ckind", "line"), ohlc: [], tf: (v => v === "1m" ? "5m" : v)(LS.get("tf", "15m")), px: null, t24: null, ws: null, kl: [], news: null, newsAll: false };
  const TF = [["5m", "5 mnt", 96, "minute", 5], ["15m", "15 mnt", 96, "minute", 15], ["1h", "1 jam", 120, "hour", 1], ["4h", "4 jam", 120, "hour", 4], ["1d", "Harian", 120, "day", 1]];
  const SOLMINT = "So11111111111111111111111111111111111111112";
  let POOL = LS.get("solPool", "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE");   // pool SOL/USDC terbesar (dicek ulang otomatis)
  const el = $("#p-home");

  function shell() {
    el.innerHTML = `<div id="updBox">${A.updCard ? A.updCard() : ""}</div><div id="hSince"></div>` + `
      <div class="g hero rise">
        <div class="hh"><div class="lg" id="hLogo">${LS.get("solImg", "") ? `<img src="${E(LS.get("solImg", ""))}" alt="SOL">` : "SOL"}</div><div style="flex:1"><b>Solana <span class="livebadge">LIVE</span></b><small>SOL / USD</small></div><span class="pill" id="hCh">–</span></div>
        <div class="px num" id="hPx">–</div>
        <div class="hst"><span>Tertinggi 24j <b class="num" id="hHi">–</b></span><span>Terendah <b class="num" id="hLo">–</b></span><span>Volume <b class="num" id="hVol">–</b></span></div>
        <div class="chart"><canvas id="hCv"></canvas><div class="ctip num" id="hTip"></div></div>
        <div style="margin-top:10px">${A.seg("tf", TF.map(t => [t[0], t[1]]), H.tf)}</div>
        <div style="margin-top:8px">${A.seg("ckind", [["line", "Garis"], ["candle", "Candle"]], H.kind)}</div>
        <div class="ltr" id="hTrades"></div>
        <div style="display:flex;gap:8px;margin-top:12px"><button class="btn ghost press" style="flex:1" data-act="alarmSol">${I("bell")} Alarm harga SOL</button><button class="btn ghost press" data-act="shareSol" aria-label="Bagikan">${I("ext")} Bagikan</button></div>
      </div>
      <div class="grid2 rise" style="animation-delay:.06s" id="hKpi">${["TPS jaringan", "Epoch", "TVL DeFi", "Volume DEX 24j"].map(t => `<div class="g soft kv press" data-tab="fund"><small>${t}</small><b class="num">–</b><span class="mut">&nbsp;</span></div>`).join("")}</div>
<div class="g soft card press rise aicard" data-act="aiOpen" style="margin-top:12px">${A.aiMark ? A.aiMark(38) : I("spark")}<div style="flex:1"><b>${A.lang === "en" ? "Ask Pulsar" : "Tanya Pulsar"}</b><small class="mut" style="display:block">Pulsar Intelligence</small></div>${I("ext")}</div>
      <div class="sec"><b>Biaya jaringan</b><small id="hFeeT"></small></div>
      <div class="g soft card rise" id="hFee"><div class="sk" style="height:46px"></div></div>
      <div class="sec"><b>Pasar crypto</b></div>
      <div class="g soft card rise" id="hMkt"><div class="sk" style="height:60px"></div></div>
      <div class="sec"><b>Ekosistem Solana</b><small class="mut">CoinGecko</small></div>
      <div class="hscroll" id="hCgt">${Array(4).fill('<div class="g soft tcard"><div class="sk" style="height:44px"></div></div>').join("")}</div>
      <div class="sec"><b>Koin ramai sekarang</b><button data-tab="coins">Lihat semua</button></div>
      <div class="hscroll" id="hTrend">${Array(4).fill('<div class="g soft tcard"><div class="sk" style="height:60px"></div></div>').join("")}</div>
      <div class="sec"><b>Berita Solana</b><small id="hNewsAt"></small></div>
      <div class="g soft card" id="hNews"><div class="empty">Memuat berita…</div></div>`;
    A.segFix(el);
  }
  A.onSeg.tf = v => { H.tf = v; LS.set("tf", v); loadKl(); liveSub(); };
  A.onSeg.ckind = v => { H.kind = v; LS.set("ckind", v); drawKl(); };

  async function solPool() {
    try { const j = await cached("solpool", 6 * 3600e3, () => J(A.CG + "/onchain/networks/solana/tokens/" + SOLMINT + "/pools"));
      const best = (j.data || []).map(d => d.attributes).filter(a => /^SOL \/ (USDC|USDT)$/.test(a.name)).sort((x, y) => +y.volume_usd.h24 - +x.volume_usd.h24)[0];
      if (best) { POOL = best.address; LS.set("solPool", POOL); } } catch (e) { }
  }
  /* Grafik SOL = candle pasar utama (order book SOL-USD Coinbase), sama seperti chart di bursa besar.
     Pool DEX dipakai untuk daftar transaksi on-chain real time di bawah grafik. */
  const GR = { "5m": [300, 1], "15m": [900, 1], "1h": [3600, 1], "4h": [3600, 4], "1d": [86400, 1] };
  async function loadKl() {
    const g = GR[H.tf] || GR["15m"];
    try {
      const raw = await J(`https://api.exchange.coinbase.com/products/SOL-USD/candles?granularity=${g[0]}`);
      let ks = raw.map(k => [k[0] * 1000, +k[3], +k[2], +k[1], +k[4]]).sort((a, b) => a[0] - b[0]);
      if (g[1] > 1) { const out = []; ks.forEach(k => { const b = Math.floor(k[0] / (g[0] * 1000 * g[1])) * g[0] * 1000 * g[1], l = out[out.length - 1];
        if (l && l[0] === b) { l[2] = Math.max(l[2], k[2]); l[3] = Math.min(l[3], k[3]); l[4] = k[4]; } else out.push([b, k[1], k[2], k[3], k[4]]); }); ks = out; }
      H.ohlc = ks.slice(-96); H.kl = H.ohlc.map(k => [k[0], k[4]]); paintPx(H.ohlc[H.ohlc.length - 1][4]); drawKl();
    } catch (e) {
      try { const t = TF.find(x => x[0] === H.tf) || TF[1], j = await J(`${A.CG}/onchain/networks/solana/pools/${POOL}/ohlcv/${t[3]}?aggregate=${t[4]}&limit=${t[2]}&currency=usd&token=base`);
        H.ohlc = clean((j.data.attributes.ohlcv_list || []).map(k => [k[0] * 1000, +k[1], +k[2], +k[3], +k[4]]).sort((a, b) => a[0] - b[0])); H.kl = H.ohlc.map(k => [k[0], k[4]]); drawKl(); } catch (e2) { $("#hTip").textContent = "Grafik gagal dimuat"; }
    }
  }
  const when = t => new Date(t).toLocaleString(A.lang === "en" ? "en-US" : "id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  /* Pool DEX kadang mencatat transaksi kecil di harga nyasar (sumbu panjang palsu). Harga yang jauh dari median sekitarnya dirapikan. */
  function clean(ks) {
    if (ks.length < 7) return ks;
    const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
    const cl = ks.map(k => k[4]), body = med(ks.map(k => Math.abs(k[4] - k[1]))) || cl[0] * 3e-4;
    return ks.map((k, i) => {
      const m = med(cl.slice(Math.max(0, i - 3), i + 4)), lim = Math.max(body * 6, m * 2e-3), fix = v => Math.abs(v - m) > lim ? m + Math.sign(v - m) * lim : v;
      const o = fix(k[1]), c = fix(k[4]);
      return [k[0], o, Math.max(fix(k[2]), o, c), Math.min(fix(k[3]), o, c), c];
    });
  }
  /* ---- Live: transaksi pool SOL/USDC real time (CoinGecko OnchainTrade) ---- */
  function liveSub() {
    if (!A.live) return;
    A.livePools();
  }
  // OnchainTrade: pool SOL/USDC selalu, ditambah pool token yang sedang dibuka di lembar token
  A.livePools = extra => { if (!A.live) return; H.xp = extra === undefined ? H.xp : extra; const ps = ["solana:" + POOL]; if (H.xp && H.xp !== POOL) ps.push("solana:" + H.xp); A.live.set("OnchainTrade", { "network_id:pool_addresses": ps }, "set_pools"); };
  let lastDraw = 0;
  if (A.live) {
    A.live.on("G3", m => {
      if (m.pa !== POOL || m.i !== H.tf || !H.ohlc.length || m.c == null) return;
      const k = [m.t * 1000, +m.o, +m.h, +m.l, +m.c], last = H.ohlc[H.ohlc.length - 1];
      if (k[0] === last[0]) H.ohlc[H.ohlc.length - 1] = k; else if (k[0] > last[0]) { H.ohlc.push(k); H.ohlc.shift(); } else return;
      H.kl = H.ohlc.map(x => [x[0], x[4]]); paintPx(k[4]);
      if (A.tab === "home" && !$("#hTip").textContent && Date.now() - lastDraw > 900) { lastDraw = Date.now(); drawKl(); }
    });
    A.live.on("G2", m => {
      if (m.pa !== POOL || m.pu == null) return;
      H.tr = [m].concat(H.tr || []).slice(0, 5);
      const el = $("#hTrades"); if (!el || A.tab !== "home") return;
      const en = A.lang === "en";
      // hanya baris baru yang masuk (meluncur halus), baris lama diam — tidak ada kedip
      const d = document.createElement("div"); d.className = m.ty === "b" ? "up" : "dn";
      d.innerHTML = `<b>${m.ty === "b" ? (en ? "Buy" : "Beli") : (en ? "Sell" : "Jual")}</b><span class="num">${A.fmt(+m.to, 2)} SOL</span><span class="num">${big(+m.vo)}</span><span class="num mut">${price(+m.pu)}</span>`;
      el.prepend(d); while (el.children.length > 5) el.lastElementChild.remove();
    });
  }
  A.onMode = () => { try { drawKl(); } catch (e) {} };
  A.acts.shareSol = () => {
    if (!H.px) return; const tf = (TF.find(t => t[0] === H.tf) || [, ""])[1], tx = id => { const e = $(id); return e ? e.textContent : ""; };
    const ks = (H.ohlc || []).slice(); if (ks.length && H.px) { const l = ks[ks.length - 1]; ks[ks.length - 1] = [l[0], l[1], Math.max(l[2], H.px), Math.min(l[3], H.px), H.px]; }
    A.shareSolCard({ price: price(H.px), ch: H.ch, tf: (A.lang === "en" ? "Chart " : "Grafik ") + tf, ohlc: ks, hi: tx("#hHi"), lo: tx("#hLo"), vol: tx("#hVol"), trades: H.tr || [],
      text: "SOL " + price(H.px) + " (" + pct(H.ch || 0) + " 24h) · Pulsar" });
  };
  function drawKl() {
    if (!H.kl.length) return;
    if (H.kind === "candle" && H.ohlc.length) { const ks = H.ohlc.slice(-54); if (H.px) { const l = ks[ks.length - 1]; ks[ks.length - 1] = [l[0], l[1], Math.max(l[2], H.px), Math.min(l[3], H.px), H.px]; }
      A.candles($("#hCv"), ks, { tip: k => { $("#hTip").textContent = k ? `O ${price(k[1])} H ${price(k[2])} L ${price(k[3])} C ${price(k[4])} · ${when(k[0])}` : ""; } }); return; } const pts = H.kl.slice(); if (H.px) pts[pts.length - 1] = [pts[pts.length - 1][0], H.px];
    A.chart($("#hCv"), pts, { tip: p => { $("#hTip").textContent = p ? price(p[1]) + " · " + when(p[0]) : ""; } });
  }
  function paintPx(p) { const el2 = $("#hPx"); if (!el2) return; H.px = p; A.num(el2, p, price); }
  function paint24(t) {
    if (!t) return; H.t24 = t; const ch = +t.priceChangePercent || +t.P; const p = $("#hCh"); if (p) { p.className = "pill " + cls(ch); p.textContent = pct(ch); }
    const s = (id, v) => { const x = $(id); if (x) x.textContent = v; }; s("#hHi", price(+(t.highPrice || t.h))); s("#hLo", price(+(t.lowPrice || t.l))); s("#hVol", A.big(+(t.quoteVolume || t.q)));
  }
  /* harga SOL dari CoinGecko API, diperbarui tiap 15 detik (tidak lagi lewat Binance) */
  async function tick() {
    try { const m = (await J(A.CG + "/coins/markets?vs_currency=usd&ids=solana"))[0]; if (!m) throw new Error("kosong");
      paintPx(+m.current_price); LS.set("px", +m.current_price);
      if (m.image && LS.get("solImg", "") !== m.image) { LS.set("solImg", m.image); const lg = $("#hLogo"); if (lg) lg.innerHTML = `<img src="${E(m.image)}" alt="SOL">`; }
      H.ch = m.price_change_percentage_24h; LS.set("solCh", H.ch);
      paint24({ priceChangePercent: m.price_change_percentage_24h, highPrice: m.high_24h, lowPrice: m.low_24h, quoteVolume: m.total_volume });
      drawKl(); alarmLive("SOL", +m.current_price); live(true);
    } catch (e) { live(false); }
  }
  function ws() { if (H.ws) clearInterval(H.ws); if (H.kv) clearInterval(H.kv); H.kv = setInterval(() => { if (A.tab === "home" && document.visibilityState === "visible" && !$("#hTip").textContent) loadKl(); }, 15000); tick(); H.ws = setInterval(() => { if (document.visibilityState === "visible") tick(); }, 15000); }
  function live(on) { const d = $("#liveDot"), t = $("#liveTxt"); if (d) d.classList.toggle("on", on); if (t) t.textContent = on ? "Live" : "Terputus · mencoba lagi"; }

  /* Biaya prioritas Solana sekarang (Helius getPriorityFeeEstimate, akun program Jupiter = swap biasa).
     Satuan asli: micro-lamports per compute unit. Swap rata-rata ±200rb CU + biaya dasar 5.000 lamports. */
  async function fee() {
    const box = $("#hFee"); if (!box) return;
    try {
      const j = await J(A.CG + "/rpc", { body: JSON.stringify({ method: "getPriorityFeeEstimate", params: [{ accountKeys: ["JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4"], options: { includeAllPriorityFeeLevels: true } }] }) });
      const L = j.result && j.result.priorityFeeLevels; if (!L) throw 0;
      const en = A.lang === "en", px = H.px || LS.get("px", 0), sol = mu => (5000 + mu * 200000 / 1e6) / 1e9;
      const lv = [["low", en ? "Low" : "Rendah"], ["medium", en ? "Normal" : "Normal"], ["high", en ? "Fast" : "Cepat"], ["veryHigh", en ? "Urgent" : "Darurat"]];
      const m = L.medium || 0, state = m < 10000 ? ["up", en ? "Quiet" : "Sepi"] : m < 200000 ? ["", en ? "Normal" : "Normal"] : m < 2e6 ? ["warn", en ? "Busy" : "Padat"] : ["dn", en ? "Congested" : "Macet"];
      $("#hFeeT").innerHTML = `<span class="${state[0] === "warn" ? "" : state[0]}" style="${state[0] === "warn" ? "color:var(--warn)" : ""}">● ${state[1]}</span>`;
      box.innerHTML = `<div class="fee">${lv.map(l => `<div><small>${l[1]}</small><b class="num">${A.fmt(sol(L[l[0]] || 0), 6)}</b><span class="num mut">${px ? "$" + A.fmt(sol(L[l[0]] || 0) * px, 4) : ""}</span></div>`).join("")}</div>`;
    } catch (e) { box.innerHTML = `<div class="empty" style="padding:12px">${A.lang === "en" ? "Fee data unavailable." : "Data biaya belum tersedia."}</div>`; }
  }
  /* "Sejak terakhir kamu buka": maksimal 3 perubahan terpenting (dompet dipantau, token pantauan, SOL), tiap baris bisa diketuk. */
  A.acts.goWallet = b => { const a = b.dataset.a; A.go("wallet"); setTimeout(() => A.acts.wPick && A.acts.wPick({ dataset: { a } }), 250); };
  async function since() {
    const box = $("#hSince"); if (!box || H.sinceDone) return; H.sinceDone = true;
    if (A.guard) setTimeout(() => A.guard.watchToks().catch(() => {}), 4000);
    const last = LS.get("lastSeen", null), en = A.lang === "en", items = [];
    const snap = { t: Date.now(), sol: LS.get("px", 0), w: {}, k: {} };
    const wl = LS.get("wwatch", []).concat(LS.get("phAddr", null) ? [{ a: LS.get("phAddr"), n: en ? "My wallet" : "Dompet saya" }] : []).filter((x, i, a) => a.findIndex(y => y.a === x.a) === i).slice(0, 5);
    const toks = A.watch().map(x => x.a).concat(LS.get("rwatch", []).map(x => x.a)).filter((x, i, a) => x && a.indexOf(x) === i).slice(0, 20);
    try {
      const sigs = await Promise.all(wl.map(w => rpc("getSignaturesForAddress", [w.a, { limit: 20 }]).catch(() => [])));
      wl.forEach((w, i) => { const s = sigs[i] || []; snap.w[w.a] = s[0] ? s[0].signature : ""; if (!last || !last.w || last.w[w.a] == null || !s.length) return;
        let n = 0; while (n < s.length && s[n].signature !== last.w[w.a]) n++; if (n > 0) items.push({ score: 100 + n, html: `<b>${E(w.n || A.short(w.a))}</b> ${en ? (n >= 20 ? "20+ new transactions" : n + " new transaction" + (n > 1 ? "s" : "")) : (n >= 20 ? "20+ transaksi baru" : n + " transaksi baru")}`, act: `data-act="goWallet" data-a="${E(w.a)}"` }); });
      if (toks.length) { const px = await A.dexTokens(toks).catch(() => ({}));
        toks.forEach(a => { const t = px[a]; if (!t || !t.price) return; snap.k[a] = t.price; const old = last && last.k && last.k[a]; if (!old) return; const ch = (t.price / old - 1) * 100;
          if (Math.abs(ch) >= 5) items.push({ score: Math.abs(ch), html: `<b>${E(t.sym || A.short(a))}</b> <span class="${cls(ch)}">${pct(ch)}</span> ${en ? "since last visit" : "sejak terakhir dibuka"}`, act: `data-tok="${E(a)}"` }); }); }
      if (last && last.sol && snap.sol) { const ch = (snap.sol / last.sol - 1) * 100; if (Math.abs(ch) >= 1) items.push({ score: Math.abs(ch) / 2, html: `<b>SOL</b> <span class="${cls(ch)}">${pct(ch)}</span> ${en ? "since last visit" : "sejak terakhir dibuka"}`, act: "" }); }
    } catch (e) {}
    LS.set("lastSeen", snap);
    if (!last || !items.length) { box.innerHTML = ""; return; }
    const ago = age(last.t);
    box.innerHTML = `<div class="g soft card rise since"><div class="sh"><b>${en ? "Since you last opened" : "Sejak terakhir kamu buka"}</b><small class="mut">${ago} ${en ? "ago" : "lalu"}</small></div>
      ${items.sort((a, b) => b.score - a.score).slice(0, 3).map(x => `<div class="si press" ${x.act}>${x.html}<span class="mut">›</span></div>`).join("")}</div>`;
  }
  async function kpi() {
    const box = $$("#hKpi .kv"), set = (i, v, s, c) => { if (!box[i]) return; $("b", box[i]).textContent = v; const sp = $("span", box[i]); sp.innerHTML = s || "&nbsp;"; sp.className = c || "mut"; };
    rpc("getRecentPerformanceSamples", [10]).then(r => { const tps = r.reduce((a, x) => a + x.numTransactions / x.samplePeriodSecs, 0) / r.length; set(0, fmt(tps, 0), "transaksi / detik"); }).catch(() => {});
    rpc("getEpochInfo").then(r => { const p = r.slotIndex / r.slotsInEpoch * 100; set(1, "#" + r.epoch, fmt(p, 0) + "% · sisa ±" + Math.round((r.slotsInEpoch - r.slotIndex) * .4 / 3600) + " jam"); }).catch(() => {});
    cached("tvl", 3600e3, () => J("https://api.llama.fi/v2/historicalChainTvl/Solana", { filter: "tvl" })).then(t => { const n = t[t.length - 1][1], w = t[Math.max(0, t.length - 8)][1], c = (n / w - 1) * 100; set(2, big(n), pct(c) + " · 7 hari", cls(c)); }).catch(() => {});
    cached("dexs", 1800e3, () => J("https://api.llama.fi/overview/dexs/solana?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true", { filter: "llama" })).then(d => set(3, big(d.total24h), pct(d.change_1d) + " · kemarin", cls(d.change_1d))).catch(() => {});
  }
  /* pasar global (CoinGecko /global) + kategori Solana Meme (/coins/categories) */
  async function market() {
    try {
      const [g, cats] = await Promise.all([cached("cgglobal", 300e3, () => J(A.CG + "/global")), cached("cgcats", 600e3, () => J(A.CG + "/coins/categories?order=market_cap_desc"))]);
      const d = g.data, meme = (cats || []).find(c => c.id === "solana-meme-coins"), eco = (cats || []).find(c => c.id === "solana-ecosystem" && c.market_cap > 0);
      const mc = d.total_market_cap.usd, ch = d.market_cap_change_percentage_24h_usd, pctOf = k => (d.market_cap_percentage[k] || 0);
      $("#hMkt").innerHTML = `<div class="grid2 mk">
          <div><small>Market cap crypto</small><b class="num">${big(mc)}</b><span class="${cls(ch)}">${pct(ch)} · 24j</span></div>
          <div><small>Dominasi</small><b class="num">BTC ${fmt(pctOf("btc"), 1)}%</b><span class="mut">SOL ${fmt(pctOf("sol"), 2)}%</span></div>
          ${meme ? `<div><small>Meme Solana</small><b class="num">${big(meme.market_cap)}</b><span class="${cls(meme.market_cap_change_24h)}">${pct(meme.market_cap_change_24h)} · 24j</span></div>` : ""}
          ${eco ? `<div><small>Ekosistem Solana</small><b class="num">${big(eco.market_cap)}</b><span class="${cls(eco.market_cap_change_24h)}">${pct(eco.market_cap_change_24h)} · 24j</span></div>` : ""}
        </div>${meme && meme.top_3_coins ? `<div class="mk3"><small class="mut">Teratas di meme Solana</small>${meme.top_3_coins.map(u => `<img src="${E(u)}" alt="">`).join("")}</div>` : ""}`;
    } catch (e) { $("#hMkt").innerHTML = `<div class="empty">Belum bisa memuat data pasar.</div>`; }
  }
  /* proyek ekosistem Solana teratas (CoinGecko kategori solana-ecosystem), ketuk untuk tanya Pulsar */
  const ECO = ["jupiter-exchange-solana", "jito-governance-token", "pyth-network", "raydium", "bonk", "dogwifcoin", "render-token", "helium", "orca", "drift-protocol", "kamino", "pudgy-penguins", "official-trump", "wormhole", "popcat", "metaplex", "marinade", "tensor"];
  const SKIP = ["solana", "usd-coin", "tether", "wrapped-solana", "paypal-usd", "usds", "first-digital-usd"];
  async function cgTrend() {
    try { const l = await cached("solEco2", 300e3, () => J(A.CG + "/coins/markets?vs_currency=usd&ids=" + ECO.join(",") + "&order=market_cap_desc&per_page=30&price_change_percentage=24h,7d"));
      const en = A.lang === "en";
      A.morph($("#hCgt"), (l || []).filter(c => !SKIP.includes(c.id) && !/staked|wrapped|bridged/i.test(c.name)).slice(0, 14).map(c => `<div class="g soft tcard press" data-act="ecoAsk" data-n="${E(c.name)}" data-s="${E((c.symbol || "").toUpperCase())}"><div class="ti">${A.av({ img: c.image, sym: c.symbol })}<div style="min-width:0"><b>${E((c.symbol || "").toUpperCase())}</b><small style="display:block">#${c.market_cap_rank || "–"} · ${big(c.market_cap)}</small></div></div>
          <b class="num" style="display:block;margin-top:8px">${price(c.current_price)}</b><small class="${cls(c.price_change_percentage_24h)}" style="font-weight:700">${pct(c.price_change_percentage_24h)}</small> <small class="mut">${en ? "24h" : "24j"}</small></div>`).join(""));
    } catch (e) { $("#hCgt").innerHTML = `<div class="g soft tcard empty" style="flex:1 0 100%">${A.lang === "en" ? "Could not load." : "Belum bisa memuat."}</div>`; }
  }
  A.acts.ecoAsk = b => { const n = b.dataset.n, s = b.dataset.s, en = A.lang === "en"; A.acts.aiOpen(); setTimeout(() => A.acts.aiAsk({ dataset: { q: en ? `How is ${n} (${s}) doing today and what is driving it?` : `Bagaimana kondisi ${n} (${s}) hari ini dan apa pendorongnya?` } }), 300); };
  async function trend() {
    try { const l = await cached("trend", 60e3, () => A.cg(`/networks/solana/trending_pools?include=base_token&page=1`).then(A.tok.fromGecko)); A.cacheToks(l);
      A.morph($("#hTrend"), l.slice(0, 10).map(t => `<div class="g soft tcard press" data-tok="${E(t.addr)}" data-pool="${E(t.pool)}"><div class="ti">${A.av(t)}<div style="min-width:0"><b>${E(t.sym)}</b><small style="display:block">${age(t.created)}</small></div></div><b class="num" style="display:block">${price(t.price)}</b><small class="${cls(t.ch.h24)}" style="font-weight:700">${pct(t.ch.h24)}</small><small class="mut" style="display:block">Vol ${big(t.vol)}</small></div>`).join(""));
    } catch (e) { $("#hTrend").innerHTML = `<div class="g soft tcard empty" style="flex:1 0 100%">Belum bisa memuat: ${E(e.message)}</div>`; }
  }
  /* Berita Solana dari server Pulsar (/news: Cointelegraph, Decrypt, CoinDesk + gambar). Di aplikasi, judul diterjemahkan ke Indonesia. */
  const TAGS = { all: ["Semua", "All"], ecosystem: ["Ekosistem", "Ecosystem"], market: ["Pasar", "Market"], security: ["Keamanan", "Security"], policy: ["Kebijakan", "Policy"] };
  const tagL = k => (TAGS[k] || TAGS.ecosystem)[A.lang === "en" ? 1 : 0];
  H.nTag = "all";
  function newsHtml(items) {
    const en = A.lang === "en", ago = n => n.at ? age(n.at) + (en ? " ago" : " lalu") : "", T = n => (!en && (n.ti || (H.trn && H.trn[n.id]))) || n.t;
    const [h0, ...rest] = items; if (!h0) return `<div class="empty">${en ? "No news in this category." : "Belum ada berita di kategori ini."}</div>`;
    const hero = h0.img ? `<a class="nwh press" data-open="${E(h0.u)}"><img src="${E(h0.img)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"><div class="nwx"><span class="ntag ${E(h0.tag)}">${tagL(h0.tag)}</span><b>${E(T(h0))}</b><small>${E(h0.s)} · ${ago(h0)}</small></div></a>`
      : `<div class="nwl press" data-open="${E(h0.u)}"><div class="nwt"><span class="ntag ${E(h0.tag)}">${tagL(h0.tag)}</span><b>${E(T(h0))}</b><small>${E(h0.s)} · ${ago(h0)}</small></div></div>`;
    return hero + rest.map(n => `<div class="nwl press" data-open="${E(n.u)}"><div class="nwt"><span class="ntag ${E(n.tag)}">${tagL(n.tag)}</span><b>${E(T(n))}</b><small>${E(n.s)} · ${ago(n)}</small></div>${n.img ? `<img src="${E(n.img)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</div>`).join("");
  }
  async function news(force) {
    try { const j = await J(A.CG + "/news" + (force ? "?t=" + Date.now() : ""));
      H.news = (j.items || []).filter(n => n.t && n.u); LS.set("news2", H.news); paintNews(); translate();
    } catch (e) { if (!H.news) $("#hNews").innerHTML = `<div class="empty">${A.lang === "en" ? "News could not be loaded." : "Berita belum bisa dimuat."}</div>`; }
  }
  // terjemahkan judul (aplikasi Android, bahasa Indonesia); hasil disimpan supaya tidak diulang
  async function translate() {
    if (A.lang === "en" || !A.B || !A.B.tr || !H.news) return; H.trn = H.trn || LS.get("newsTr", {}); let ch = false;
    for (const n of H.news.slice(0, 10)) { if (n.ti || H.trn[n.id]) continue;
      try { H.trn[n.id] = await new Promise((res, rej) => { const id = "tr" + Date.now() + Math.random(); A.onHttpWait(id, res, rej); A.B.tr(id, n.t); setTimeout(() => rej(new Error("t")), 12000); }); ch = true; } catch (e) { } }
    if (ch) { const k = Object.keys(H.trn); if (k.length > 80) k.slice(0, k.length - 80).forEach(x => delete H.trn[x]); LS.set("newsTr", H.trn); paintNews(); }
  }
  function paintNews() { const all = H.news || []; if (!all.length) { $("#hNews").innerHTML = `<div class="empty">${A.lang === "en" ? "No news yet." : "Belum ada berita."}</div>`; return; }
    const en = A.lang === "en", l = H.nTag === "all" ? all : all.filter(n => n.tag === H.nTag), lim = H.newsAll ? 30 : 6;
    const tags = ["all"].concat(["ecosystem", "market", "security", "policy"].filter(t => all.some(n => n.tag === t)));
    $("#hNews").innerHTML = `<div class="nwf">${tags.map(t => `<button class="chip press ${H.nTag === t ? "on" : ""}" data-act="nTag" data-t="${t}">${tagL(t)}</button>`).join("")}<button class="chip press ${A.newsOn && A.newsOn() ? "on" : ""}" data-act="nBell">${I("bell")} ${A.newsOn && A.newsOn() ? (en ? "Alerts on" : "Notif aktif") : (en ? "Alerts off" : "Notif mati")}</button></div>`
      + newsHtml(l.slice(0, lim)) + (l.length > 6 ? `<div class="nwl press" data-act="newsMore" style="justify-content:center;color:var(--teal);font-weight:700">${H.newsAll ? (en ? "Show less" : "Tampilkan lebih sedikit") : (en ? "Show all (" : "Tampilkan semua (") + l.length + ")"}</div>` : ""); }
  A.acts.nTag = b => { H.nTag = b.dataset.t; paintNews(); };
  A.acts.nBell = () => { A.acts.newsTgl && A.acts.newsTgl(); paintNews(); };
  A.acts.newsMore = () => { H.newsAll = !H.newsAll; paintNews(); };

  /* ---------- alarm harga (SOL & token) ---------- */
  const alarms = () => { try { return JSON.parse((A.B && A.B.getStr("alarms")) || LS.get("alarms", "[]") || "[]"); } catch (e) { return []; } };
  const saveAlarms = l => { const s = JSON.stringify(l); if (A.B) A.B.setStr("alarms", s); LS.set("alarms", s); badge(); };
  function badge() { const n = alarms().filter(a => !a.done).length, b = $("#alN"); if (b) { b.textContent = n; b.style.display = n ? "" : "none"; } }
  A.alarms = alarms; A.saveAlarms = saveAlarms;
  function alarmLive(k, px) { const l = alarms(); let ch = false; l.forEach(a => { if (a.done || a.k !== k) return; if ((a.up && px >= a.p) || (!a.up && px <= a.p)) { a.done = true; a.hit = px; a.at = Date.now(); ch = true; A.toast(`Alarm ${a.s}: ${price(px)} ${a.up ? "naik menembus" : "turun menembus"} ${price(a.p)}`); } }); if (ch) saveAlarms(l); }
  A.alarmLive = alarmLive;
  A.alarmForm = (k, sym, cur) => {
    if (A.B && A.B.askNotif) A.B.askNotif();
    A.sheet(`<div class="sec" style="margin-top:4px"><b>Alarm harga ${E(sym)}</b><small>sekarang ${price(cur)}</small></div>
      <div class="g soft card"><div style="display:flex;gap:8px;margin-bottom:10px">${A.seg("aldir", [["up", "Naik ke atas"], ["dn", "Turun ke bawah"]], "up")}</div>
      <div class="srch g soft" style="margin:0"><span class="mut">$</span><input id="alP" inputmode="decimal" placeholder="Harga target" value="${cur ? (cur * 1.05).toPrecision(5) : ""}"></div>
      <div class="chips" style="margin-top:10px">${[-10, -5, 5, 10, 20].map(v => `<button class="chip press" data-act="alPct" data-v="${v}">${v > 0 ? "+" : ""}${v}%</button>`).join("")}</div>
      <button class="btn press" style="width:100%;margin-top:12px" data-act="alSave" data-k="${E(k)}" data-s="${E(sym)}" data-c="${cur}">${I("bell")} Pasang alarm</button></div>
      <div class="sec"><b>Alarm aktif</b></div><div class="g soft" id="alList"></div>`);
    A.segFix($("#sbody")); A.alDir = "up"; listAl();
  };
  A.onSeg.aldir = v => { A.alDir = v; };
  A.acts.alPct = b => { const s = $("[data-act=alSave]"), c = +s.dataset.c, v = +b.dataset.v; $("#alP").value = (c * (1 + v / 100)).toPrecision(5); A.alDir = v > 0 ? "up" : "dn"; $$("[data-seg=aldir] button").forEach(x => x.classList.toggle("on", x.dataset.segv === A.alDir)); A.segFix($("#sbody")); };
  A.acts.alSave = b => { const p = parseFloat(String($("#alP").value).replace(",", ".")); if (!(p > 0)) { A.toast("Isi harga target dulu"); return; } const l = alarms(); l.unshift({ k: b.dataset.k, s: b.dataset.s, p, up: A.alDir === "up", t: Date.now() }); saveAlarms(l.slice(0, 30)); A.toast("Alarm dipasang"); listAl(); };
  A.acts.alDel = b => { const l = alarms(); l.splice(+b.dataset.i, 1); saveAlarms(l); listAl(); };
  function listAl() { const l = alarms(), box = $("#alList"); if (!box) return; box.innerHTML = l.length ? l.map((a, i) => `<div class="chk"><div class="ic ${a.done ? "ok" : "mid"}">${I(a.done ? "ok" : "bell")}</div><div><b>${E(a.s)} ${a.up ? "naik ke" : "turun ke"} ${price(a.p)}</b><small>${a.done ? "Sudah kena " + price(a.hit) + " · " + age(a.at) + " lalu" : "Menunggu"}</small></div><button class="ib press" data-act="alDel" data-i="${i}" aria-label="Hapus">${I("trash")}</button></div>`).join("") : `<div class="empty">Belum ada alarm.</div>`; }
  A.acts.alarmSol = () => A.alarmForm("SOL", "SOL", H.px || 0);
  A.acts.alarms = () => A.alarmForm("SOL", "SOL", H.px || 0);
  A.onAlarms = () => { badge(); listAl(); };

  H.show = first => {
    if (!H.built) { H.built = true; shell(); const t = stale("t24"); if (t) paint24(t); if (LS.get("px", null)) paintPx(LS.get("px")); H.news = LS.get("news2", null); H.trn = LS.get("newsTr", {}); if (H.news) paintNews(); badge(); }
    if (!H.lv) { H.lv = 1; const p0 = POOL; liveSub(); solPool().then(() => { if (POOL !== p0) { loadKl(); liveSub(); } }); }
    loadKl(); since(); kpi(); fee(); market(); cgTrend(); trend(); news(false);
    if (!H.ws) ws();
    clearInterval(H.iv); H.iv = setInterval(() => { if (A.tab === "home" && document.visibilityState === "visible") { trend(); fee(); } }, 60000);
  };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { if (H.ws) tick(); if (A.B && A.B.checkAlarms) A.B.checkAlarms(); } });
  // tunggu balasan berita dari Java memakai jalur yang sama dengan http
  A.onHttpWait = (id, res, rej) => { const prev = A.onHttp; A._w = A._w || {}; A._w[id] = { res, rej }; if (!A._wrap) { A._wrap = true; const orig = A.onHttp; A.onHttp = (i, c, b) => { if (A._w[i]) { const w = A._w[i]; delete A._w[i]; c === 200 ? w.res(b) : w.rej(new Error(b)); return; } orig(i, c, b); }; } };
})();
