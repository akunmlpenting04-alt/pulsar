/* Pulsar Risk Engine — satu sumber kebenaran untuk Cek Token dan Guardian.
   Prinsip: data yang TIDAK diketahui ditampilkan sebagai "Tidak diketahui", tidak pernah dianggap aman.
   Sumber: (1) akun mint on-chain Solana (otoritas, Token-2022 extensions) — wajib,
           (2) akun token terbesar on-chain (konsentrasi), (3) likuiditas pasar (CoinGecko onchain / DEX),
           (4) RugCheck (LP terkunci, insider, riwayat pembuat) — pelengkap, boleh gagal. */
(function () {
  "use strict";
  const A = window.APP, { rpc, J, LS } = A;
  const TK22 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
  // bobot skor (poin risiko). Skor = jumlah poin, dibatasi 0–100. Makin tinggi = makin berisiko.
  const W = { freeze: 30, mint: 20, permDelegate: 35, frozenDefault: 25, nonTransfer: 20, hook: 15, fee: 15, closeAuth: 5, top10hi: 15, top10mid: 8, single: 10, liqVeryLow: 15, liqLow: 7, lpUnlocked: 10, insiders: 10, rugFlags: 15 };
  A.RISK_W = W;
  // Stablecoin dari penerbit teregulasi: otoritas freeze/mint/delegate memang dipegang penerbit (kepatuhan hukum).
  // Tetap ditampilkan sebagai risiko sentralisasi (kuning), tapi tidak dihitung sebagai tanda scam.
  const ISSUER = { EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: "Circle (USDC)", Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: "Tether (USDT)", "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo": "PayPal / Paxos (PYUSD)" };
  const lvl = (score, coverage, rugged) => rugged ? "crit" : coverage < 0.5 ? "unk" : score >= 70 ? "crit" : score >= 41 ? "high" : score >= 16 ? "mid" : "low";
  A.riskLabel = (l, en) => ({ low: en ? "Low" : "Rendah", mid: en ? "Medium" : "Sedang", high: en ? "High" : "Tinggi", crit: en ? "Critical" : "Kritis", unk: en ? "Unknown" : "Tidak diketahui" })[l] || l;
  A.riskColor = l => ({ low: "#14f195", mid: "#ffb547", high: "#ff8a4c", crit: "#ff5c7a", unk: "#8a8aa0" })[l];

  const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
  async function chain(mint) {
    const r = await rpc("getAccountInfo", [mint, { encoding: "jsonParsed" }]);
    const v = r && r.value; if (!v || !v.data || !v.data.parsed || v.data.parsed.type !== "mint") return null;
    const i = v.data.parsed.info;
    return { program: v.owner, t22: v.owner === TK22, mintAuth: i.mintAuthority, freezeAuth: i.freezeAuthority, supply: +i.supply / Math.pow(10, i.decimals), decimals: i.decimals, ext: (i.extensions || []).map(e => ({ n: e.extension, s: e.state || {} })) };
  }
  async function holders(mint, supply) {
    if (!supply) return null;
    const r = await rpc("getTokenLargestAccounts", [mint]);
    const l = (r && r.value) || []; if (!l.length) return null;
    const pct = l.map(x => (+x.uiAmount || 0) / supply * 100);
    return { top1: pct[0] || 0, top10: pct.slice(0, 10).reduce((s, x) => s + x, 0), n: l.length };
  }
  async function rug(mint) {
    const r = await J(`https://api.rugcheck.xyz/v1/tokens/${mint}/report`);
    if (!r || r.error) return null;
    const mk = r.markets || [], locked = mk.map(m => m.lp && m.lp.lpLockedPct).filter(x => typeof x === "number");
    return { score: r.score_normalised, rugged: !!r.rugged, risks: r.risks || [], insiders: r.graphInsidersDetected || 0, lpLocked: locked.length ? locked.reduce((s, x) => s + x, 0) / locked.length : null,
      holders: r.totalHolders || null, creator: r.creator || null, sym: r.tokenMeta && r.tokenMeta.symbol, name: r.tokenMeta && r.tokenMeta.name, img: r.fileMeta && r.fileMeta.image };
  }
  const settle = p => p.then(v => ({ ok: true, v }), e => ({ ok: false, e: String(e && e.message || e) }));

  /* hasil: { mint, score, level, coverage, findings[], sources{}, at } — finding.state: ok | mid | bad | crit | unk */
  A.tokenRisk = async (mint, market) => {
    const en = A.lang === "en", F = [], add = (id, state, pts, title, sub) => F.push({ id, state, pts: state === "unk" ? 0 : pts, title, sub });
    const [c0, r0] = await Promise.all([settle(within(chain(mint), 9000)), settle(within(rug(mint), 7000))]);
    const c = c0.ok ? c0.v : null, rg = r0.ok ? r0.v : null;
    let h = null; if (c) { const h0 = await settle(within(holders(mint, c.supply), 7000)); h = h0.ok ? h0.v : null; }
    let mk = market; if (!mk) { try { const m = await within(A.dexTokens([mint]), 7000); mk = m[mint] || null; } catch (e) {} }
    let known = 0, total = 0; const k = st => { total++; if (st !== "unk") known++; return st; };

    if (!c) { add("mint", k("unk"), 0, en ? "Mint authority: unknown" : "Otoritas mint: tidak diketahui", en ? "Could not read the mint account on-chain." : "Akun mint tidak bisa dibaca dari jaringan."); add("freeze", k("unk"), 0, en ? "Freeze authority: unknown" : "Otoritas freeze: tidak diketahui", ""); }
    else {
      add("freeze", k(c.freezeAuth ? "crit" : "ok"), c.freezeAuth ? W.freeze : 0, c.freezeAuth ? (en ? "Freeze authority is ACTIVE" : "Otoritas freeze AKTIF") : (en ? "Freeze authority revoked" : "Otoritas freeze sudah dicabut"),
        c.freezeAuth ? (en ? "The creator can freeze your tokens so you cannot sell." : "Pembuat bisa membekukan tokenmu sehingga tidak bisa dijual.") : (en ? "Verified on-chain." : "Terverifikasi langsung di jaringan."));
      add("mint", k(c.mintAuth ? "bad" : "ok"), c.mintAuth ? W.mint : 0, c.mintAuth ? (en ? "Mint authority is ACTIVE" : "Otoritas mint AKTIF") : (en ? "Mint authority revoked" : "Otoritas mint sudah dicabut"),
        c.mintAuth ? (en ? "New tokens can be printed at any time." : "Token baru bisa dicetak kapan saja.") : (en ? "Verified on-chain." : "Terverifikasi langsung di jaringan."));
      if (c.t22) {
        const ex = n => c.ext.find(e => e.n === n);
        const pd = ex("permanentDelegate"), hook = ex("transferHook"), fee = ex("transferFeeConfig"), das = ex("defaultAccountState"), nt = ex("nonTransferable"), mca = ex("mintCloseAuthority");
        if (pd && pd.s.delegate) add("t22pd", k("crit"), W.permDelegate, en ? "Permanent delegate (Token-2022)" : "Permanent delegate (Token-2022)", en ? "One address can move or burn tokens from ANY wallet." : "Satu alamat bisa memindahkan/membakar token dari dompet SIAPA PUN.");
        if (das && das.s.accountState === "frozen") add("t22das", k("crit"), W.frozenDefault, en ? "New accounts start frozen" : "Akun baru otomatis dibekukan", en ? "Holders need permission to transfer." : "Pemegang butuh izin untuk memindahkan token.");
        if (nt) add("t22nt", k("bad"), W.nonTransfer, en ? "Non-transferable token" : "Token tidak bisa dipindahkan", en ? "You cannot sell or send it." : "Tidak bisa dijual atau dikirim.");
        if (hook && hook.s.programId) add("t22hook", k("bad"), W.hook, en ? "Transfer hook program" : "Ada program transfer hook", en ? "Every transfer runs custom code that can block it." : "Setiap transfer menjalankan kode khusus yang bisa memblokirnya.");
        if (fee) { const bp = Math.max(+(fee.s.newerTransferFee || {}).transferFeeBasisPoints || 0, +(fee.s.olderTransferFee || {}).transferFeeBasisPoints || 0);
          add("t22fee", k(bp > 100 ? "bad" : bp > 0 ? "mid" : "ok"), bp > 100 ? W.fee : bp > 0 ? 5 : 0, (en ? "Transfer fee " : "Biaya transfer ") + (bp / 100).toFixed(2) + "%", bp > 0 ? (en ? "Charged on every transfer." : "Dipotong setiap transfer.") : (en ? "Fee is zero but the authority can raise it." : "Biaya 0% tapi bisa dinaikkan pemilik otoritas.")); }
        if (mca && mca.s.closeAuthority) add("t22close", k("mid"), W.closeAuth, en ? "Mint close authority set" : "Mint bisa ditutup", "");
        if (!pd && !das && !nt && !hook && !fee) add("t22", k("ok"), 0, en ? "Token-2022, no risky extensions" : "Token-2022 tanpa ekstensi berisiko", c.ext.map(e => e.n).join(", "));
      }
    }
    const iss = ISSUER[mint];
    if (iss) {
      F.forEach(f => { if ((f.id === "freeze" || f.id === "mint" || f.id === "t22pd") && f.pts) { f.state = "mid"; f.pts = 0; f.sub = (en ? "Held by the regulated issuer " : "Dipegang penerbit teregulasi ") + iss + (en ? ". Centralisation risk, not a scam signal." : ". Risiko sentralisasi, bukan tanda scam."); } });
      F.unshift({ id: "issuer", state: "mid", pts: 0, title: en ? "Centralised stablecoin" : "Stablecoin terpusat", sub: (en ? "Issuer: " : "Penerbit: ") + iss + (en ? ". The issuer can freeze or mint by law." : ". Penerbit bisa membekukan/mencetak sesuai aturan hukum.") });
    }
    if (h) {
      const st = h.top10 >= 50 ? "bad" : h.top10 >= 30 ? "mid" : "ok";
      add("top10", k(st), st === "bad" ? W.top10hi : st === "mid" ? W.top10mid : 0, (en ? "Top 10 accounts hold " : "10 akun terbesar memegang ") + h.top10.toFixed(1) + "%", en ? "Largest token accounts on-chain; may include pool/exchange vaults." : "Akun token terbesar di jaringan; bisa termasuk brankas pool/bursa.");
      if (h.top1 >= 20) add("top1", k("bad"), W.single, (en ? "One account holds " : "Satu akun memegang ") + h.top1.toFixed(1) + "%", en ? "A single seller could crash the price (unless it is a pool vault)." : "Satu penjual bisa menjatuhkan harga (kecuali itu brankas pool).");
    } else add("top10", k("unk"), 0, en ? "Holder concentration: unknown" : "Konsentrasi holder: tidak diketahui", en ? "Not shown as 0% — data is missing." : "Tidak ditampilkan 0% — datanya tidak tersedia.");
    const liq = mk ? (mk.liqAll != null ? mk.liqAll : mk.liq != null ? mk.liq : null) : null; // total semua pool
    if (liq == null) add("liq", k("unk"), 0, en ? "Liquidity: unknown" : "Likuiditas: tidak diketahui", "");
    else add("liq", k(liq < 5000 ? "bad" : liq < 20000 ? "mid" : "ok"), liq < 5000 ? W.liqVeryLow : liq < 20000 ? W.liqLow : 0, (en ? "Liquidity " : "Likuiditas ") + A.big(liq), liq < 5000 ? (en ? "Very thin: price moves wildly." : "Sangat tipis: harga mudah bergerak liar.") : liq < 20000 ? (en ? "Thin." : "Tipis.") : (en ? "Enough to enter and exit." : "Cukup untuk masuk-keluar."));
    if (rg) {
      const liqAll = liq, deep = (liq != null && liq >= 1e6) || (mk && mk.mcap >= 1e8 && liq >= 1e5); // token mapan dengan likuiditas dalam di banyak pool
      if (rg.lpLocked != null && deep && rg.lpLocked < 40) add("lp", "mid", 0, (en ? "LP locked " : "LP terkunci ") + Math.round(rg.lpLocked) + "%", (liq >= 1e6 ? (en ? "Deep liquidity (" + A.big(liq) + ")" : "Likuiditas dalam (" + A.big(liq) + ")") : (en ? "Large established token (market cap " + A.big(mk.mcap) + ")" : "Token besar yang mapan (market cap " + A.big(mk.mcap) + ")")) + (en ? "; LP locks matter mostly for new tokens." : "; kunci LP terutama penting untuk token baru."));
      else if (rg.lpLocked != null) add("lp", k(rg.lpLocked >= 80 ? "ok" : rg.lpLocked >= 40 ? "mid" : "bad"), rg.lpLocked < 40 ? W.lpUnlocked : 0, (en ? "LP locked " : "LP terkunci ") + Math.round(rg.lpLocked) + "%", rg.lpLocked < 40 ? (en ? "Liquidity can be pulled." : "Likuiditas bisa ditarik.") : "");
      else add("lp", k("unk"), 0, en ? "LP lock: unknown" : "LP terkunci: tidak diketahui", "");
      if (rg.insiders && deep) add("ins", "mid", 0, en ? rg.insiders + " linked wallets" : rg.insiders + " dompet saling terkait", en ? "Common for large established tokens (exchanges, market makers). Not counted." : "Wajar untuk token besar yang mapan (bursa, market maker). Tidak dihitung.");
      else add("ins", k(rg.insiders ? "bad" : "ok"), rg.insiders ? W.insiders : 0, rg.insiders ? (en ? rg.insiders + " insider wallets detected" : rg.insiders + " dompet insider terdeteksi") : (en ? "No insider network found" : "Tidak ada jaringan insider"), "");
      const danger = rg.risks.filter(x => x.level === "danger");
      if (danger.length) add("flags", k("bad"), Math.min(W.rugFlags, danger.length * 5), (en ? "Danger flags: " : "Tanda bahaya: ") + danger.length, danger.map(x => A.riskName ? A.riskName(x.name) : x.name).slice(0, 3).join(" · "));
      if (rg.rugged) add("rug", k("crit"), 100, en ? "Marked as RUGGED" : "Tercatat sudah RUG PULL", "");
    } else { add("lp", k("unk"), 0, en ? "LP lock & insiders: unknown" : "LP terkunci & insider: tidak diketahui", en ? "RugCheck did not answer." : "RugCheck tidak merespons."); }

    if (iss) F.forEach(f => { if ((f.id === "top10" || f.id === "top1" || f.id === "t22close") && f.pts) { f.state = "mid"; f.pts = 0; f.sub = en ? "Normal for an issuer-backed stablecoin: large balances sit with the issuer, exchanges and pools." : "Wajar untuk stablecoin penerbit: saldo besar ada di penerbit, bursa, dan pool."; } });
    const score = Math.min(100, F.reduce((s, f) => s + f.pts, 0)), coverage = total ? known / total : 0;
    const res = { mint, score, coverage, level: lvl(score, coverage, rg && rg.rugged), findings: F, at: Date.now(),
      sym: (mk && mk.sym) || (rg && rg.sym) || null, name: (mk && mk.name) || (rg && rg.name) || null, img: (mk && mk.img) || (rg && rg.img) || null, price: mk && mk.price, liq,
      sources: { chain: !!c, holders: !!h, market: liq != null, rugcheck: !!rg }, t22: c && c.t22, holders: rg && rg.holders, issuer: iss || null };
    return res;
  };
  // penjelasan metodologi (ditampilkan di UI, bukan disembunyikan)
  A.riskMethod = en => en
    ? `Score = sum of risk points, 0–100 (higher = riskier). Freeze authority +${W.freeze}, mint authority +${W.mint}, Token-2022 permanent delegate +${W.permDelegate}, frozen-by-default +${W.frozenDefault}, non-transferable +${W.nonTransfer}, transfer hook +${W.hook}, transfer fee >1% +${W.fee}, top-10 accounts ≥50% +${W.top10hi} (≥30% +${W.top10mid}), one account ≥20% +${W.single}, liquidity <$5k +${W.liqVeryLow} (<$20k +${W.liqLow}), LP locked <40% +${W.lpUnlocked}, insiders +${W.insiders} (both 0 points when liquidity ≥ $1M), RugCheck danger flags up to +${W.rugFlags}. Levels: 0–15 Low, 16–40 Medium, 41–69 High, 70+ Critical. If fewer than half of the checks have data the level is Unknown. For regulated stablecoins (USDC, USDT, PYUSD) issuer authorities are shown as centralisation risk with 0 points. Missing data adds no points and is never shown as safe.`
    : `Skor = jumlah poin risiko, 0–100 (makin tinggi makin berisiko). Otoritas freeze +${W.freeze}, otoritas mint +${W.mint}, Token-2022 permanent delegate +${W.permDelegate}, beku otomatis +${W.frozenDefault}, tidak bisa dipindah +${W.nonTransfer}, transfer hook +${W.hook}, biaya transfer >1% +${W.fee}, 10 akun teratas ≥50% +${W.top10hi} (≥30% +${W.top10mid}), satu akun ≥20% +${W.single}, likuiditas <$5rb +${W.liqVeryLow} (<$20rb +${W.liqLow}), LP terkunci <40% +${W.lpUnlocked}, insider +${W.insiders} (keduanya 0 poin bila likuiditas ≥ $1 jt), tanda bahaya RugCheck maks +${W.rugFlags}. Level: 0–15 Rendah, 16–40 Sedang, 41–69 Tinggi, 70+ Kritis. Kalau kurang dari separuh pemeriksaan punya data, levelnya Tidak diketahui. Untuk stablecoin teregulasi (USDC, USDT, PYUSD) otoritas penerbit ditampilkan sebagai risiko sentralisasi dengan 0 poin. Data yang hilang tidak menambah poin dan tidak pernah disebut aman.`;
})();
