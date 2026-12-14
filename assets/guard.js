/* Pulsar Guardian — memindai setiap token di dompet dengan Pulsar Risk Engine (risk.js).
   Skor kesehatan = 100 − rata-rata skor risiko token, dibobot nilai USD. SOL dihitung 0 (aset asli jaringan).
   Token tanpa data cukup = "Tidak diketahui": TIDAK dihitung aman, tidak masuk rata-rata, dan ditampilkan terpisah.
   Riwayat 12 pemindaian terakhir disimpan di perangkat; kalau level token memburuk -> peringatan. */
(function () {
  "use strict";
  const A = window.APP, { $, E, LS, I } = A;
  const G = A.guard = {}, TTL = 20 * 60 * 1000, ORD = { low: 0, mid: 1, high: 2, crit: 3, unk: -1 };
  const cache = () => LS.get("riskCache", {});
  async function riskOf(t, force) {
    const c = cache(), hit = c[t.addr];
    if (!force && hit && Date.now() - hit.at < TTL) return hit;
    const r = await A.tokenRisk(t.addr, t.price ? t : null);
    const slim = { at: r.at, level: r.level, score: r.score, coverage: r.coverage, top: r.findings.filter(f => f.pts > 0).sort((a, b) => b.pts - a.pts).slice(0, 2).map(f => f.title) };
    const c2 = cache(); c2[t.addr] = slim; const keys = Object.keys(c2); if (keys.length > 300) keys.sort((a, b) => c2[a].at - c2[b].at).slice(0, 60).forEach(k => delete c2[k]); LS.set("riskCache", c2);
    return slim;
  }
  async function pool(items, n, fn, tick) { const out = new Array(items.length); let i = 0, d = 0; await Promise.all(Array(Math.min(n, items.length)).fill(0).map(async () => { while (i < items.length) { const j = i++; try { out[j] = await fn(items[j]); } catch (e) { out[j] = { level: "unk", score: 0, coverage: 0, top: [] }; } if (tick) tick(++d); } })); return out; }

  /* a = alamat dompet, rows = token (dari wallet.js), solVal = nilai SOL dalam USD */
  G.run = async (a, rows, solVal, force) => {
    const box = $("#wGuard"); if (!box) return;
    const en = A.lang === "en", list = rows.filter(t => t.addr).slice(0, 15);
    if (!list.length) { box.innerHTML = ""; return; }
    box.innerHTML = head(en, null) + `<div class="g soft card"><div class="mut" style="font-size:13px">${en ? "Scanning" : "Memindai"} <span id="gN">0</span>/${list.length} token…</div><div class="wbar"><i id="gBar" style="flex:none;width:0%;background:#9b87ff;transition:width .3s"></i></div></div>`;
    const res = await pool(list, 4, t => riskOf(t, force), d => { const n = $("#gN"), b = $("#gBar"); if (n) n.textContent = d; if (b) b.style.width = (d / list.length * 100) + "%"; });
    if (A.mods.wallet && A.mods.wallet.cur && A.mods.wallet.cur !== a) return;
    const it = list.map((t, i) => Object.assign({ t }, res[i]));
    const cnt = { low: 0, mid: 0, high: 0, crit: 0, unk: 0 }; it.forEach(x => cnt[x.level]++);
    let vKnown = solVal || 0, vRisk = 0, vUnk = 0;
    it.forEach(x => { const v = x.t.val || 0; if (x.level === "unk") vUnk += v; else { vKnown += v; vRisk += v * x.score; } });
    const health = vKnown > 0 ? Math.floor(100 - vRisk / vKnown) : null, cov = vKnown + vUnk > 0 ? vKnown / (vKnown + vUnk) : 0;
    // riwayat & perubahan
    const key = "guard:" + a, hist = LS.get(key, []), prev = hist[0];
    const now = { t: Date.now(), h: health, c: cnt, lv: Object.fromEntries(it.map(x => [x.t.addr, x.level])) };
    const worse = prev ? it.filter(x => prev.lv[x.t.addr] && ORD[x.level] > ORD[prev.lv[x.t.addr]] && ORD[prev.lv[x.t.addr]] >= 0) : [];
    const fresh = prev ? it.filter(x => !prev.lv[x.t.addr] && (x.level === "high" || x.level === "crit")) : [];
    if (!prev || Date.now() - prev.t > 5 * 60 * 1000 || worse.length || fresh.length) { LS.set(key, [now].concat(hist).slice(0, 12)); }
    const alertMsg = worse.map(x => `${x.t.sym}: ${A.riskLabel(prev.lv[x.t.addr], en)} → ${A.riskLabel(x.level, en)}`).concat(fresh.map(x => `${x.t.sym}: ${en ? "new token, risk" : "token baru, risiko"} ${A.riskLabel(x.level, en)}`));
    if (alertMsg.length) { A.toast("Guardian: " + alertMsg[0]); if (A.B && A.B.notify && LS.get("gNotify", true)) A.B.notify("Pulsar Guardian", alertMsg.join(" · ")); }
    const col = health == null ? A.riskColor("unk") : health >= 85 ? A.riskColor("low") : health >= 60 ? A.riskColor("mid") : health >= 35 ? A.riskColor("high") : A.riskColor("crit");
    const order = it.slice().sort((x, y) => (ORD[y.level] - ORD[x.level]) || ((y.t.val || 0) - (x.t.val || 0)));
    const pill = (l, n) => n ? `<span class="gpill" style="--c:${A.riskColor(l)}"><i></i>${n} ${A.riskLabel(l, en)}</span>` : "";
    const tl = (hist.length ? [now].concat(hist) : [now]).slice(0, 8).reverse();
    const spark = tl.length > 1 ? `<div class="gtl">${tl.map(s => `<i title="${new Date(s.t).toLocaleString()}" style="height:${Math.max(6, (s.h == null ? 0 : s.h) * .34)}px;background:${s.h == null ? "#555" : s.h >= 85 ? "#14f195" : s.h >= 60 ? "#ffb547" : s.h >= 35 ? "#ff8a4c" : "#ff5c7a"}"></i>`).join("")}</div><small class="mut">${en ? "Health over the last scans" : "Kesehatan di pemindaian terakhir"}</small>` : "";
    box.innerHTML = head(en, true) + `<div class="g card rise">
      <div style="display:flex;align-items:center;gap:14px"><div class="gring" style="--c:${col};--p:${health == null ? 0 : health}"><b>${health == null ? "?" : health}</b></div>
      <div style="flex:1;min-width:0"><b style="font-size:15px">${en ? "Wallet health" : "Kesehatan dompet"}</b><div class="mut" style="font-size:12.5px;margin-top:2px">${en ? "Value-weighted, " : "Dibobot nilai, "}${Math.round(cov * 100)}% ${en ? "of value has enough data" : "nilai punya data cukup"}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${pill("crit", cnt.crit)}${pill("high", cnt.high)}${pill("mid", cnt.mid)}${pill("low", cnt.low)}${pill("unk", cnt.unk)}</div></div></div>
      ${alertMsg.length ? `<div class="galert">${I("warn")} ${E(alertMsg.join(" · "))}</div>` : ""}
      ${spark}
      <details class="meth"><summary>${en ? "How health is calculated" : "Cara skor kesehatan dihitung"}</summary><p>${en ? "Health = 100 − the average Pulsar risk score of your tokens, weighted by USD value. SOL counts as 0 risk. Tokens with too little data are Unknown: they are not counted as safe and are left out of the average — the coverage % tells you how much of your wallet was judged. Results are cached for 20 minutes; the 15 largest tokens are scanned." : "Kesehatan = 100 − rata-rata skor risiko Pulsar token-tokenmu, dibobot nilai USD. SOL dihitung risiko 0. Token yang datanya kurang = Tidak diketahui: tidak dianggap aman dan tidak masuk rata-rata — persentase kelengkapan menunjukkan seberapa banyak isi dompet yang bisa dinilai. Hasil disimpan 20 menit; maksimal 15 token terbesar dipindai."}</p><p>${E(A.riskMethod(en))}</p></details>
    </div>
    <div class="g soft" style="margin-top:8px">${order.map(x => `<div class="row press" data-act="gOpen" data-a="${E(x.t.addr)}">${A.av(x.t)}<div class="nm"><b>${E(x.t.sym || "?")}</b><small>${x.level === "unk" ? (en ? "Not enough data — not treated as safe" : "Data kurang — tidak dianggap aman") : E((x.top || []).join(" · ") || (en ? "No clear danger found" : "Tidak ada bahaya jelas"))}</small></div><div class="pr"><b style="color:${A.riskColor(x.level)}">${x.level === "unk" ? "?" : x.score}</b><small>${A.riskLabel(x.level, en)}</small></div></div>`).join("")}</div>`;
    if (A.mods.wallet) A.mods.wallet.gHtml = box.innerHTML;
    summary(a, it, health, en);
  };
  /* Kartu ringkasan di atas dompet: hal terpenting dalam bahasa awam + tombol tanya AI */
  function summary(a, it, health, en) {
    const box = $("#wSum"), W = A.mods.wallet; if (!box || !W || !W.last || W.last.a !== a) return;
    const bad = it.filter(x => x.level === "crit" || x.level === "high").sort((x, y) => y.score - x.score), L = W.last, pts = [];
    if (bad.length) pts.push(["bad", (en ? bad.length + " high-risk token" + (bad.length > 1 ? "s" : "") : bad.length + " token risiko tinggi") + ": " + bad.slice(0, 2).map(x => x.t.sym + (x.top && x.top[0] ? " (" + x.top[0] + ")" : "")).join(", ")]);
    if (L.spam) pts.push(["bad", en ? L.spam + " suspicious airdrop tokens — do not open their links" : L.spam + " token kiriman mencurigakan — jangan buka link-nya"]);
    if (L.empty) pts.push(["mid", en ? L.empty + " empty token accounts lock ~" + A.fmt(L.empty * 0.00203928, 4) + " SOL you can reclaim" : L.empty + " akun token kosong mengunci ±" + A.fmt(L.empty * 0.00203928, 4) + " SOL yang bisa diambil kembali"]);
    if (!pts.length) pts.push(["ok", en ? "No clear danger found in the scanned tokens" : "Tidak ada bahaya jelas di token yang dipindai"]);
    const col = health == null ? A.riskColor("unk") : health >= 85 ? A.riskColor("low") : health >= 60 ? A.riskColor("mid") : A.riskColor("crit");
    box.innerHTML = `<div class="g card rise wsum" style="--c:${col}"><div style="display:flex;align-items:center;gap:10px"><b class="wsh">${health == null ? "?" : health}</b><div style="flex:1"><b>${en ? "Guardian summary" : "Ringkasan Guardian"}</b><small class="mut" style="display:block">${en ? "Wallet health (value-weighted)" : "Kesehatan dompet (dibobot nilai)"}</small></div></div>
      ${pts.slice(0, 3).map(p => `<div class="chk"><div class="ic ${p[0]}">${I(p[0] === "ok" ? "ok" : p[0] === "bad" ? "x" : "warn")}</div><div><small style="font-size:13px;color:inherit">${E(p[1])}</small></div></div>`).join("")}
      <button class="btn press" style="width:100%;margin-top:8px" data-act="gAsk">${I("spark")} ${en ? "Ask Pulsar about this wallet" : "Tanya Pulsar soal dompet ini"}</button></div>`;
    G.sumCtx = { wallet_health: health, total_usd: Math.round(L.total || 0), high_risk: bad.slice(0, 5).map(x => ({ sym: x.t.sym, score: x.score, reasons: x.top })), counts: it.reduce((m, x) => (m[x.level] = (m[x.level] || 0) + 1, m), {}), suspicious_airdrops: L.spam, empty_accounts: L.empty };
    if (W) W.sHtml = box.innerHTML;
  }
  A.acts.gAsk = () => { const en = A.lang === "en"; A.aiAbout(en ? "Summarise this wallet's risk in plain words and list the 2–3 most important things to check." : "Ringkas risiko dompet ini dengan bahasa sederhana dan sebutkan 2–3 hal terpenting yang perlu dicek.", G.sumCtx); };
  function head(en, done) { return `<div class="sec"><b class="gh">${I("shield")} Guardian</b>${done ? `<small class="press" data-act="gRescan" style="color:var(--acc,#9b87ff)">${en ? "Rescan" : "Pindai ulang"}</small>` : ""}</div>`; }
  A.acts.gOpen = b => { A.go("check"); setTimeout(() => { const q = $("#kQ"); if (q) { q.value = b.dataset.a; A.acts.kGo(); } }, 80); };
  A.acts.gRescan = () => { const W = A.mods.wallet; if (W && W.last) G.run(W.last.a, W.last.rows, W.last.solVal, true); };
  // dari halaman Cek Token: tambahkan token ke daftar pantauan Guardian
  A.acts.gWatchTok = b => { const l = LS.get("gToks", []); const a = b.dataset.a; if (l.includes(a)) { LS.set("gToks", l.filter(x => x !== a)); A.toast(A.lang === "en" ? "Removed from Guardian" : "Dihapus dari Guardian"); } else { LS.set("gToks", [a].concat(l).slice(0, 20)); A.toast(A.lang === "en" ? "Guardian will watch this token" : "Guardian akan memantau token ini"); } };
  /* Token pantauan (tanpa dompet): dicek ulang setiap kali Beranda dibuka */
  G.watchToks = async () => {
    const l = LS.get("gToks", []); if (!l.length) return [];
    const en = A.lang === "en", prev = LS.get("gTokLv", {}), out = [];
    const res = await pool(l, 2, a => riskOf({ addr: a }, false).then(r => Object.assign({ a }, r)));
    res.forEach(r => { if (prev[r.a] && ORD[prev[r.a]] >= 0 && ORD[r.level] > ORD[prev[r.a]]) out.push(r); prev[r.a] = r.level; });
    LS.set("gTokLv", prev);
    if (out.length) { const msg = out.map(r => short(r.a) + ": " + A.riskLabel(r.level, en)).join(" · "); A.toast("Guardian: " + msg); if (A.B && A.B.notify) A.B.notify("Pulsar Guardian", msg); }
    return res;
  };
  const short = a => a.slice(0, 4) + "…" + a.slice(-4);
})();
