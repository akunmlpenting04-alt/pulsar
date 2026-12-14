/* Fundamental Solana: kesehatan jaringan (node publik), ekonomi DeFi (DefiLlama), dengan penjelasan tiap angka. */
(function () {
  "use strict";
  const A = window.APP, { $, $$, E, J, rpc, cached, big, pct, cls, fmt } = A;
  const F = A.mods.fund = {};
  const el = $("#p-fund");
  const X = {
    tps: "Jumlah transaksi pengguna per detik (rata-rata 10 menit terakhir). Makin tinggi = jaringan makin ramai dipakai.",
    epoch: "Solana dibagi per epoch (±2–3 hari). Di akhir epoch hadiah staking dibagikan.",
    val: "Validator adalah komputer yang menjalankan jaringan. Yang 'tertinggal' sedang tidak ikut memproses blok.",
    stake: "SOL yang dikunci untuk mengamankan jaringan. Persentase tinggi = banyak pemilik memilih menahan SOL.",
    nak: "Koefisien Nakamoto: jumlah validator terkecil yang bersama-sama menguasai 1/3 stake. Makin besar makin terdesentralisasi.",
    infl: "Laju pencetakan SOL baru per tahun untuk hadiah staking. Turun 15% tiap tahun sampai 1,5%.",
    apy: "Perkiraan kasar imbal hasil staking = inflasi ÷ porsi SOL yang di-stake (belum termasuk komisi validator & MEV).",
    sup: "SOL beredar = yang bisa diperdagangkan. Sisanya masih terkunci/milik yayasan.",
    tvl: "Total Value Locked: nilai aset yang disimpan di aplikasi DeFi Solana (DEX, pinjam-meminjam, staking cair).",
    dex: "Nilai jual-beli token di bursa terdesentralisasi di Solana.",
    fees: "Total biaya yang dibayar pengguna aplikasi di Solana. Menunjukkan seberapa nyata jaringan dipakai dan menghasilkan uang.",
    txc: "Jumlah semua transaksi yang pernah diproses Solana sejak jaringan berjalan (angka yang juga ditampilkan di solana.com).",
    stab: "Jumlah stablecoin (USDC, USDT, dll) di Solana — tanda modal yang siap berputar di ekosistem."
  };
  const ft = (k, label, val, sub, c) => `<div class="ft press" data-act="fx" data-k="${k}"><span>${label} <i class="info">i</i></span><b class="num">${val}${sub ? `<small class="${c || "mut"}">${sub}</small>` : ""}</b></div><div class="expl" data-x="${k}">${X[k] || ""}</div>`;
  A.acts.fx = b => { const x = $(`.expl[data-x="${b.dataset.k}"]`, el); if (x) x.classList.toggle("on"); };

  function shell() {
    el.innerHTML = `<button class="chip press" data-tab="home" style="margin-bottom:10px">← ${A.lang === "en" ? "Home" : "Beranda"}</button><div class="g card rise"><b style="font-size:16px">Fundamental Solana</b><p class="mut" style="font-size:12.5px;margin-top:4px">Ketuk angka mana pun untuk penjelasannya.</p></div>
      <div class="sec"><b>Jaringan</b><small id="fNetAt"></small></div><div class="g soft rise" id="fNet">${sk(6)}</div>
      <div class="sec"><b>Ekonomi & DeFi</b></div><div class="g soft rise" id="fEco">${sk(5)}</div>
      <div class="sec"><b>DEX terbesar (24 jam)</b></div><div class="g soft rise" id="fDex">${sk(4)}</div>
      <div class="sec"><b>Aplikasi dengan fee terbesar (24 jam)</b></div><div class="g soft rise" id="fFee">${sk(4)}</div>`;
  }
  const sk = n => Array(n).fill('<div class="ft"><div class="sk" style="height:12px;width:40%"></div><div class="sk" style="height:14px;width:22%"></div></div>').join("");

  async function net() {
    const pick = r => r.status === "fulfilled" ? r.value : null;
    const rs = await Promise.allSettled([rpc("getRecentPerformanceSamples", [10]), rpc("getEpochInfo"), rpc("getSupply", [{ excludeNonCirculatingAccountsList: true }]),
      rpc("getInflationRate"), rpc("getTransactionCount"), cached("vote", 600e3, () => A.J("rpc:", { body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getVoteAccounts", params: [] }), filter: "vote" }))]);
    const [perf, ep, sup, infl, txc, vote] = rs.map(pick), err = rs.find(r => r.status === "rejected");
    if (!perf && !ep && !sup && !infl && !vote) { $("#fNet").innerHTML = `<div class="empty">Node Solana belum bisa dijangkau${err ? " (" + E(err.reason && err.reason.message) + ")" : ""}.<br><button class="btn ghost press" style="margin-top:10px" data-act="fRe">Coba lagi</button></div>`; return; }
    const na = `<b class="num dim">–</b>`; let h = "";
    if (perf && perf.length) { const tps = perf.reduce((a, x) => a + x.numTransactions / x.samplePeriodSecs, 0) / perf.length, peak = Math.max(...perf.map(x => x.numTransactions / x.samplePeriodSecs)); h += ft("tps", "TPS (transaksi/detik)", fmt(tps, 0), "puncak " + fmt(peak, 0)); }
    if (ep) { const p = ep.slotIndex / ep.slotsInEpoch * 100, left = (ep.slotsInEpoch - ep.slotIndex) * .4;
      h += `<div class="ft press" data-act="fx" data-k="epoch"><span>Epoch #${ep.epoch} <i class="info">i</i></span><b class="num">${fmt(p, 1)}%<small class="mut">sisa ±${Math.floor(left / 3600)} j ${Math.round(left % 3600 / 60)} m</small></b></div><div style="padding:0 14px 10px"><div class="prog"><i style="width:${p}%"></i></div></div><div class="expl" data-x="epoch">${X.epoch}</div>`;
      $("#fNetAt").textContent = "blok " + fmt(ep.blockHeight, 0); }
    const tot = sup ? sup.value.total / 1e9 : 0, circ = sup ? sup.value.circulating / 1e9 : 0;
    if (vote) { h += ft("val", "Validator aktif", fmt(vote.active, 0), vote.delinquent + " tertinggal", vote.delinquent > vote.active * .1 ? "dn" : "mut");
      h += ft("stake", "SOL di-stake", fmt(vote.stake / 1e6, 1) + " jt SOL", tot ? fmt(vote.stake / tot * 100, 1) + "% dari total suplai" : "");
      h += ft("nak", "Koefisien Nakamoto", vote.nakamoto, "validator untuk 1/3 stake"); }
    if (infl) { h += ft("infl", "Inflasi per tahun", fmt(infl.total * 100, 2) + "%", "epoch " + infl.epoch);
      if (vote && tot) h += ft("apy", "Perkiraan imbal staking", "±" + fmt(infl.total / (vote.stake / tot) * 100, 1) + "%", "per tahun, sebelum komisi"); }
    if (txc) h += ft("txc", "Total transaksi sepanjang masa", fmt(txc / 1e9, 1) + " miliar", "sejak Solana berjalan");
    if (sup) h += ft("sup", "SOL beredar", fmt(circ / 1e6, 1) + " jt", "dari " + fmt(tot / 1e6, 1) + " jt total");
    if (err) h += `<div class="ft"><span class="dim">Sebagian data node belum termuat</span><button class="chip press" data-act="fRe">Muat ulang</button></div>`;
    A.morph($("#fNet"), h);
  }
  A.acts.fRe = () => { $("#fNet").innerHTML = sk(6); net(); };
  async function eco() {
    const rs = await Promise.allSettled([cached("tvl", 3600e3, () => J("https://api.llama.fi/v2/historicalChainTvl/Solana", { filter: "tvl" })),
      cached("dexs", 1800e3, () => J("https://api.llama.fi/overview/dexs/solana?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true", { filter: "llama" })),
      cached("fees", 1800e3, () => J("https://api.llama.fi/overview/fees/solana?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true", { filter: "llama" })),
      cached("stab", 3600e3, () => J("https://stablecoins.llama.fi/stablecoinchains", { filter: "stable" }))]);
    const [tvl, dx, fe, st] = rs.map(r => r.status === "fulfilled" ? r.value : null);
    let h = "";
    if (tvl && tvl.length) { const n = tvl[tvl.length - 1][1], ago = k => tvl[Math.max(0, tvl.length - 1 - k)][1], c7 = (n / ago(7) - 1) * 100, c30 = (n / ago(30) - 1) * 100;
      h += `<div class="ft press" data-act="fx" data-k="tvl"><span>TVL DeFi <i class="info">i</i></span><b class="num">${big(n)}<small class="${cls(c7)}">${pct(c7)} 7h · ${pct(c30)} 30h</small></b></div><div class="expl" data-x="tvl">${X.tvl}</div><div style="padding:0 14px 8px">${A.spark(tvl.map(x => x[1]))}</div>`; }
    if (dx) h += ft("dex", "Volume DEX 24 jam", big(dx.total24h), pct(dx.change_1d) + " vs kemarin", cls(dx.change_1d)) + ft("dex", "Volume DEX 30 hari", big(dx.total30d), "7 hari " + big(dx.total7d));
    if (fe) h += ft("fees", "Fee pengguna 24 jam", big(fe.total24h), pct(fe.change_1d) + " vs kemarin", cls(fe.change_1d)) + ft("fees", "Fee 30 hari", big(fe.total30d), "1 bulan " + pct(fe.change_1m), cls(fe.change_1m));
    if (st && st.usd) h += ft("stab", "Stablecoin di Solana", big(st.usd), "");
    A.morph($("#fEco"), h || `<div class="empty">Data belum bisa dimuat.</div>`);
    const list = (l, k) => l.map((p, i) => `<div class="ft"><span><b style="color:#fff;font-size:13px;width:18px;display:inline-block">${i + 1}</b>${E(p.n)}${k ? ` <small class="dim">${E(p.c || "")}</small>` : ""}</span><b class="num">${big(p.v)}<small class="${cls(p.ch)}">${pct(p.ch)}</small></b></div>`).join("");
    A.morph($("#fDex"), dx && dx.top ? list(dx.top) : `<div class="empty">–</div>`); A.morph($("#fFee"), fe && fe.top ? list(fe.top, true) : `<div class="empty">–</div>`);
  }
  F.show = () => { if (!F.built) { F.built = true; shell(); } net(); eco(); clearInterval(F.iv); F.iv = setInterval(() => { if (A.tab === "fund" && document.visibilityState === "visible") net(); }, 60000); };
})();
