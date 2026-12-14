/* Radar: memindai pool Solana dari data CoinGecko (on-chain), memberi skor momentum & risiko, dan menjelaskan alasannya.
   Semua perhitungan skor memakai aturan biasa (bukan AI) supaya bisa diperiksa. */
(function () {
  "use strict";
  const A = window.APP, { $, E, LS, J, cached, big, price, pct, cls, age, I } = A;
  /* teks dua bahasa: ID (default) & EN (untuk juri lomba) */
  const L = {
    id: { vol: v => `Volume ${v}× rata-rata`, ramai: () => "Makin ramai 15 mnt", buy: v => `Pembeli ${v}%`, up: v => `Naik ${v}% 1j`, tr: v => `${v} trader/jam`,
      liq0: () => "Likuiditas sangat tipis", liq1: () => "Likuiditas tipis", young: () => "Pool < 2 jam", fdv: () => "Nilai jauh di atas likuiditas", sell: () => "Penjual mendominasi", dn: v => `Turun ${v}% 1j`, pump: () => "Sudah naik sangat tinggi",
      segs: [["all", "Semua"], ["panas", "Panas"], ["meme", "Meme"], ["rwa", "RWA"], ["waspada", "Waspada"], ["star", "☆"]], note: "Skor dihitung dari volume, jumlah pembeli vs penjual, perubahan harga, likuiditas, dan umur pool. Ini alat bantu pantau, <b>bukan saran beli</b>.",
      pulse: "DENYUT LONG-TAIL SOLANA · 1 JAM", mB: "Pembeli unggul", mS: "Penjual unggul", mN: "Seimbang", upd: t => "diperbarui " + t + " lalu", v1: "Volume 1j", hot: "Panas", risky: "Waspada",
      bar: (b, n) => `Pembeli ${b}% · Penjual ${100 - b}% (rata-rata ${n} pool)`, none: "Tidak ada sinyal menonjol", h1: "1j", empty: "Tidak ada pool di kategori ini sekarang.", err: "Belum bisa memuat radar: ", retry: "Coba lagi", alert: "Notifikasi koin panas",
      star: "Dipantau", starAdd: v => `${v} dipantau — kamu dapat notifikasi kalau skornya naik tajam atau risikonya naik`, starDel: v => `${v} tidak dipantau lagi`, starMax: "Maksimal 10 koin dipantau", starEmpty: "Belum ada koin dipantau. Tekan ☆ di koin mana pun.",
      trT: "RAPOR RADAR · 24 JAM", trWait: "Mengumpulkan data. Koin yang ditandai Panas dinilai 20 menit kemudian.", trUp: (a, b) => `${a} dari ${b} koin Panas harganya lebih tinggi sekarang`,
      trMed: "Median sejak ditandai", trBest: "Terbaik", trWorst: "Terburuk", trNote: "Dihitung dari harga saat koin ditandai Panas vs harga sekarang. Hasil lalu bukan jaminan." },
    en: { vol: v => `Volume ${v}× avg`, ramai: () => "Getting busier (15m)", buy: v => `Buyers ${v}%`, up: v => `Up ${v}% 1h`, tr: v => `${v} traders/h`,
      liq0: () => "Very thin liquidity", liq1: () => "Thin liquidity", young: () => "Pool is less than 2h old", fdv: () => "Price value much bigger than liquidity", sell: () => "More sellers than buyers", dn: v => `Down ${v}% 1h`, pump: () => "Price already went up a lot",
      segs: [["all", "All"], ["panas", "Hot"], ["meme", "Meme"], ["rwa", "RWA"], ["waspada", "Warning"], ["star", "☆"]], note: "Scores use volume, buyers vs sellers, price change, liquidity and pool age. A monitoring aid, <b>not buy advice</b>.",
      pulse: "SOLANA LONG-TAIL PULSE · 1H", mB: "More buyers", mS: "More sellers", mN: "Balanced", upd: t => "updated " + t + " ago", v1: "Volume 1h", hot: "Hot", risky: "Warning",
      bar: (b, n) => `Buyers ${b}% · Sellers ${100 - b}% (avg of ${n} pools)`, none: "Nothing stands out", h1: "1h", empty: "No pools in this category right now.", err: "Could not load radar: ", retry: "Retry", alert: "Hot coin alerts",
      star: "Watched", starAdd: v => `Watching ${v} — you get a notification if its score jumps or its risk goes up`, starDel: v => `Stopped watching ${v}`, starMax: "You can watch up to 10 coins", starEmpty: "No watched coins yet. Tap ☆ on any coin.",
      trT: "RADAR REPORT CARD · 24H", trWait: "Collecting data. Coins marked Hot are checked 20 minutes later.", trUp: (a, b) => `${a} of ${b} Hot coins now have a higher price`,
      trMed: "Median since marked", trBest: "Best", trWorst: "Worst", trNote: "Price when the coin was marked Hot vs price now. Past results are not a promise." }
  };
  const ageL = ms => { const x = age(ms); return lang() === "en" ? x.replace(" dtk", "s").replace(" mnt", "m").replace(" jam", "h").replace(" hari", "d") : x; };
  const bigL = v => { if (lang() !== "en") return big(v); const a = Math.abs(v); return "$" + (a >= 1e9 ? (a / 1e9).toFixed(2) + "B" : a >= 1e6 ? (a / 1e6).toFixed(2) + "M" : a >= 1e3 ? (a / 1e3).toFixed(1) + "K" : a.toFixed(0)); };
  const lang = () => A.lang === "en" ? "en" : "id";
  const t = (k, ...a) => { const v = L[lang()][k]; return typeof v === "function" ? v(...a) : v; };
  const R = A.mods.radar = { seg: LS.get("rseg", "all"), list: [], t: 0, busy: false };
  const el = $("#p-radar");
  // Sumber data: proxy CoinGecko API (kunci disimpan di server, tidak di APK). Cadangan: GeckoTerminal publik (produk CoinGecko).
  const PROXY = LS.get("cgProxy", "https://pulsar-api.bsvk-news-ai-cloud.workers.dev");
  const PATHS = {
    trending: "/networks/solana/trending_pools?include=base_token&duration=1h",
    fresh: "/networks/solana/new_pools?include=base_token",
    volume: "/networks/solana/pools?include=base_token&sort=h24_volume_usd_desc"
  };
  async function get(k) {
    try { return await J(PROXY + "/onchain" + PATHS[k]); }
    catch (e) { return J("https://api.geckoterminal.com/api/v2" + PATHS[k]); }
  }
  const n = v => { v = parseFloat(v); return isFinite(v) ? v : 0; };

  function parse(j, src) {
    const inc = {}; (j.included || []).forEach(t => { inc[t.id] = t.attributes; });
    return (j.data || []).map(d => {
      const a = d.attributes, bt = d.relationships.base_token.data.id, t = inc[bt] || {}, v = a.volume_usd || {}, pc = a.price_change_percentage || {}, tx = a.transactions || {};
      const h1 = tx.h1 || {}, m15 = tx.m15 || {};
      return { addr: bt.replace(/^solana_/, ""), pool: a.address, sym: t.symbol || (a.name || "").split(" / ")[0], name: t.name || a.name,
        img: t.image_url && t.image_url !== "missing.png" ? t.image_url : null, price: n(a.base_token_price_usd), mcap: n(a.market_cap_usd) || n(a.fdv_usd), fdv: n(a.fdv_usd),
        liq: n(a.reserve_in_usd), vol: { m15: n(v.m15), h1: n(v.h1), h6: n(v.h6), h24: n(v.h24) }, ch: { m5: n(pc.m5), m15: n(pc.m15), h1: n(pc.h1), h6: n(pc.h6), h24: n(pc.h24) },
        tx: { b: n(h1.buys), s: n(h1.sells), buyers: n(h1.buyers), sellers: n(h1.sellers), traders: n(h1.unique_traders), b15: n(m15.buys), s15: n(m15.sells) },
        created: Date.parse(a.pool_created_at), src: [src] };
    });
  }

  /* Skor: momentum (0-100) & risiko (0-100) + alasan yang bisa dibaca */
  function score(p) {
    const why = [], warn = [];
    const accel = p.vol.h24 > 0 && p.vol.h1 > 0 ? p.vol.h1 * 24 / p.vol.h24 : 1;         // >1 = jam ini lebih ramai dari rata-rata 24 jam
    const accel15 = p.vol.h1 > 0 && p.vol.m15 > 0 ? p.vol.m15 * 4 / p.vol.h1 : 1;          // >1 = 15 menit terakhir makin ramai
    const tt = p.tx.b + p.tx.s, buy = tt ? p.tx.b / tt : .5;
    const wt = p.tx.buyers + p.tx.sellers, buyW = wt ? p.tx.buyers / wt : .5;
    const ageH = p.created ? (Date.now() - p.created) / 3600e3 : 999;
    // momentum mentah, lalu dipadatkan ke 0-100 (kurva S) supaya tidak gampang mentok
    let m = 0;
    const lg = x => Math.log2(Math.max(x, .05));
    m += Math.max(-12, Math.min(16, lg(accel) * 6)); if (accel >= 2) why.push(["vol", accel.toFixed(1)]);
    m += Math.max(-6, Math.min(8, lg(accel15) * 5)); if (accel15 >= 1.5) why.push(["ramai"]);
    m += Math.max(-12, Math.min(12, (buyW - .5) * 40)); if (buyW >= .6) why.push(["buy", Math.round(buyW * 100)]);
    m += Math.max(-10, Math.min(10, Math.sign(p.ch.h1) * Math.log10(1 + Math.abs(p.ch.h1)) * 6)); if (p.ch.h1 >= 15) why.push(["up", Math.round(p.ch.h1)]);
    m += Math.max(-4, Math.min(4, p.ch.m15 / 4));
    m += Math.min(6, Math.log10(1 + p.tx.traders) * 2); if (p.tx.traders >= 300) why.push(["tr", p.tx.traders]);
    m = 100 / (1 + Math.exp(-m / 18));
    let r = 0;
    if (p.liq < 15000) { r += 35; warn.push(["liq0"]); } else if (p.liq < 50000) { r += 15; warn.push(["liq1"]); }
    if (ageH < 2) { r += 20; warn.push(["young"]); } else if (ageH < 24) { r += 8; }
    if (p.fdv && p.liq && p.fdv / p.liq > 40) { r += 15; warn.push(["fdv"]); }
    if (buyW < .4 && wt > 20) { r += 15; warn.push(["sell"]); }
    if (p.ch.h1 < -20) { r += 15; warn.push(["dn", Math.round(-p.ch.h1)]); }
    if (p.ch.h24 > 500) { r += 10; warn.push(["pump"]); }
    p.mom = Math.round(Math.max(0, Math.min(100, m))); p.risk = Math.round(Math.max(0, Math.min(100, r)));
    p.why = why; p.warn = warn; p.accel = accel; p.buyW = buyW;
    // aset dunia nyata yang ditokenisasi (saham, ETF, komoditas) — bukan memecoin
    p.rwa = /xstock|securities|tokeni[sz]ed|\b(etf|fund|trust|treasury|ondo|backed)\b/i.test(p.name || "") || /^[A-Z]{1,5}x$/.test(p.sym || "");
    p.kind = p.risk >= 50 ? "waspada" : p.mom >= 65 ? "panas" : p.mom <= 35 ? "dingin" : "netral";
    return p;
  }

  async function load(force) {
    if (R.busy) return; R.busy = true;
    if (!R.list.length) el.querySelector("#rList").innerHTML = Array(6).fill(`<div class="row"><div class="sk" style="width:34px;height:34px"></div><div class="nm"><div class="sk" style="height:12px;width:60%"></div><div class="sk" style="height:10px;width:40%;margin-top:6px"></div></div></div>`).join("");
    try {
      const l = await cached("radar", force ? 0 : 60e3, async () => {
        const m = {};
        for (const k of Object.keys(PATHS)) {
          try { parse(await get(k), k).forEach(p => { if (m[p.pool]) m[p.pool].src.push(k); else m[p.pool] = p; }); } catch (e) { }
        }
        // satu token bisa punya beberapa pool: tampilkan pool paling likuid saja
        const byTok = {}; Object.values(m).forEach(p => { const o = byTok[p.addr]; if (!o) byTok[p.addr] = p; else { const keep = p.liq > o.liq ? p : o, drop = keep === p ? o : p; keep.src = Array.from(new Set(keep.src.concat(drop.src))); keep.vol = { m15: o.vol.m15 + p.vol.m15, h1: o.vol.h1 + p.vol.h1, h6: o.vol.h6 + p.vol.h6, h24: o.vol.h24 + p.vol.h24 }; byTok[p.addr] = keep; } });
        return Object.values(byTok);
      });
      R.list = l.map(score); R.t = Date.now(); A.cacheToks && A.cacheToks(R.list.map(p => ({ addr: p.addr, pool: p.pool, sym: p.sym, name: p.name, img: p.img, price: p.price, mcap: p.mcap, liq: p.liq, vol: p.vol.h24, ch: { m5: p.ch.m5, h1: p.ch.h1, h24: p.ch.h24 }, created: p.created })));
      snap(); track(); paint(); trackCard();
    } catch (e) { el.querySelector("#rList").innerHTML = `<div class="empty">${t("err")}${E(e.message)}<br><button class="btn ghost press" style="margin-top:10px" data-act="rReload">${I("ref")} ${t("retry")}</button></div>`; }
    R.busy = false;
  }
  A.acts.rReload = () => load(true);

  /* perubahan skor: dibanding pindaian ±30–90 menit lalu */
  function snap() {
    const now = Date.now(); let ss = LS.get("rsnap", []);
    if (!ss.length || now - ss[ss.length - 1].t > 10 * 60e3) { const m = {}; R.list.forEach(p => { m[p.addr] = p.mom; }); ss.push({ t: now, m }); ss = ss.filter(x => now - x.t < 3 * 3600e3).slice(-14); LS.set("rsnap", ss); }
    const base = ss.find(x => now - x.t >= 25 * 60e3 && now - x.t <= 90 * 60e3);
    R.list.forEach(p => { p.dMom = base && base.m[p.addr] != null ? p.mom - base.m[p.addr] : null; });
  }
  /* Rapor Radar: SETIAP koin yang ditandai Panas dicatat (tidak dipilih-pilih), lalu dinilai dari candle 15 menit pool-nya
     (CoinGecko onchain OHLCV) pada +15m, +1j, +4j, +24j sejak ditandai. Sinyal gagal tetap dihitung:
     turun ≥20% di +24j atau pool hilang = gagal. Sinyal hanya tercatat saat aplikasi terbuka. */
  const HZ = [["m15", 15 * 60e3], ["h1", 3600e3], ["h4", 4 * 3600e3], ["h24", 24 * 3600e3]];
  function track() {
    const now = Date.now(); let tr = LS.get("rtrack2", []).filter(x => now - x.t < 7 * 24 * 3600e3);
    R.list.forEach(p => { if (p.kind === "panas" && p.price > 0 && p.pool && !tr.some(x => x.a === p.addr && now - x.t < 24 * 3600e3)) tr.push({ a: p.addr, pool: p.pool, s: p.sym, img: p.img, t: now, p: p.price, m: p.mom, r: {} }); });
    LS.set("rtrack2", tr.slice(-200));
  }
  async function evalSig(x) {
    const now = Date.now(), due = HZ.filter(([k, ms]) => x.r[k] === undefined && now - x.t >= ms + 5 * 60e3);
    if (!due.length) return false;
    let list;
    try { const OH = R.oh || (R.oh = {}); if (!OH[x.pool] || Date.now() - OH[x.pool].t > 10 * 60e3) OH[x.pool] = { t: Date.now(), j: await A.cg(`/networks/solana/pools/${x.pool}/ohlcv/minute?aggregate=15&limit=1000&currency=usd&token=base`) }; const j = OH[x.pool].j; list = (j.data.attributes.ohlcv_list || []).map(c => [c[0] * 1000, +c[4]]).sort((a, b) => a[0] - b[0]); }
    catch (e) { A.log && A.log("radar ohlcv " + (e && e.message)); if (/404/.test(String(e && e.message))) { due.forEach(([k]) => { x.r[k] = "gone"; }); return true; } return false; }
    due.forEach(([k, ms]) => { const at = x.t + ms; let px = null; for (const c of list) { if (c[0] + 15 * 60e3 <= at) px = c[1]; else break; } if (px == null && list.length) px = list[0][1]; x.r[k] = px > 0 ? (px / x.p - 1) * 100 : "gone"; });
    return true;
  }
  async function trackCard() {
    const box = $("#rTrack"); if (!box) return; const en = lang() === "en";
    // utama: rekam jejak dari server (Cron tiap 15 menit, jalan walau aplikasi tertutup); cadangan: catatan lokal
    let tr = null, srv = null; try { srv = await cached("rtrackSrv", 120e3, () => J(PROXY + "/radar-track")); if (srv && srv.signals && srv.signals.length) tr = srv.signals; } catch (e) { }
    if (!tr) { tr = LS.get("rtrack2", []); srv = null;
      const todo = tr.filter(x => HZ.some(([k, ms]) => x.r[k] === undefined && Date.now() - x.t >= ms + 5 * 60e3)).slice(-10);
      let ch = false; for (const x of todo) { if (await evalSig(x)) ch = true; } if (ch) LS.set("rtrack2", tr); }
    const since = srv ? new Date(srv.since || srv.updated).toLocaleString(en ? "en-US" : "id-ID", { dateStyle: "medium", timeStyle: "short" }) : "";
    const note = en ? "Price when marked Hot vs. the 15-minute candle close at each horizon (CoinGecko on-chain OHLCV). Failed = −20% or worse at 24h, or the pool disappeared. " + (srv ? "Logged by the Pulsar server every 15 minutes since " + since + ", even when the app is closed." : "These signals were logged on your device while the app was open.") + " Past results are not a promise."
      : "Harga saat ditandai Panas vs harga penutupan candle 15 menit di tiap jarak waktu (OHLCV onchain CoinGecko). Gagal = turun 20% atau lebih di 24j, atau pool hilang. " + (srv ? "Dicatat server Pulsar setiap 15 menit sejak " + since + ", walau aplikasi tertutup." : "Sinyal ini dicatat di perangkatmu saat aplikasi terbuka.") + " Hasil lalu bukan jaminan.";
    const head = `<small class="mut">${en ? "RADAR TRACK RECORD · EVERY HOT SIGNAL" : "REKAM JEJAK RADAR · SEMUA SINYAL PANAS"}</small>`;
    if (!tr.length) { box.innerHTML = head + `<p class="mut" style="font-size:12.5px;margin-top:6px">${en ? "No Hot signals recorded yet. Every coin marked Hot is logged and checked after 15m, 1h, 4h and 24h." : "Belum ada sinyal Panas tercatat. Setiap koin yang ditandai Panas dicatat lalu dinilai setelah 15m, 1j, 4j dan 24j."}</p>`; return; }
    const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
    const rows = HZ.map(([k]) => { const v = tr.map(x => x.r[k]).filter(z => z !== undefined), num = v.filter(z => typeof z === "number"), gone = v.length - num.length;
      return { k, n: v.length, win: num.filter(z => z > 0).length, med: med(num.concat(Array(gone).fill(-100))), worst: num.length ? Math.min(...num) : null, gone }; });
    const lab = { m15: "15m", h1: en ? "1h" : "1j", h4: en ? "4h" : "4j", h24: en ? "24h" : "24j" };
    const failed = tr.filter(x => x.r.h24 === "gone" || (typeof x.r.h24 === "number" && x.r.h24 <= -20)).length, judged24 = tr.filter(x => x.r.h24 !== undefined).length;
    const cell = z => z === undefined ? `<span class="mut">…</span>` : z === "gone" ? `<span class="dn">${en ? "gone" : "hilang"}</span>` : `<span class="${cls(z)}">${pct(z)}</span>`;
    box.innerHTML = head + `<b style="display:block;margin:4px 0 8px">${tr.length} ${en ? "signals logged" : "sinyal tercatat"} · ${judged24 ? `${failed}/${judged24} ${en ? "failed at 24h" : "gagal di 24j"}` : en ? "24h results pending" : "hasil 24j menunggu"}</b>
      <table class="rt num"><tr><th></th><th>${en ? "Judged" : "Dinilai"}</th><th>${en ? "Up" : "Naik"}</th><th>Median</th><th>${en ? "Worst" : "Terburuk"}</th></tr>
      ${rows.map(r => `<tr><td>+${lab[r.k]}</td><td>${r.n}</td><td>${r.n ? Math.round(r.win / r.n * 100) + "%" : "–"}</td><td>${r.med == null ? "–" : `<span class="${cls(r.med)}">${pct(r.med)}</span>`}</td><td>${r.worst == null ? "–" : `<span class="${cls(r.worst)}">${pct(r.worst)}</span>`}</td></tr>`).join("")}</table>
      <details class="meth"><summary>${en ? "Latest signals (including failures)" : "Sinyal terakhir (termasuk yang gagal)"}</summary><p>${E(note)}</p>
      <div class="rts mut" style="border:0"><small>Token</small><small>${en ? "marked" : "ditandai"}</small>${HZ.map(([k]) => `<span><small>+${lab[k]}</small></span>`).join("")}</div>${tr.slice(-12).reverse().map(x => `<div class="rts press" data-tok="${E(x.a)}"><b>${E(x.s)}</b><small class="mut">${ageL(x.t)}</small>${HZ.map(([k]) => `<span>${cell(x.r[k])}</span>`).join("")}</div>`).join("")}</details>
`;
  }
  /* pantau koin dari Radar: notifikasi latar belakang kalau skor melonjak / risiko naik */
  const watchL = () => LS.get("rwatch", []);
  A.acts.rStar = b => {
    const a = b.dataset.a, w = watchL(), i = w.findIndex(x => x.a === a), p = R.list.find(x => x.addr === a);
    if (i >= 0) { w.splice(i, 1); A.toast(t("starDel", p ? p.sym : (w[i] && w[i].s) || "")); }
    else { if (w.length >= 10) { A.toast(t("starMax")); return; } w.push({ a, s: p ? p.sym : "?", p: p ? p.pool : "", m: p ? p.mom : 0, r: p ? p.risk : 0 }); A.toast(t("starAdd", p ? p.sym : "")); if (A.B && A.B.askNotif) A.B.askNotif(); }
    LS.set("rwatch", w); if (A.B) A.B.setStr("radarWatch", JSON.stringify(w)); paint();
  };
  function shell() {
    el.innerHTML = `<div class="card g rise" id="rPulse"></div>
      <div class="rhead">${A.seg("rseg", t("segs"), R.seg)}</div>
      <button class="chip press ralert ${alertOn() ? "on" : ""}" data-act="rAlert">${I("bell")} ${t("alert")}: ${alertOn() ? "ON" : "OFF"}</button>
      <div class="g soft rise" style="margin-top:10px" id="rList"></div>
      <div class="card g soft rise" style="margin-top:12px" id="rTrack"></div>
`;
    A.segFix(el);
  }
  const alertOn = () => (A.B ? A.B.getStr("radarAlert") : LS.get("radarAlert", "")) === "1";
  A.acts.rLang = () => { const v = lang() === "en" ? "id" : "en"; LS.set("rlang", v); if (A.B) A.B.setStr("rlang", v); shell(); paint(); };
  A.acts.rAlert = () => { const v = alertOn() ? "" : "1"; if (A.B) { A.B.setStr("radarAlert", v); if (v && A.B.askNotif) A.B.askNotif(); } else LS.set("radarAlert", v);
    A.toast(v ? (lang() === "en" ? "Alerts on: checked about every 15 min" : "Notifikasi aktif: dicek kira-kira tiap 15 menit") : (lang() === "en" ? "Alerts off" : "Notifikasi dimatikan")); shell(); paint(); };
  A.onSeg.rseg = v => { R.seg = v; LS.set("rseg", v); paint(); };

  function pulse(l) {
    const hot = l.filter(p => p.kind === "panas").length, risky = l.filter(p => p.kind === "waspada").length;
    const vol = l.reduce((a, p) => a + p.vol.h1, 0), bw = l.length ? l.reduce((a, p) => a + p.buyW, 0) / l.length : .5;
    const mood = bw >= .55 ? [t("mB"), "up"] : bw <= .45 ? [t("mS"), "dn"] : [t("mN"), ""];
    return `<div class="rp-h"><div><small class="mut">${t("pulse")}</small><b class="${mood[1]}">${mood[0]}</b></div><span class="mut" style="font-size:11px">${R.t ? t("upd", ageL(R.t)) : ""}</span></div>
      <div class="grid3 num"><div class="kv"><small>${t("v1")}</small><b>${bigL(vol)}</b></div><div class="kv"><small>${t("hot")}</small><b class="up">${hot}</b></div><div class="kv"><small>${t("risky")}</small><b class="dn">${risky}</b></div></div>
      <div class="rbar"><i style="width:${Math.round(bw * 100)}%"></i></div><small class="mut">${t("bar", Math.round(bw * 100), l.length)}</small>
      <button class="btn ghost press" style="width:100%;margin-top:10px" data-act="rShare">${I("ext")} ${A.lang === "en" ? "Share radar" : "Bagikan radar"}</button>`;
  }
  A.acts.rShare = () => {
    const l = R.list, en = A.lang === "en", top = l.slice().sort((a, b) => b.mom - a.mom).slice(0, 5);
    A.shareRadarCard({ top: top.map(p => ({ sym: p.sym, mom: p.mom, ch: p.ch && isFinite(p.ch.h1) ? p.ch.h1 : null, why: (p.why || []).slice(0, 2).map(w => t(w[0], w[1])).join(" · ") })),
      buy: l.length ? l.reduce((a, p) => a + p.buyW, 0) / l.length : .5, vol: bigL(l.reduce((a, p) => a + p.vol.h1, 0)),
      hot: l.filter(p => p.kind === "panas").length, risky: l.filter(p => p.kind === "waspada").length,
      text: en ? "Top Solana meme momentum right now · Pulsar" : "Momentum meme Solana teratas saat ini · Pulsar" });
  };
  function row(p) {
    const tags = (p.kind === "waspada" ? p.warn : p.why).slice(0, 3).map(w => `<span class="tag ${p.kind === "waspada" ? "hot" : "new"}">${E(t(w[0], w[1]))}</span>`).join("");
    const col = p.kind === "waspada" ? "var(--dn,#ff6b8b)" : p.kind === "panas" ? "var(--up,#46f0a8)" : "#9aa6d8";
    return `<div class="row press" data-tok="${E(p.addr)}" data-pool="${E(p.pool)}">${A.av(p)}
      <div class="nm"><b>${E(p.sym || "?")}</b><small>${E(p.name || "")} · ${p.created ? ageL(p.created) : ""}</small>
        <div class="rtags">${p.rwa ? `<span class="tag rwa">${lang() === "en" ? "Tokenized asset" : "Aset tokenisasi"}</span>` : ""}${p.twins ? `<span class="tag hot">${lang() === "en" ? p.twins + " look-alike token" + (p.twins > 1 ? "s" : "") : p.twins + " token kembar (waspada tiruan)"}</span>` : ""}${tags || `<span class="dim" style="font-size:11px">${t("none")}</span>`}</div></div>
      <button class="rstar press ${watchL().some(x => x.a === p.addr) ? "on" : ""}" data-act="rStar" data-a="${E(p.addr)}" aria-label="star">${watchL().some(x => x.a === p.addr) ? "★" : "☆"}</button>
      <div class="pr"><div class="ring" style="--v:${p.mom};--c:${col}"><span class="num">${p.mom}</span></div>${p.dMom ? `<small class="dm ${p.dMom > 0 ? "up" : "dn"}">${p.dMom > 0 ? "▲" : "▼"}${Math.abs(p.dMom)}</small>` : ""}<small class="${cls(p.ch.h1)}">${pct(p.ch.h1)} ${t("h1")}</small></div></div>`;
  }
  function paint() {
    let l = R.list.slice();
    if (R.seg === "panas") l = l.filter(p => p.kind === "panas");
    else if (R.seg === "meme") l = l.filter(p => !p.rwa);
    else if (R.seg === "rwa") l = l.filter(p => p.rwa);
    else if (R.seg === "baru") l = l.filter(p => p.created && Date.now() - p.created < 24 * 3600e3);
    else if (R.seg === "waspada") l = l.filter(p => p.kind === "waspada");
    else if (R.seg === "star") { const w = watchL().map(x => x.a); l = l.filter(p => w.includes(p.addr)); }
    l.sort((a, b) => R.seg === "waspada" ? b.risk - a.risk : (b.mom - b.risk * .4) - (a.mom - a.risk * .4));
    // token kembar (nama & simbol sama, alamat beda) = pola tiruan; tampilkan satu, beri tanda jumlah kembarannya
    const seen = {}; l = l.filter(p => { const k = ((p.sym || "") + "|" + (p.name || "")).toLowerCase(); if (seen[k]) { seen[k].twins = (seen[k].twins || 0) + 1; return false; } p.twins = 0; seen[k] = p; return true; });
    $("#rPulse").innerHTML = pulse(R.list);
    A.morph($("#rList"), l.length ? l.slice(0, 40).map(row).join("") : `<div class="empty">${R.seg === "star" ? t("starEmpty") : t("empty")}</div>`);
  }
  R.show = first => { if (!el.firstChild) shell(); if (first || Date.now() - R.t > 60e3) load(); else { paint(); trackCard(); } };
  setInterval(() => { if (A.tab === "radar" && !document.hidden) load(); }, 60e3);
  A.radarScore = score; A.radarParse = parse;
})();
