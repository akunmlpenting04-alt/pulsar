/* Cek keamanan token: memakai Pulsar Risk Engine (risk.js) — on-chain dulu, RugCheck hanya pelengkap. */
(function () {
  "use strict";
  const A = window.APP, { $, E, LS, J, big, price, age, short, isAddr, I } = A;
  const K = A.mods.check = { cur: null, hist: LS.get("chist", []) };
  const el = $("#p-check");
  const RN = { "Mutable metadata": ["Metadata bisa diubah", "Pemilik masih bisa mengganti nama, logo, atau info token."], "Freeze Authority still enabled": ["Otoritas freeze masih aktif", "Pembuat bisa membekukan token di dompetmu sehingga tidak bisa dijual."],
    "Mint Authority still enabled": ["Otoritas mint masih aktif", "Pembuat bisa mencetak token baru kapan saja, harga bisa jatuh."], "Low Liquidity": ["Likuiditas rendah", "Sulit menjual tanpa harga anjlok."], "Low amount of LP Providers": ["Penyedia likuiditas sedikit", "Likuiditas bergantung pada sedikit dompet, bisa ditarik mendadak."],
    "Large Amount of LP Unlocked": ["Sebagian besar likuiditas tidak dikunci", "Likuiditas bisa ditarik (rug pull) kapan saja."], "Top 10 holders high ownership": ["10 holder teratas memegang terlalu banyak", "Kalau mereka menjual bersamaan, harga bisa ambruk."],
    "Single holder ownership": ["Satu holder memegang porsi besar", "Satu dompet bisa menjatuhkan harga sendirian."], "High ownership": ["Kepemilikan terlalu terpusat", "Sebagian besar token ada di sedikit dompet."], "Copycat token": ["Token tiruan", "Nama/simbolnya meniru token lain yang sudah terkenal."],
    "Creator history of rugged tokens": ["Pembuat pernah rug sebelumnya", "Dompet pembuat pernah membuat token yang berakhir rug pull."], "Low amount of holders": ["Holder sangat sedikit", "Token belum banyak dimiliki orang."], "High holder correlation": ["Holder saling terhubung", "Banyak holder tampak dikendalikan pihak yang sama."],
    "Rugged": ["Sudah rug pull", "Token ini terdeteksi sudah di-rug."], "Bundled": ["Peluncuran dibundel", "Banyak token dibeli pembuat di awal lewat beberapa dompet."], "Insiders detected": ["Insider terdeteksi", "Ada jaringan dompet orang dalam yang memegang token."] };
  A.riskName = n => (RN[n] || [n])[0];
  A.riskDesc = k => (RN[k.name] || [0, k.description || ""])[1] || "";
  A.riskLevel = (n, rugged) => rugged ? { t: "SUDAH RUG", c: "bad", col: "#ff6b8b" } : n == null ? { t: "belum diketahui", c: "mid", col: "#ffc46b" } : n <= 20 ? { t: "rendah", c: "ok", col: "#46f0a8" } : n <= 50 ? { t: "sedang", c: "mid", col: "#ffc46b" } : { t: "tinggi", c: "bad", col: "#ff6b8b" };

  function shell() {
    el.innerHTML = `<div class="g card rise"><b style="font-size:16px">${A.lang === "en" ? "Token safety check" : "Cek keamanan token"}</b><div style="height:10px"></div>
        <div class="srch g soft" style="margin:0"><input id="kQ" placeholder="Alamat token Solana" autocomplete="off" spellcheck="false"><button class="ib press" data-act="kPaste" aria-label="Tempel">${I("paste")}</button></div>
        <button class="btn press" style="width:100%;margin-top:10px" data-act="kGo">${I("shield")} Cek sekarang</button>
        <div class="tryl"><small class="mut">${A.lang === "en" ? "Try:" : "Coba:"}</small>${[["BONK", "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"], ["JUP", "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN"], ["PYUSD", "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo"]].map(x => `<button class="chip press" data-act="kHist" data-a="${x[1]}">${x[0]}</button>`).join("")}<button class="chip press" data-act="kNewest">${A.lang === "en" ? "Newest launch" : "Token terbaru"}</button></div>
        <div class="chips" id="kHist" style="margin-top:8px"></div></div>
      <div id="kRes"></div>`;
    $("#kQ").addEventListener("keydown", e => { if (e.key === "Enter") go(); }); hist();
  }
  function hist() { const b = $("#kHist"); const PRE = ["DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo"]; if (b) b.innerHTML = K.hist.filter(h => !PRE.includes(h.a)).map(h => `<button class="chip press" data-act="kHist" data-a="${E(h.a)}">${E(h.s || short(h.a))}</button>`).join(""); }
  A.acts.kPaste = () => { const t = A.B && A.B.paste ? A.B.paste() : ""; if (t) { $("#kQ").value = A.addrFrom(t) || t; go(); } else A.toast(A.lang === "en" ? "Clipboard is empty" : "Papan klip kosong"); };
  A.acts.kGo = () => go();
  // token paling baru dari Radar (pool termuda) untuk contoh token berisiko
  A.acts.kAsk = () => { const r = K.last; if (!r) return; const en = A.lang === "en";
    A.aiAbout(en ? "Explain this token's risk in 3 plain sentences. What should a normal holder watch out for?" : "Jelaskan risiko token ini dalam 3 kalimat sederhana. Apa yang perlu diwaspadai pemegang biasa?",
      { token: r.sym || r.mint, mint: r.mint, pulsar_score: r.score, level: r.level, coverage: Math.round(r.coverage * 100) + "%", issuer: r.issuer, price_usd: r.price, liquidity_usd: r.liq, findings: r.findings.map(f => ({ check: f.title, state: f.state, points: f.pts, note: f.sub })) }); };
  A.acts.kShare = () => { const r = K.last; if (r && A.shareRiskCard) A.shareRiskCard(r); };
  A.acts.kNewest = async () => { const R = A.mods.radar; let l = R && R.list && R.list.length ? R.list : null;
    if (!l) { try { const j = await A.cg("/networks/solana/new_pools?include=base_token"); l = A.radarParse(j, "fresh"); } catch (e) { A.toast(A.lang === "en" ? "Could not load new tokens" : "Token baru belum bisa dimuat"); return; } }
    const p = l.filter(x => x.created).sort((a, b) => b.created - a.created)[0]; if (p) { $("#kQ").value = p.addr; go(); } };
  A.acts.kHist = b => { $("#kQ").value = b.dataset.a; go(); };
  function go() { const a = A.addrFrom($("#kQ").value); if (!isAddr(a)) { A.toast("Alamat token tidak valid"); return; } K.check(a); }

  K.check = async a => {
    A.go("check"); if (!K.built) { K.built = true; shell(); } $("#kQ").value = a; K.cur = a;
    $("#kRes").innerHTML = `<div class="g soft card" style="margin-top:12px">${Array(5).fill('<div class="sk" style="height:16px;margin:10px 0"></div>').join("")}</div>`;
    try {
      const r = await A.tokenRisk(a); if (K.cur !== a) return; K.last = r;
      K.hist = [{ a, s: r.sym }].concat(K.hist.filter(h => h.a !== a)).slice(0, 10); LS.set("chist", K.hist); hist();
      $("#kRes").innerHTML = res(a, r);
    } catch (e) { $("#kRes").innerHTML = `<div class="g soft empty" style="margin-top:12px">Tidak bisa memeriksa token ini: ${E(e.message)}</div>`; }
  };
  const ICON = { ok: "ok", mid: "warn", bad: "x", crit: "x", unk: "info" }, CLS = { ok: "ok", mid: "mid", bad: "bad", crit: "bad", unk: "unk" };
  A.findRow = f => `<div class="chk"><div class="ic ${CLS[f.state]}">${I(ICON[f.state] || "warn")}</div><div style="flex:1;min-width:0"><b>${E(f.title)}</b>${f.sub ? `<small>${E(f.sub)}</small>` : ""}</div>${f.pts ? `<span class="pts">+${f.pts}</span>` : ""}</div>`;
  function gauge(n, col) { const v = Math.max(0, Math.min(100, n)), a = Math.PI * (1 - v / 100), x = 64 + 52 * Math.cos(a), y = 68 - 52 * Math.sin(a);
    return `<svg viewBox="0 0 128 76"><path d="M12 68 A52 52 0 0 1 116 68" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="10" stroke-linecap="round"/>${n == null ? "" : `<path d="M12 68 A52 52 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round"/>`}</svg>`; }
  function res(a, r) {
    const en = A.lang === "en", col = A.riskColor(r.level), unk = r.level === "unk";
    const order = { crit: 0, bad: 1, mid: 2, unk: 3, ok: 4 }, F = r.findings.slice().sort((p, q) => order[p.state] - order[q.state]);
    const src = [["chain", en ? "On-chain mint" : "Mint on-chain"], ["holders", en ? "Holders" : "Holder"], ["market", en ? "Liquidity" : "Likuiditas"], ["rugcheck", "RugCheck"]].map(x => `<span class="${r.sources[x[0]] ? "up" : "mut"}">${r.sources[x[0]] ? "●" : "○"} ${x[1]}</span>`).join(" ");
    return `<div class="g card rise" style="margin-top:12px">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">${A.av({ img: r.img, sym: r.sym })}<div style="flex:1;min-width:0"><b>${E(r.sym || short(a))}</b><div class="mut" style="font-size:12px">${E(r.name || "")}${r.price ? " · " + price(r.price) : ""}</div></div>${r.t22 ? `<span class="tag">Token-2022</span>` : ""}</div>
        <div class="gauge">${gauge(unk ? null : r.score, col)}<div><small>${en ? "Pulsar risk score" : "Skor risiko Pulsar"}</small><b style="color:${col}">${unk ? "?" : r.score}<span class="mut" style="font-size:14px">/100</span></b><small>${en ? "Risk" : "Risiko"} <b style="font-size:13px;color:${col}">${A.riskLabel(r.level, en)}</b> · ${en ? "data coverage" : "kelengkapan data"} ${Math.round(r.coverage * 100)}%</small></div></div>
        ${r.issuer ? `<div class="issb"><span><i style="background:${A.riskColor("low")}"></i>${en ? "Scam / rug risk: very low" : "Risiko scam / rug: sangat rendah"}</span><span><i style="background:${A.riskColor("mid")}"></i>${en ? "Centralisation: regulated issuer" : "Sentralisasi: penerbit teregulasi"} (${E(r.issuer)})</span></div>` : ""}
        <div class="srcs">${src}</div></div>
      <div class="sec"><b>${en ? "What we checked" : "Yang diperiksa"}</b></div><div class="g soft">${F.map(A.findRow).join("")}</div>
      <details class="g soft meth"><summary>${en ? "How the score is calculated" : "Cara skor dihitung"}</summary><p>${E(A.riskMethod(en))}</p></details>
      <div class="g soft card" style="margin-top:12px"><small class="mut">${en ? "Token address" : "Alamat token"}</small><div class="addr" style="margin:4px 0 10px">${E(a)}</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost press" data-copy="${E(a)}">${I("copy")} ${en ? "Copy" : "Salin"}</button><button class="btn ghost press" data-open="https://solscan.io/token/${E(a)}">${I("ext")} Solscan</button><button class="btn ghost press" data-act="gWatchTok" data-a="${E(a)}">${I("shield")} Guardian</button></div>
        <div style="display:flex;gap:8px;margin-top:8px"><button class="btn press" style="flex:1" data-act="kAsk">${I("spark")} ${en ? "Ask Pulsar about this token" : "Tanya Pulsar soal token ini"}</button><button class="btn ghost press" data-act="kShare" aria-label="share">${I("ext")}</button></div></div>
`;
  }
  K.show = () => { if (!K.built) { K.built = true; shell(); } };
})();
