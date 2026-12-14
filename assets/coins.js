/* Koin Baru: token ramai, baru, dipromosikan, dan pantauan + lembar detail token. */
(function () {
  "use strict";
  const A = window.APP, { $, $$, E, LS, J, cached, stale, big, price, pct, cls, age, short, isAddr, I } = A;
  const C = A.mods.coins = { seg: LS.get("cseg", "trend"), sort: LS.get("csort", "vol"), minLiq: LS.get("cmin", true), list: [], busy: false };
  const TOK = A.tokCache = {}; A.cacheToks = l => (l || []).forEach(t => { TOK[t.addr] = Object.assign(TOK[t.addr] || {}, t); });
  A.watch = () => LS.get("watch", []);
  const el = $("#p-coins");

  function shell() {
    el.innerHTML = `<div class="srch g rise"><span class="mut">${I("search")}</span><input id="cQ" placeholder="Cari nama, simbol, atau alamat token" autocomplete="off" spellcheck="false"><button class="ib press" data-act="cFind" aria-label="Cari">${I("search")}</button></div>
      ${A.seg("cseg", [["trend", "Ramai"], ["new", "Baru"], ["big", "Besar"], ["meme", "Meme"], ["boost", "Promosi"], ["watch", "Pantauan"]], C.seg)}
      <div class="g soft rise nlive" id="cLive" style="display:none"></div>
      <div class="chips" style="margin-top:10px" id="cChips"></div>
      <div class="g soft rise" style="margin-top:8px" id="cList"></div>
      <p class="note" id="cNote" hidden></p>`;
    A.segFix(el); chips();
    $("#cQ").addEventListener("keydown", e => { if (e.key === "Enter") find(); });
  }
  function chips() { $("#cChips").innerHTML = [["vol", "Volume"], ["ch", "Naik 24j"], ["mc", "Market cap"], ["age", "Terbaru"]].map(s => `<button class="chip press ${C.sort === s[0] ? "on" : ""}" data-act="cSort" data-v="${s[0]}">${s[1]}</button>`).join("") + `<button class="chip press ${C.minLiq ? "on" : ""}" data-act="cLiq">Likuiditas ≥ $10 rb</button>`; }
  // transaksi real time di pool token yang sedang dibuka
  if (A.live) A.live.on("G2", m => {
    if (!A.sheetTok || m.pa !== C.lpool) return; C.tr = [m].concat(C.tr || []).slice(0, 5); const el = $("#tTrades"); if (!el) return; const en = A.lang === "en", t = TOK[A.sheetTok] || {};
    const x = m, d = document.createElement("div"); d.className = x.ty === "b" ? "up" : "dn";
    d.innerHTML = `<b>${x.ty === "b" ? (en ? "Buy" : "Beli") : (en ? "Sell" : "Jual")}</b><span class="num">${big(+x.to).replace("$", "")} ${E(t.sym || "")}</span><span class="num">${big(+x.vo)}</span><span class="num mut">${price(+x.pu)}</span>`;
    el.prepend(d); while (el.children.length > 5) el.lastElementChild.remove();
  });
  A.onSeg.cseg = v => { C.seg = v; LS.set("cseg", v); load(true); newLive(); };
  /* Token baru Solana real time (CoinGecko WebSocket OnchainNewToken): launchpad baru, lulus ke DEX, pool DEX baru */
  C.nl = [];
  function newLive() {
    const on = C.seg === "new" && A.tab === "coins", box = $("#cLive"); if (box) box.style.display = on ? "" : "none";
    if (!A.live) return;
    if (on && !C.nlOn) { C.nlOn = true; A.live.set("OnchainNewToken", { network_ids: ["solana"], event_types: ["launchpad_new", "launchpad_graduated", "dex_new"] }, "set_filter"); }
    else if (!on && C.nlOn) { C.nlOn = false; A.live.set("OnchainNewToken", null); }
    paintNl();
  }
  function paintNl() {
    const box = $("#cLive"); if (!box || box.style.display === "none") return; const en = A.lang === "en";
    const lab = { launchpad_new: en ? "New on launchpad" : "Baru di launchpad", launchpad_graduated: en ? "Graduated to DEX" : "Lulus ke DEX", dex_new: en ? "New DEX pool" : "Pool DEX baru" };
    box.innerHTML = `<div class="nlh"><b>${en ? "Just launched on Solana" : "Baru saja muncul di Solana"}</b><span class="livebadge ${A.live && A.live.ok ? "on" : ""}">LIVE</span></div><div class="nll">` +
      (C.nl.length ? C.nl.map(x => `<div class="nlr press" data-tok="${E(x.ta)}"><span class="tag ${x.ty === "launchpad_graduated" ? "new" : x.ty === "dex_new" ? "hot" : ""}">${lab[x.ty] || x.ty}</span><b>${E(x.tsy || short(x.ta))}</b><small class="mut">${E((x.tn || "").slice(0, 22))}</small><small class="mut num" data-t="${x.t}">${age(x.t * 1000)}</small></div>`).join("")
        : `<div class="empty" style="padding:14px">${en ? "Waiting for the next new token…" : "Menunggu token baru berikutnya…"}</div>`) + `</div>`;
  }
  if (A.live) A.live.on("G4", m => { if (m.n !== "solana" || !m.ta) return; C.nl = [m].concat(C.nl.filter(x => x.ta !== m.ta)).slice(0, 8); paintNl(); });
  setInterval(() => { if (C.nl.length && A.tab === "coins") $$("#cLive [data-t]").forEach(e => e.textContent = age(+e.dataset.t * 1000)); }, 5000);
  A.acts.cSort = b => { C.sort = b.dataset.v; LS.set("csort", C.sort); chips(); paint(); };
  A.acts.cLiq = () => { C.minLiq = !C.minLiq; LS.set("cmin", C.minLiq); chips(); paint(); };
  A.acts.cFind = () => find();

  function skel() { $("#cList").innerHTML = Array(6).fill(`<div class="row"><div class="sk" style="width:34px;height:34px"></div><div class="nm"><div class="sk" style="height:12px;width:60%"></div><div class="sk" style="height:10px;width:40%;margin-top:6px"></div></div></div>`).join(""); }
  async function load(force) {
    const seg = C.seg; if (!C.list.length || force) skel();
    try {
      let l;
      if (seg === "trend") l = await cached("trend", force ? 0 : 60e3, () => A.cg(`/networks/solana/trending_pools?include=base_token&page=1`).then(A.tok.fromGecko));
      else if (seg === "new") l = await cached("newp", force ? 0 : 30e3, () => A.cg(`/networks/solana/new_pools?include=base_token&page=1`).then(A.tok.fromGecko));
      else if (seg === "big") l = await cached("big", force ? 0 : 120e3, () => J(A.CG + "/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=45&sparkline=true&price_change_percentage=1h%2C24h%2C7d").then(l => l.filter(c => !/usd|eur|dai/i.test(c.symbol) && !(Math.abs(c.current_price - 1) < .02 && Math.abs(c.price_change_percentage_7d_in_currency || 0) < 1.5)).slice(0, 30)));
      else if (seg === "meme") l = await cached("meme", force ? 0 : 120e3, () => J(A.CG + "/coins/markets?vs_currency=usd&category=solana-meme-coins&order=market_cap_desc&per_page=30&sparkline=true&price_change_percentage=1h%2C24h%2C7d"));
      else if (seg === "boost") l = await cached("boost", force ? 0 : 120e3, async () => { const b = await J("https://api.dexscreener.com/token-boosts/top/v1"); const sol = b.filter(x => x.chainId === "solana"), m = await A.dexTokens([...new Set(sol.map(x => x.tokenAddress))].slice(0, 30));
        return sol.map(x => m[x.tokenAddress] && Object.assign(m[x.tokenAddress], { img: m[x.tokenAddress].img || x.icon, boost: x.totalAmount })).filter(Boolean); });
      else { const w = A.watch(); if (!w.length) { C.list = []; paint(); return; } const m = await A.dexTokens(w.map(x => x.a)); l = w.map(x => m[x.a] || Object.assign({ addr: x.a, sym: x.s, name: x.n, ch: {} }, TOK[x.a] || {})); }
      if (seg !== C.seg) return; C.list = l; if (seg !== "big" && seg !== "meme") A.cacheToks(l); paint();
    } catch (e) { if (seg === C.seg) $("#cList").innerHTML = `<div class="empty">Belum bisa memuat: ${E(e.message)}<br><button class="btn ghost press" style="margin-top:10px" data-act="cReload">${I("ref")} Coba lagi</button></div>`; }
  }
  A.acts.cReload = () => load(true);
  /* koin besar ekosistem Solana (CoinGecko /coins/markets) dengan grafik 7 hari */
  function spark(v, up) {
    if (!v || v.length < 2) return ""; const mn = Math.min(...v), mx = Math.max(...v), w = 70, h = 26;
    const pts = v.map((x, i) => (i * w / (v.length - 1)).toFixed(1) + "," + (h - (x - mn) / ((mx - mn) || 1) * h).toFixed(1)).join(" ");
    return `<svg class="spk" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${up ? "var(--up)" : "var(--dn)"}" stroke-width="1.6"/></svg>`;
  }
  function bigRow(c, i) {
    const d7 = c.price_change_percentage_7d_in_currency, d1 = c.price_change_percentage_24h_in_currency, h1 = c.price_change_percentage_1h_in_currency;
    return `<div class="row"><span class="rk num">${i + 1}</span>${A.av({ img: c.image, sym: c.symbol })}
      <div class="nm"><b>${E((c.symbol || "").toUpperCase())}</b><small>${E(c.name || "")}</small>
        <div class="mini"><span>MC <i>${big(c.market_cap)}</i></span><span>1h <i class="${cls(h1)}">${pct(h1)}</i></span><span>7d <i class="${cls(d7)}">${pct(d7)}</i></span></div></div>
      ${spark(c.sparkline_in_7d && c.sparkline_in_7d.price, d7 >= 0)}
      <div class="pr"><b class="num">${price(c.current_price)}</b><small class="${cls(d1)}">${pct(d1)}</small></div></div>`;
  }
  function paint() {
    const mk = C.seg === "big" || C.seg === "meme"; $("#cChips").style.display = mk ? "none" : "";
    if (mk) { A.morph($("#cList"), C.list.length ? C.list.map(bigRow).join("") : `<div class="empty">Belum ada data.</div>`); $("#cNote").innerHTML = (C.seg === "meme" ? "Koin meme terbesar di Solana, urut market cap. Grafik = 7 hari terakhir." : "Koin besar di ekosistem Solana, urut market cap. Grafik = 7 hari terakhir."); return; }
    let l = C.list.slice(); if (C.minLiq && C.seg !== "watch") l = l.filter(t => (t.liq || 0) >= 10000);
    const k = { vol: t => -(t.vol || 0), ch: t => -(t.ch.h24 || -1e9), mc: t => -(t.mcap || 0), age: t => -(t.created || 0) }[C.sort];
    if (C.seg !== "new" || C.sort !== "age") l.sort((a, b) => k(a) - k(b));
    A.morph($("#cList"), l.length ? l.map(row).join("") : `<div class="empty">${C.seg === "watch" ? "Belum ada token dipantau. Buka token lalu tekan tombol bintang." : "Tidak ada token yang cocok dengan filter."}</div>`);
    $("#cNote").textContent = { trend: "Pool paling ramai di Solana. Diperbarui tiap menit.", new: "Pool yang baru dibuat (banyak dari pump.fun). Sangat berisiko — selalu cek keamanan dulu.", boost: "Token yang dibayar untuk dipromosikan di DEX Screener. Promosi bukan tanda aman.", watch: "Token yang kamu pantau." }[C.seg] || "";
  }
  function row(t) {
    const young = t.created && Date.now() - t.created < 3600e3, tx = t.tx && (t.tx.b || t.tx.s) ? `<i>${A.lang === "en" ? "Buy" : "B"} ${t.tx.b || 0} · ${A.lang === "en" ? "Sell" : "J"} ${t.tx.s || 0}</i>` : "";
    return `<div class="row press" data-tok="${E(t.addr)}" data-pool="${E(t.pool || "")}">${A.av(t)}
      <div class="nm"><b>${E(t.sym || "?")}${young ? ' <span class="tag new">' + (A.lang === "en" ? "NEW" : "BARU") + '</span>' : ""}${t.boost ? ' <span class="tag hot">PROMO</span>' : ""}</b><small>${E(t.name || "")}</small>
        <div class="mini"><span>MC <i>${big(t.mcap)}</i></span><span>${A.lang === "en" ? "Liq" : "Lik"} <i>${big(t.liq)}</i></span><span>${t.created ? age(t.created) : ""}</span>${tx ? `<span>${tx}</span>` : ""}</div></div>
      <div class="pr"><b class="num">${price(t.price)}</b><small class="${cls(t.ch.h24)}">${pct(t.ch.h24)}</small><small class="dim" style="display:block;font-weight:500">Vol ${big(t.vol)}</small></div></div>`;
  }
  async function find() {
    const q = ($("#cQ").value || "").trim(); if (!q) return;
    const ad = A.addrFrom(q); if (ad && isAddr(ad)) { A.openToken(ad); return; }
    $("#cList").innerHTML = `<div class="empty">Mencari "${E(q)}"…</div>`;
    try { const j = await J("https://api.dexscreener.com/latest/dex/search?q=" + encodeURIComponent(q)); const m = A.tok.bestPairs((j.pairs || []).filter(p => p.chainId === "solana")); const l = Object.values(m).map(A.tok.fromDex).sort((a, b) => (b.liq || 0) - (a.liq || 0)).slice(0, 25);
      A.cacheToks(l); $("#cList").innerHTML = l.length ? l.map(row).join("") : `<div class="empty">Tidak ditemukan di Solana.</div>`; $("#cNote").textContent = "";
    } catch (e) { $("#cList").innerHTML = `<div class="empty">Pencarian gagal: ${E(e.message)}</div>`; }
  }

  /* ---------- lembar detail token ---------- */
  A.openToken = async (addr, pool) => {
    const t0 = TOK[addr] || { addr, sym: "…", name: "", ch: {} }; A.sheetTok = addr;
    sheetHtml(t0, null, null); A.segFix($("#sbody"));
    try { const m = await A.dexTokens([addr]); if (m[addr]) { Object.assign(t0, m[addr]); TOK[addr] = t0; } } catch (e) {}
    if (A.sheetTok !== addr) return; sheetHtml(t0, null, null);
    const pl = pool || t0.pool; if (pl) { ohlcv(pl, "15m"); C.lpool = pl; C.tr = []; if (A.livePools) A.livePools(pl); }
    J(`https://api.rugcheck.xyz/v1/tokens/${addr}/report/summary`).then(r => { if (A.sheetTok === addr) $("#tSafe").innerHTML = safeMini(r); }).catch(() => { if (A.sheetTok === addr) $("#tSafe").innerHTML = `<div class="empty">Ringkasan keamanan belum tersedia.</div>`; });
  };
  function sheetHtml(t, r) {
    const w = A.watch().some(x => x.a === t.addr);
    A.sheet(`<div style="display:flex;align-items:center;gap:12px">${A.av(t).replace('class="av"', 'class="av" style="width:52px;height:52px;border-radius:16px"')}<div style="flex:1;min-width:0"><b style="font-size:18px">${E(t.sym)}</b><div class="mut" style="font-size:12.5px">${E(t.name || "")}</div></div>
        <button class="ib press" data-act="tWatch" data-a="${E(t.addr)}" style="${w ? "color:#ffd36b" : ""}" aria-label="Pantau">${I("star")}</button></div>
      <div class="px num" style="font-size:32px">${price(t.price)}</div>
      <div class="chips">${[["m5", "5 mnt"], ["h1", "1 jam"], ["h24", "24 jam"]].map(k => `<span class="pill ${cls(t.ch[k[0]])}">${k[1]} ${pct(t.ch[k[0]])}</span>`).join("")}</div>
      <div class="g soft card" style="margin-top:10px;padding:10px 6px 6px"><div class="chart" style="height:170px"><canvas id="tCv"></canvas><div class="ctip num" id="tTip">${t.pool ? "Memuat grafik…" : ""}</div></div>
        <div style="padding:6px 6px 2px">${A.seg("ttf", [["5m", "5 mnt"], ["15m", "15 mnt"], ["1h", "1 jam"], ["4h", "4 jam"]], "15m")}</div>
        <div class="ltr" id="tTrades" style="margin:6px"></div></div>
      <div class="grid2">${[["Market cap", big(t.mcap)], ["Likuiditas", big(t.liq)], ["Volume 24j", big(t.vol)], ["Umur pool", t.created ? age(t.created) : "–"], ["Beli / Jual 1j", t.tx ? (t.tx.b || 0) + " / " + (t.tx.s || 0) : "–"], ["DEX", E(t.dex || "–")]].map(x => `<div class="g soft kv"><small>${x[0]}</small><b class="num" style="font-size:15px">${x[1]}</b></div>`).join("")}</div>
      <div class="sec"><b>Keamanan (RugCheck)</b><button data-act="tFull" data-a="${E(t.addr)}">Laporan lengkap</button></div><div class="g soft" id="tSafe"><div class="empty">Memeriksa…</div></div>
      <div class="g soft card" style="margin-top:12px"><small class="mut">Alamat token</small><div class="addr" style="margin:4px 0 10px">${E(t.addr)}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost press" data-copy="${E(t.addr)}">${I("copy")} Salin</button><button class="btn ghost press" data-act="tAlarm" data-a="${E(t.addr)}">${I("bell")} Alarm</button>
        <button class="btn ghost press" data-open="https://dexscreener.com/solana/${E(t.pool || t.addr)}">${I("ext")} DEX Screener</button><button class="btn ghost press" data-open="https://solscan.io/token/${E(t.addr)}">${I("ext")} Solscan</button></div></div>
`);
    A.segFix($("#sbody"));
  }
  async function ohlcv(pool, tf) {
    const m = { "5m": ["minute", 5], "15m": ["minute", 15], "1h": ["hour", 1], "4h": ["hour", 4] }[tf]; A.sheetPool = pool;
    try { const j = await A.cg(`/networks/solana/pools/${pool}/ohlcv/${m[0]}?aggregate=${m[1]}&limit=100&currency=usd`); if (A.sheetPool !== pool) return;
      const pts = (j.data.attributes.ohlcv_list || []).map(k => [k[0] * 1000, +k[4]]).reverse(); if (pts.length < 2) { $("#tTip").textContent = "Data grafik belum cukup"; return; }
      A.chart($("#tCv"), pts, { tip: p => { $("#tTip").textContent = p ? price(p[1]) + " · " + new Date(p[0]).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : ""; } });
    } catch (e) { const t = $("#tTip"); if (t) t.textContent = "Grafik gagal dimuat"; }
  }
  A.onSeg.ttf = v => { const t = TOK[A.sheetTok]; if (t && t.pool) ohlcv(t.pool, v); };
  function safeMini(r) {
    const n = r.score_normalised, lv = A.riskLevel(n, r.rugged); const risks = (r.risks || []).slice(0, 4);
    return `<div class="chk"><div class="ic ${lv.c}">${I(lv.c === "ok" ? "ok" : "warn")}</div><div><b>Risiko ${lv.t} · ${n == null ? "–" : n}/100</b><small>LP terkunci ${r.lpLockedPct != null ? Math.round(r.lpLockedPct) + "%" : "–"}</small></div></div>` +
      risks.map(k => `<div class="chk"><div class="ic ${k.level === "danger" ? "bad" : "mid"}">${I("warn")}</div><div><b>${E(A.riskName(k.name))}</b><small>${E(A.riskDesc(k))}</small></div></div>`).join("");
  }
  A.acts.tWatch = b => { const a = b.dataset.a, t = TOK[a] || {}; let w = A.watch(); if (w.some(x => x.a === a)) { w = w.filter(x => x.a !== a); A.toast("Dihapus dari pantauan"); b.style.color = ""; } else { w.unshift({ a, s: t.sym, n: t.name }); A.toast("Ditambahkan ke pantauan"); b.style.color = "#ffd36b"; } LS.set("watch", w.slice(0, 60)); if (C.seg === "watch" && A.tab === "coins") load(true); };
  A.acts.tFull = b => { A.closeSheet(); A.mods.check.check(b.dataset.a); };
  A.acts.tAlarm = b => { const t = TOK[b.dataset.a] || {}; A.alarmForm(b.dataset.a, t.sym || short(b.dataset.a), t.price || 0); };

  C.show = first => { if (!C.built) { C.built = true; shell(); } A.segFix(el); load(false); newLive(); clearInterval(C.iv); C.iv = setInterval(() => { if (A.tab === "coins" && document.visibilityState === "visible" && !$("#sheet").classList.contains("on")) load(false); }, 30000); };
})();
