/* Dompet: isi dompet (SOL + token beserta nilainya) dan aktivitas terbaru. Notifikasi beli/jual menyusul di v0.2. */
(function () {
  "use strict";
  const A = window.APP, { $, E, LS, rpc, big, price, age, short, isAddr, I, cls, pct } = A;
  const W = A.mods.wallet = { list: LS.get("wallets", []), cur: LS.get("wcur", null) };
  const el = $("#p-wallet");
  const PROGS = ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"];

  W.mode = "sol";
  function shell() {
    el.innerHTML = `<div id="wSol">${A.phCard ? A.phCard() : ""}<div class="g card rise"><b style="font-size:16px">${A.lang === "en" ? "Watch a wallet" : "Pantau dompet"}</b><div style="height:10px"></div>
        <div class="srch g soft" style="margin:0"><input id="wQ" placeholder="Alamat dompet atau nama .sol" autocomplete="off" spellcheck="false"><button class="ib press" data-act="wPaste" aria-label="Tempel">${I("paste")}</button></div>
        <div style="display:flex;gap:8px;margin-top:10px"><input id="wN" class="srch g soft" style="flex:1;min-width:0;margin:0;padding:12px 14px" placeholder="Nama (opsional)"><button class="btn press" style="flex:0 0 auto" data-act="wAdd">${I("plus")} Simpan</button></div>
        <div class="tryl"><small class="mut">${A.lang === "en" ? "Try:" : "Coba:"}</small><button class="chip press" data-act="wTry" data-a="toly.sol">toly.sol</button></div></div>
      <div class="chips" id="wTabs" style="margin-top:4px"></div>
      <div id="wRes"></div>
</div>`;
    A.segFix(el);
    $("#wQ").addEventListener("keydown", e => { if (e.key === "Enter") A.acts.wAdd(); }); tabs();
  }
  function tabs() { const b = $("#wTabs"); if (b) b.innerHTML = W.list.map(w => `<button class="chip press ${W.cur === w.a ? "on" : ""}" data-act="wPick" data-a="${E(w.a)}">${E(w.n || short(w.a))}</button>`).join(""); }
  A.acts.wPaste = () => { const t = A.B && A.B.paste ? A.B.paste() : ""; if (t) $("#wQ").value = A.addrFrom(t) || t; else A.toast("Papan klip kosong"); };
  // terima alamat biasa ATAU nama .sol (Solana Name Service, dihitung on-chain)
  A.acts.wAdd = async () => {
    const raw = ($("#wQ").value || "").trim(); let a = A.addrFrom(raw), n = ($("#wN").value || "").trim().slice(0, 24);
    if (!isAddr(a) && /^[a-z0-9_\-]{1,40}(\.sol)?$/i.test(raw) && window.SNS) {
      const name = raw.toLowerCase().replace(/\.sol$/, "");
      try { const k = await SNS.domainKey(name), r = await rpc("getAccountInfo", [k, { encoding: "base64" }]);
        if (r && r.value) { const d = Uint8Array.from(atob(r.value.data[0]), c => c.charCodeAt(0)); a = SNS.b58e(d.subarray(32, 64)); if (!n) n = name + ".sol"; }
      } catch (e) {}
      if (!isAddr(a)) { A.toast(A.lang === "en" ? name + ".sol not found" : name + ".sol tidak ditemukan"); return; }
    }
    if (!isAddr(a)) { A.toast("Alamat dompet tidak valid"); return; }
    W.list = [{ a, n }].concat(W.list.filter(w => w.a !== a)).slice(0, 20); LS.set("wallets", W.list); $("#wQ").value = ""; $("#wN").value = ""; pick(a); };
  A.acts.wTry = b => { $("#wQ").value = b.dataset.a; A.acts.wAdd(); };
  A.acts.wPick = b => pick(b.dataset.a);
  A.acts.wDel = b => { W.list = W.list.filter(w => w.a !== b.dataset.a); LS.set("wallets", W.list); const ww = LS.get("wwatch", []).filter(x => x.a !== b.dataset.a); LS.set("wwatch", ww); if (A.B) A.B.setStr("walletWatch", JSON.stringify(ww)); W.cur = W.list[0] ? W.list[0].a : null; LS.set("wcur", W.cur); tabs(); W.cur ? load(W.cur) : ($("#wRes").innerHTML = ""); };
  function pick(a) { W.cur = a; LS.set("wcur", a); tabs(); load(a); }

  async function load(a, quiet) {
    const box = $("#wRes"); if (!quiet) box.innerHTML = `<div class="g soft card" style="margin-top:8px">${Array(4).fill('<div class="sk" style="height:18px;margin:10px 0"></div>').join("")}</div>`;
    try {
      const [bal, acc1, acc2, sig] = await Promise.all([rpc("getBalance", [a]), rpc("getTokenAccountsByOwner", [a, { programId: PROGS[0] }, { encoding: "jsonParsed" }]).catch(() => new Promise(r => setTimeout(r, 2500)).then(() => rpc("getTokenAccountsByOwner", [a, { programId: PROGS[0] }, { encoding: "jsonParsed" }]))).catch(() => ({ value: [], fail: 1 })),
        rpc("getTokenAccountsByOwner", [a, { programId: PROGS[1] }, { encoding: "jsonParsed" }]).catch(() => ({ value: [] })), rpc("getSignaturesForAddress", [a, { limit: 15 }]).catch(() => [])]);
      if (W.cur !== a) return;
      W.top = sig[0] && sig[0].signature;
      const sol = (bal.value || 0) / 1e9, solPx = (A.mods.home && A.mods.home.px) || LS.get("px", 0); W.solPx = solPx;
      const allAcc = [].concat(acc1.value || [], acc2.value || []), empty = allAcc.filter(v => !(+v.account.data.parsed.info.tokenAmount.amount)).length;
      const toks = allAcc.map(v => { const i = v.account.data.parsed.info; return { mint: i.mint, amt: +i.tokenAmount.uiAmount || 0 }; }).filter(t => t.amt > 0);
      const merged = {}; toks.forEach(t => { merged[t.mint] = (merged[t.mint] || 0) + t.amt; });
      const mints = Object.keys(merged); let px = {}; const asked = new Set(mints.slice(0, 150)); try { px = await A.dexTokens([...asked]); } catch (e) {}
      const rows = mints.map(m => { const t = px[m] || { addr: m, sym: short(m), ch: {} }; return Object.assign({}, t, { amt: merged[m], val: (t.price || 0) * merged[m] }); }).sort((x, y) => y.val - x.val);
      A.cacheToks(rows.filter(r => r.price));
      const total = sol * solPx + rows.reduce((s, r) => s + (r.val || 0), 0), w = W.list.find(x => x.a === a) || {};
      const solCh = A.mods.home && A.mods.home.ch != null ? A.mods.home.ch : LS.get("solCh", null);
      // perubahan nilai 24 jam: tiap aset dihitung balik ke harga kemarin
      let prev = 0, known = 0; const add = (v, ch) => { if (!v) return; if (ch == null || !isFinite(ch)) { prev += v; return; } prev += v / (1 + ch / 100); known += v; };
      add(sol * solPx, solCh); rows.forEach(t => add(t.val, t.ch && t.ch.h24)); const d24 = total - prev, d24p = prev ? d24 / prev * 100 : 0;
      const spam = rows.filter(t => asked.has(t.addr) && (!t.price || (t.liq || 0) < 1000)), dust = rows.filter(t => t.price && t.val < 1 && (t.liq || 0) >= 1000);
      // komposisi: 5 aset terbesar + lainnya
      const parts = [{ sym: "SOL", val: sol * solPx }].concat(rows.filter(t => t.val > 0)).sort((x, y) => y.val - x.val), top = parts.slice(0, 5), rest = parts.slice(5).reduce((s, t) => s + t.val, 0);
      const COL = ["#9b87ff", "#46f0a8", "#5ab8ff", "#ffc46b", "#ff7ab8", "#6b7590"], seg = top.concat(rest > 0 ? [{ sym: A.lang === "en" ? "Others" : "Lainnya", val: rest }] : []).filter(t => t.val > 0);
      const bar = total > 0 ? `<div class="wbar">${seg.map((t, i) => `<i style="flex:${t.val};background:${COL[i]}"></i>`).join("")}</div><div class="wleg">${seg.map((t, i) => `<span><i style="background:${COL[i]}"></i>${E(t.sym)} ${A.fmt(t.val / total * 100, 1)}%</span>`).join("")}</div>` : "";
      const big1 = parts[0] && total ? parts[0].val / total * 100 : 0;
      const tips = [];
      if (big1 >= 70 && parts.length > 1) tips.push(["mid", "Terlalu numpuk di satu koin", `${E(parts[0].sym)} = ${A.fmt(big1, 0)}% dari isi dompet. Kalau koin ini turun, hampir seluruh nilai ikut turun.`]);
      if (spam.length) tips.push(["bad", spam.length + " token mencurigakan", "Tidak punya harga atau likuiditasnya di bawah $1rb. Sering berupa token kiriman iseng (airdrop scam). Jangan buka link apa pun dari token ini."]);
      if (dust.length) tips.push(["mid", dust.length + " token receh", "Nilainya di bawah $1 per token."]);
      if (empty) tips.push(["ok", empty + " akun token kosong", "Kalau ditutup lewat dompetmu, SOL sewa ±" + A.fmt(empty * 0.00203928, 4) + " SOL bisa kembali."]);
      if (sol < 0.005) tips.push(["mid", "Saldo SOL hampir habis", "Butuh sedikit SOL untuk biaya transaksi."]);
      box.innerHTML = `<div class="g card rise" style="margin-top:8px"><div style="display:flex;align-items:center;gap:10px"><div style="flex:1;min-width:0"><small class="mut">${E(w.n || "Dompet")}</small><div class="addr">${E(a)}</div></div><button class="ib press" data-copy="${E(a)}" aria-label="Salin">${I("copy")}</button><button class="ib press" data-act="wDel" data-a="${E(a)}" aria-label="Hapus">${I("trash")}</button></div>
          <div class="px num" style="font-size:32px">${big(total)}</div><div class="${A.cls(d24)}" style="font-size:13px;font-weight:600">${d24 >= 0 ? "+" : "−"}${big(Math.abs(d24))} (${A.pct(d24p)}) · 24j</div><div class="mut" style="font-size:12.5px;margin-top:2px">${A.fmt(sol, 3)} SOL (${big(sol * solPx)}) · ${acc1.fail ? "?" : rows.length} token</div>${bar}
          <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn ghost press" data-open="https://solscan.io/account/${E(a)}">${I("ext")} Solscan</button><button class="btn ghost press" data-act="wRef">${I("ref")} Muat ulang</button><button class="btn ${watched(a) ? "" : "ghost"} press" data-act="wWatch" data-a="${E(a)}">${I("bell")} ${watched(a) ? "Dipantau" : "Pantau"}</button></div></div>
        <div id="wSum"></div>
        ${tips.length ? `<div class="sec"><b>Cek kesehatan dompet</b></div><div class="g soft">${tips.map(t => `<div class="chk"><div class="ic ${t[0]}">${I(t[0] === "ok" ? "ok" : t[0] === "bad" ? "x" : "warn")}</div><div><b>${t[1]}</b><small>${t[2]}</small></div></div>`).join("")}</div>` : ""}
        <div id="wGuard"></div>
        <div class="sec"><b>Isi dompet</b></div>
        <div class="g soft">${rows.length ? rows.slice(0, 40).map(t => `<div class="row press" ${t.price ? `data-tok="${E(t.addr)}"` : `data-copy="${E(t.addr)}"`}>${A.av(t)}<div class="nm"><b>${E(t.sym || "?")}${!t.price || (t.liq || 0) < 1000 ? ` <span class="tag bad">${A.lang === "en" ? "suspicious" : "mencurigakan"}</span>` : ""}</b><small>${A.fmt(t.amt, t.amt >= 1000 ? 0 : 4)} token${t.price ? " · " + price(t.price) : ""}</small></div><div class="pr"><b class="num">${t.val ? big(t.val) : "–"}</b><small class="${A.cls(t.ch && t.ch.h24)}">${t.ch && t.ch.h24 != null ? A.pct(t.ch.h24) : ""}</small></div></div>`).join("") : `<div class="empty">${acc1.fail ? "Daftar token belum bisa dimuat (dompet sangat besar atau node Solana sibuk)." : "Tidak ada token selain SOL."}<br>${acc1.fail ? `<button class="btn ghost press" style="margin-top:10px" data-act="wRef">${I("ref")} Coba lagi</button>` : ""}</div>`}</div>
        <div id="wPnl"></div>
        <div class="sec"><b>Aktivitas terbaru</b><small id="wBS">${sig.length} transaksi</small></div>
        <div class="g soft">${sig.length ? sig.map((s, i) => `<div class="chk press" data-open="https://solscan.io/tx/${E(s.signature)}"><div class="ic ${s.err ? "bad" : "mid"}" id="wTi${i}">${I(s.err ? "x" : "ref")}</div><div><b id="wTt${i}">${s.err ? "Gagal" : "Transaksi"}</b><small id="wTd${i}">${s.blockTime ? age(s.blockTime * 1000) + (A.lang === "en" ? " ago" : " lalu") : ""}</small></div><span class="num wtx" id="wTv${i}"></span></div>`).join("") : `<div class="empty">Belum ada transaksi.</div>`}</div>`;
      decode(a, sig);
      const fp = rows.map(r => r.addr).join();
      if (A.guard && (!quiet || W.gfp !== fp)) { W.gfp = fp; W.last = { a, rows, solVal: sol * solPx, tips: tips.map(t => t[1]), spam: spam.length, empty, total }; A.guard.run(a, rows, sol * solPx); }
      else if (quiet && W.gHtml) { const g = $("#wGuard"); if (g) g.innerHTML = W.gHtml; const s = $("#wSum"); if (s && W.sHtml) s.innerHTML = W.sHtml; }
    } catch (e) { if (W.cur === a) box.innerHTML = `<div class="g soft empty" style="margin-top:8px">Gagal memuat dompet: ${E(e.message)}. Node publik Solana kadang sibuk — coba lagi sebentar.<br><button class="btn ghost press" style="margin-top:10px" data-act="wRef">${I("ref")} Coba lagi</button></div>`; }
  }
  /* Uraikan transaksi: berapa SOL & token yang masuk/keluar dari dompet ini -> Terima / Kirim / Tukar */
  async function decode(a, sigs) {
    const WSOL = "So11111111111111111111111111111111111111112", STABLE = ["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"], sym = m => { const c = A.tokCache && A.tokCache[m]; return m === WSOL ? "SOL" : c && c.sym ? c.sym : short(m); };
    const one = async (s, i) => {
      if (s.err) return;
      let t; for (let k = 0; k < 3 && !t; k++) { try { t = await rpc("getTransaction", [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]); } catch (e) { await new Promise(r => setTimeout(r, 1200 * (k + 1))); } }
      if (!t) { const e1 = $("#wTt" + i); if (e1) e1.textContent = A.lang === "en" ? "Transaction" : "Transaksi"; return; }
      if (!t || !t.meta || W.cur !== a) return;
      const keys = t.transaction.message.accountKeys.map(k => k.pubkey || k), ix = keys.indexOf(a), fee = keys[0] === a ? t.meta.fee : 0;
      const dSol = ix >= 0 ? (t.meta.postBalances[ix] - t.meta.preBalances[ix] + fee) / 1e9 : 0, ch = {};
      const tb = (l, sg) => (l || []).forEach(b => { if (b.owner !== a) return; ch[b.mint] = (ch[b.mint] || 0) + sg * (+b.uiTokenAmount.uiAmount || 0); });
      tb(t.meta.preTokenBalances, -1); tb(t.meta.postTokenBalances, 1);
      const mv = Object.keys(ch).filter(m => Math.abs(ch[m]) > 1e-9).map(m => [m, ch[m]]);
      if (Math.abs(dSol) > 1e-6 && !(mv.some(x => x[0] === WSOL))) mv.unshift([WSOL, dSol]);
      const ins = mv.filter(x => x[1] > 0), outs = mv.filter(x => x[1] < 0), en = A.lang === "en";
      const st = m => m === WSOL || STABLE.includes(m), inT = ins.find(x => !st(x[0])), outT = outs.find(x => !st(x[0]));
      const kind = ins.length && outs.length ? (inT && !outT ? [en ? "Buy " + sym(inT[0]) : "Beli " + sym(inT[0]), "ok", 1] : outT && !inT ? [en ? "Sell " + sym(outT[0]) : "Jual " + sym(outT[0]), "bad", 1] : [en ? "Swap" : "Tukar", "mid"]) : ins.length ? [en ? "Received" : "Terima", "ok"] : outs.length ? [en ? "Sent" : "Kirim", "bad"] : [en ? "Other" : "Lainnya", "mid"];
      const f = x => { const v = Math.abs(x[1]); return (x[1] > 0 ? "+" : "−") + A.fmt(v, v >= 1000 ? 0 : v >= 0.01 ? 4 : v >= 0.000001 ? 8 : 9) + " " + E(sym(x[0])); };
      const el1 = $("#wTt" + i), ic = $("#wTi" + i), v = $("#wTv" + i); if (!el1) return;
      const lbl = () => { el1.textContent = kind[2] ? (kind[1] === "ok" ? (en ? "Buy " : "Beli ") + sym((inT || [""])[0]) : (en ? "Sell " : "Jual ") + sym((outT || [""])[0])) : kind[0]; };
      lbl(); later.push(lbl); ic.className = "ic " + kind[1]; ic.innerHTML = I(kind[2] ? (kind[1] === "ok" ? "dl" : "ul") : kind[1] === "ok" ? "ok" : kind[1] === "bad" ? "ext" : "ref");
      if (kind[2]) {
        // catat untuk ringkasan untung/rugi: token yang dibeli/dijual vs SOL/stablecoin yang keluar/masuk
        const tk = kind[1] === "ok" ? inT : outT, pay = (kind[1] === "ok" ? outs : ins).filter(x => st(x[0])).reduce((sum, x) => sum + (x[0] === WSOL ? Math.abs(x[1]) : W.solPx ? Math.abs(x[1]) / W.solPx : 0), 0);
        if (tk && pay > 0) W.tr.push({ m: tk[0], q: Math.abs(tk[1]), sol: pay, buy: kind[1] === "ok" });
        W.bs[kind[1] === "ok" ? 0 : 1]++; const bs = $("#wBS"); if (bs) bs.innerHTML = `${en ? "Buys" : "Beli"} <b class="up">${W.bs[0]}</b> · ${en ? "Sells" : "Jual"} <b class="dn">${W.bs[1]}</b>`; }
      const paint = () => { v.innerHTML = mv.slice(0, 2).map(x => `<span class="${x[1] > 0 ? "up" : "dn"}">${f(x)}</span>`).join(""); };
      paint(); later.push(paint); mv.forEach(x => { if (!(A.tokCache && A.tokCache[x[0]]) && x[0] !== WSOL) need.add(x[0]); });
    };
    const later = [], need = new Set(); W.bs = [0, 0]; W.tr = []; W.sigs = sigs;
    for (let i = 0; i < sigs.length; i += 2) { await Promise.all(sigs.slice(i, i + 2).map((s, k) => one(s, i + k))); if (W.cur !== a) return; }
    if (need.size) { try { const px = await A.dexTokens([...need].slice(0, 30)); A.cacheToks(Object.values(px)); later.forEach(p => p()); } catch (e) {} }
    pnl(a);
  }
  /* Untung/rugi per token dari transaksi beli/jual yang terbaca (jendela: transaksi terbaru di bawah).
     Jujur soal batasnya: penjualan yang pembeliannya di luar jendela TIDAK dihitung (bukan dianggap untung),
     pembayaran stablecoin dikonversi ke SOL dengan harga SOL sekarang, biaya jaringan tidak ikut. */
  async function pnl(a) {
    const box = $("#wPnl"); if (!box || W.cur !== a) return; const en = A.lang === "en";
    const g = {}; W.tr.forEach(t => { const x = g[t.m] = g[t.m] || { bq: 0, bs: 0, sq: 0, ss: 0 }; if (t.buy) { x.bq += t.q; x.bs += t.sol; } else { x.sq += t.q; x.ss += t.sol; } });
    const ms = Object.keys(g); if (!ms.length) { box.innerHTML = ""; return; }
    let px = {}; try { px = await A.dexTokens(ms.slice(0, 30)); } catch (e) {}
    const solPx = W.solPx || 0, noBuy = [];
    const rows = ms.map(m => { const x = g[m], t = px[m] || (A.tokCache && A.tokCache[m]) || {}, now = t.price && solPx ? t.price / solPx : null, avg = x.bq ? x.bs / x.bq : null;
      if (!avg) { noBuy.push(t.sym || A.short(m)); return null; }
      const sqIn = Math.min(x.sq, x.bq), partial = x.sq > x.bq * 1.0001, held = Math.max(0, x.bq - x.sq);
      const real = sqIn ? (x.ss * (sqIn / x.sq)) - sqIn * avg : 0, unreal = now != null ? held * (now - avg) : null;
      return { sym: t.sym || A.short(m), m, avg, now, real, unreal, pnl: real + (unreal || 0), pct: now != null ? (now / avg - 1) * 100 : null, partial, noPx: held > 0 && now == null }; })
      .filter(Boolean).sort((p, q) => Math.abs(q.pnl) - Math.abs(p.pnl)).slice(0, 6);
    if (!rows.length && !noBuy.length) { box.innerHTML = ""; return; }
    const tot = rows.reduce((s, r) => s + r.pnl, 0), n = (W.sigs || []).length, oldest = W.sigs && W.sigs.length ? W.sigs[W.sigs.length - 1].blockTime : null;
    box.innerHTML = `<div class="sec"><b>${en ? "Trading P/L (estimate)" : "Untung / rugi dagang (perkiraan)"}</b>${rows.length ? `<small class="${tot >= 0 ? "up" : "dn"} num">${tot >= 0 ? "+" : "−"}${A.fmt(Math.abs(tot), 3)} SOL</small>` : ""}</div>
      <div class="g soft">${rows.map(r => `<div class="row press" data-tok="${E(r.m)}"><div class="nm"><b>${E(r.sym)}${r.partial ? ` <span class="tag">${en ? "partial" : "sebagian"}</span>` : ""}</b><small>${en ? "avg buy" : "rata-rata beli"} ${A.fmt(r.avg, 9)} SOL · ${en ? "now" : "sekarang"} ${r.now != null ? A.fmt(r.now, 9) : "?"}</small><small>${en ? "realised" : "terealisasi"} ${r.real >= 0 ? "+" : "−"}${A.fmt(Math.abs(r.real), 4)} · ${en ? "open" : "belum dijual"} ${r.unreal == null ? (en ? "no price" : "harga tidak ada") : (r.unreal >= 0 ? "+" : "−") + A.fmt(Math.abs(r.unreal), 4)}</small></div>
        <div class="pr"><b class="num ${r.pnl >= 0 ? "up" : "dn"}">${r.pnl >= 0 ? "+" : "−"}${A.fmt(Math.abs(r.pnl), 3)} SOL</b><small class="${cls(r.pct)}">${r.pct != null ? pct(r.pct) : ""}</small></div></div>`).join("")}
        ${noBuy.length ? `<div class="chk"><div class="ic unk">${I("info")}</div><div><b>${noBuy.length} ${en ? "token(s) sold without a buy in this window" : "token dijual tanpa data beli di jendela ini"}</b><small>${E(noBuy.slice(0, 4).join(", "))} — ${en ? "not counted, because the buy price is unknown." : "tidak dihitung, karena harga belinya tidak diketahui."}</small></div></div>` : ""}</div>
      <details class="meth"><summary>${en ? "How P/L is estimated" : "Cara P/L dihitung"}</summary><p>${en ? `Window: the latest ${n} transactions${oldest ? " (since " + new Date(oldest * 1000).toLocaleDateString() + ")" : ""}. Priced in SOL; stablecoin legs use today's SOL price; network fees not included. "Partial" = more was sold than bought in this window, only the matched part is counted. An estimate, not a tax report.` : `Jendela: ${n} transaksi terakhir${oldest ? " (sejak " + new Date(oldest * 1000).toLocaleDateString("id-ID") + ")" : ""}. Dihitung dalam SOL; transaksi stablecoin memakai harga SOL hari ini; biaya jaringan tidak ikut. "Sebagian" = yang dijual lebih banyak dari yang dibeli di jendela ini, hanya bagian yang cocok yang dihitung. Ini perkiraan, bukan laporan pajak.`}</p></details>`;
  }
  const watched = a => LS.get("wwatch", []).some(x => x.a === a);
  A.acts.wWatch = b => {
    const a = b.dataset.a, w = W.list.find(x => x.a === a) || {}; let l = LS.get("wwatch", []);
    if (l.some(x => x.a === a)) { l = l.filter(x => x.a !== a); A.toast("Pantauan dompet dimatikan"); }
    else { if (l.length >= 10) { A.toast("Maksimal 10 dompet dipantau"); return; } l.push({ a, n: w.n || "" }); A.toast("Kamu akan dapat notifikasi tiap ada transaksi baru (dicek ±15 menit sekali)"); }
    LS.set("wwatch", l); if (A.B) A.B.setStr("walletWatch", JSON.stringify(l)); load(a, true);
  };
  // saat tab Dompet terbuka: cek transaksi baru tiap 30 detik, muat ulang kalau ada
  setInterval(async () => {
    if (A.tab !== "wallet" || !W.cur || document.hidden || !W.top) return;
    try { const s = await rpc("getSignaturesForAddress", [W.cur, { limit: 1 }]); if (s[0] && s[0].signature !== W.top) { A.toast(A.lang === "en" ? "New transaction" : "Ada transaksi baru"); load(W.cur, true); } } catch (e) {}
  }, 30000);
  W.reshell = () => { shell(); if (W.cur) load(W.cur); };
  W.addMine = (a, nm) => { W.list = [{ a, n: nm || "Phantom" }].concat(W.list.filter(w => w.a !== a)).slice(0, 20); LS.set("wallets", W.list); W.built = true; shell(); pick(a); A.go("wallet"); };
  A.acts.wRef = () => W.cur && load(W.cur);
  W.show = () => { if (!W.built) { W.built = true; shell(); if (W.cur) load(W.cur); } A.segFix(el); };

})();
