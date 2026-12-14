/* Kartu bagikan Pulsar (1080×1350, pas untuk X / WhatsApp / Instagram).
   Semua digambar sendiri di canvas: tanpa gambar dari situs lain supaya kartu selalu bisa disimpan. */
(function () {
  "use strict";
  const A = window.APP, W = 1080, H = 1350;
  const UP = "#26d9a0", DN = "#f6465d", V1 = "#9945ff", G1 = "#14f195", C1 = "#19d3f3";
  const F = (w, s) => w + " " + s + "px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const sol = () => { const q = document.createElement("canvas").getContext("2d").createLinearGradient(0, 0, W, 0); q.addColorStop(0, V1); q.addColorStop(.55, C1); q.addColorStop(1, G1); return q; };
  const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

  async function base(g, kicker) {
    // latar: gelap dengan cahaya ungu & hijau + kisi halus
    g.fillStyle = "#07070c"; g.fillRect(0, 0, W, H);
    const glow = (x, y, r, c) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(0, 0, W, H); };
    glow(960, -40, 700, "rgba(153,69,255,.38)"); glow(-60, 1380, 760, "rgba(20,241,149,.20)"); glow(540, 700, 520, "rgba(25,211,243,.06)");
    g.strokeStyle = "rgba(255,255,255,.035)"; g.lineWidth = 1;
    for (let x = 60; x < W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 60; y < H; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // bingkai gradasi Solana
    const b = g.createLinearGradient(0, 0, W, H); b.addColorStop(0, "rgba(153,69,255,.9)"); b.addColorStop(.5, "rgba(25,211,243,.35)"); b.addColorStop(1, "rgba(20,241,149,.9)");
    g.strokeStyle = b; g.lineWidth = 4; rr(g, 26, 26, W - 52, H - 52, 46); g.stroke();
    // kepala: logo + nama + label
    const logo = await loadImg(A.LOGO_URI || "logo-mark.svg"); if (logo) g.drawImage(logo, 76, 70, 92, 92);
    g.fillStyle = "#fff"; g.font = F(800, 50); g.fillText("Pulsar", 186, 118);
    g.fillStyle = "rgba(255,255,255,.5)"; g.font = F(500, 26); g.fillText("Solana, explained honestly", 186, 154);
    g.font = F(700, 24); const kw = g.measureText(kicker).width + 44;
    g.fillStyle = "rgba(255,255,255,.07)"; rr(g, W - 76 - kw, 90, kw, 52, 26); g.fill();
    g.fillStyle = G1; g.beginPath(); g.arc(W - 76 - kw + 24, 116, 7, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.fillText(kicker, W - 76 - kw + 38, 125);
  }
  function foot(g) {
    g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 2; g.beginPath(); g.moveTo(76, H - 118); g.lineTo(W - 76, H - 118); g.stroke();
    g.fillStyle = "rgba(255,255,255,.6)"; g.font = F(600, 27);
    g.fillText(new Date().toLocaleString(A.lang === "en" ? "en-US" : "id-ID", { dateStyle: "medium", timeStyle: "short" }), 76, H - 64);
    const gr = g.createLinearGradient(W - 300, 0, W - 76, 0); gr.addColorStop(0, "#9945ff"); gr.addColorStop(1, "#14f195");
    g.textAlign = "center"; g.fillStyle = "rgba(255,255,255,.42)"; g.font = F(500, 22); g.fillText("Data provided by CoinGecko", W / 2, H - 66);
    g.textAlign = "right"; g.fillStyle = gr; g.font = F(800, 30); g.fillText("Pulsar · Solana", W - 76, H - 64); g.textAlign = "left";
  }
  function pill(g, x, y, txt, col) { g.font = F(800, 34); const w = g.measureText(txt).width + 48; g.fillStyle = col + "26"; rr(g, x, y, w, 62, 31); g.fill(); g.fillStyle = col; g.fillText(txt, x + 24, y + 43); return w; }
  function out(cv, text, name) {
    let url; try { url = cv.toDataURL("image/png"); } catch (e) { A.toast && A.toast(A.lang === "en" ? "Could not create the image" : "Gambar gagal dibuat"); return; }
    if (A.B && A.B.shareImage) { A.toast && A.toast(A.lang === "en" ? "Opening share…" : "Membuka bagikan…"); A.B.shareImage(url, text); return; }
    cv.toBlob(async b => {
      try { const f = new File([b], name, { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
      const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    }, "image/png");
  }

  /* ---------- SOL: harga, candle, statistik, transaksi terakhir ---------- */
  A.shareSolCard = async o => {
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"), en = A.lang === "en";
    await base(g, "LIVE · SOL/USD");
    // judul + harga + perubahan
    g.fillStyle = "rgba(255,255,255,.6)"; g.font = F(600, 30); g.fillText("Solana", 76, 262);
    g.fillStyle = sol(); g.font = F(900, 148); g.fillText(o.price, 70, 400);
    const up = (o.ch || 0) >= 0; pill(g, 76, 430, (up ? "▲ " : "▼ ") + Math.abs(o.ch || 0).toFixed(2) + "%  24h", up ? UP : DN);
    g.fillStyle = "rgba(255,255,255,.5)"; g.font = F(600, 26); g.textAlign = "right"; g.fillText(o.tf || "", W - 76, 474); g.textAlign = "left";
    // panel candle
    const px = 76, py = 530, pw = W - 152, ph = 380; g.fillStyle = "rgba(255,255,255,.035)"; rr(g, px, py, pw, ph, 30); g.fill();
    g.strokeStyle = "rgba(255,255,255,.07)"; g.lineWidth = 2; rr(g, px, py, pw, ph, 30); g.stroke();
    const ks = (o.ohlc || []).slice(-44);
    if (ks.length > 2) {
      const lo = Math.min(...ks.map(k => k[3])), hi = Math.max(...ks.map(k => k[2])), pad = (hi - lo) * .08 || hi * .002, L = lo - pad, Hh = hi + pad;
      const ix = px + 26, iw = pw - 52, iy = py + 30, ih = ph - 60, step = iw / ks.length, bw = Math.max(6, Math.round(step * .62)), Y = v => iy + (1 - (v - L) / (Hh - L)) * ih;
      g.strokeStyle = "rgba(255,255,255,.05)"; g.lineWidth = 2; for (let j = 1; j < 4; j++) { const y = iy + ih * j / 4; g.beginPath(); g.moveTo(ix, y); g.lineTo(ix + iw, y); g.stroke(); }
      ks.forEach((k, i) => { const u = k[4] >= k[1], c = u ? UP : DN, cx = Math.round(ix + step * (i + .5));
        g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, Y(k[2])); g.lineTo(cx, Y(k[3])); g.stroke();
        let y1 = Y(Math.max(k[1], k[4])), y2 = Y(Math.min(k[1], k[4])); if (y2 - y1 < 4) { y1 -= 2; y2 = y1 + 4; }
        g.fillStyle = c; rr(g, cx - bw / 2, y1, bw, y2 - y1, Math.min(3, (y2 - y1) / 2)); g.fill(); });
      const last = ks[ks.length - 1], ly = Y(last[4]), lc = last[4] >= last[1] ? UP : DN;
      g.setLineDash([10, 8]); g.strokeStyle = lc; g.globalAlpha = .55; g.lineWidth = 2; g.beginPath(); g.moveTo(ix, ly); g.lineTo(ix + iw, ly); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      g.fillStyle = lc; g.beginPath(); g.arc(ix + step * (ks.length - .5), ly, 9, 0, 7); g.fill();
    }
    // statistik 24 jam
    const st = [[en ? "24h high" : "Tertinggi 24j", o.hi], [en ? "24h low" : "Terendah 24j", o.lo], [en ? "24h volume" : "Volume 24j", o.vol]];
    const sw = (W - 152 - 40) / 3;
    st.forEach((s, i) => { const x = 76 + i * (sw + 20), y = 940; g.fillStyle = "rgba(255,255,255,.05)"; rr(g, x, y, sw, 112, 24); g.fill();
      g.fillStyle = "rgba(255,255,255,.5)"; g.font = F(600, 22); g.fillText(s[0], x + 24, y + 42); g.fillStyle = "#fff"; g.font = F(800, 34); g.fillText(s[1] || "–", x + 24, y + 88); });
    // transaksi terakhir sebagai chip
    let x = 76; const y = 1104; g.fillStyle = "rgba(255,255,255,.5)"; g.font = F(600, 22); g.fillText(en ? "LATEST TRADES · BIGGEST SOL/USDC POOL" : "TRANSAKSI TERAKHIR · POOL SOL/USDC TERBESAR", 76, y);
    (o.trades || []).slice(0, 3).forEach(t => { const b = t.ty === "b", txt = (b ? (en ? "Buy " : "Beli ") : (en ? "Sell " : "Jual ")) + A.fmt(+t.to, 2) + " SOL";
      g.font = F(700, 26); const w = g.measureText(txt).width + 40; if (x + w > W - 76) return; g.fillStyle = (b ? UP : DN) + "22"; rr(g, x, y + 20, w, 54, 27); g.fill();
      g.fillStyle = b ? UP : DN; g.fillText(txt, x + 20, y + 56); x += w + 14; });
    foot(g); out(cv, o.text, "pulsar-sol.png");
  };

  /* ---------- Radar: papan peringkat momentum ---------- */
  A.shareRadarCard = async o => {
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"), en = A.lang === "en";
    await base(g, en ? "MEME RADAR" : "RADAR MEME");
    g.fillStyle = "#fff"; g.font = F(900, 68); g.fillText(en ? "Top momentum" : "Momentum teratas", 76, 272);
    g.fillStyle = "rgba(255,255,255,.55)"; g.font = F(500, 28); g.fillText(en ? "Solana memecoin pools, scored every minute" : "Pool memecoin Solana, dinilai tiap menit", 76, 318);
    // ringkasan denyut pasar
    const S = [[en ? "Buyers 1h" : "Pembeli 1j", Math.round(o.buy * 100) + "%", o.buy >= .5 ? UP : DN], [en ? "Volume 1h" : "Volume 1j", o.vol, "#fff"], [en ? "Hot / Warning" : "Panas / Waspada", o.hot + " / " + o.risky, "#fff"]];
    const sw = (W - 152 - 40) / 3;
    S.forEach((s, i) => { const x = 76 + i * (sw + 20), y = 356; g.fillStyle = "rgba(255,255,255,.05)"; rr(g, x, y, sw, 112, 24); g.fill();
      g.fillStyle = "rgba(255,255,255,.5)"; g.font = F(600, 22); g.fillText(s[0], x + 24, y + 42); g.fillStyle = s[2]; g.font = F(800, 36); g.fillText(s[1], x + 24, y + 90); });
    // papan peringkat
    const COL = [V1, C1, G1, "#ffb547", "#ff7ab8"];
    (o.top || []).slice(0, 5).forEach((p, i) => {
      const y = 500 + i * 132, x = 76, w = W - 152;
      const bg = g.createLinearGradient(x, 0, x + w, 0); bg.addColorStop(0, i === 0 ? "rgba(153,69,255,.22)" : "rgba(255,255,255,.05)"); bg.addColorStop(1, "rgba(255,255,255,.03)");
      g.fillStyle = bg; rr(g, x, y, w, 114, 28); g.fill(); if (i === 0) { g.strokeStyle = "rgba(153,69,255,.6)"; g.lineWidth = 2; rr(g, x, y, w, 114, 28); g.stroke(); }
      // peringkat
      g.fillStyle = "rgba(255,255,255,.35)"; g.font = F(900, 40); g.fillText(String(i + 1), x + 26, y + 72);
      // avatar huruf
      const ax = x + 104, ay = y + 57, q = g.createLinearGradient(ax - 34, ay - 34, ax + 34, ay + 34); q.addColorStop(0, COL[i % 5]); q.addColorStop(1, "#1b1b28");
      g.fillStyle = q; g.beginPath(); g.arc(ax, ay, 34, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = F(800, 22); g.textAlign = "center"; g.fillText((p.sym || "?").slice(0, 3).toUpperCase(), ax, ay + 8); g.textAlign = "left";
      // nama + alasan
      g.fillStyle = "#fff"; g.font = F(800, 34); const nm = "$" + (p.sym || "?").slice(0, 12); g.fillText(nm, x + 158, y + 50);
      g.fillStyle = "rgba(255,255,255,.5)"; g.font = F(500, 22); { const maxW = w - 158 - 150 - 200; let t = p.why || ""; while (t && g.measureText(t).width > maxW) t = t.slice(0, -2); if (t !== (p.why || "")) t = t.replace(/[\s·(]+$/, "") + "…"; g.fillText(t, x + 158, y + 86); }
      // perubahan 1 jam
      const ch = p.ch, up = (ch || 0) >= 0; if (ch != null) { g.font = F(800, 28); const t = (up ? "+" : "") + ch.toFixed(1) + "% 1h", tw = g.measureText(t).width + 32;
        g.fillStyle = (up ? UP : DN) + "26"; rr(g, x + w - 150 - tw - 14, y + 31, tw, 52, 26); g.fill(); g.fillStyle = up ? UP : DN; g.fillText(t, x + w - 150 - tw + 2, y + 67); }
      // cincin skor momentum
      const rx = x + w - 72, ry = y + 57; g.lineWidth = 9; g.strokeStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.arc(rx, ry, 38, 0, 7); g.stroke();
      const rg = g.createLinearGradient(rx - 40, 0, rx + 40, 0); rg.addColorStop(0, V1); rg.addColorStop(1, G1); g.strokeStyle = rg; g.lineCap = "round";
      g.beginPath(); g.arc(rx, ry, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, (p.mom || 0) / 100)); g.stroke(); g.lineCap = "butt";
      g.fillStyle = "#fff"; g.font = F(800, 28); g.textAlign = "center"; g.fillText(String(Math.round(p.mom || 0)), rx, ry + 10); g.textAlign = "left";
    });
    foot(g); out(cv, o.text, "pulsar-radar.png");
  };

  /* ---------- Kartu keamanan token ---------- */
  A.shareRiskCard = async r => {
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"), en = A.lang === "en";
    await base(g, en ? "TOKEN SAFETY CHECK" : "CEK KEAMANAN TOKEN");
    const col = A.riskColor(r.level), unk = r.level === "unk";
    g.fillStyle = "#fff"; g.font = F(900, 64); g.fillText(r.sym ? "$" + String(r.sym).slice(0, 14) : "Token", 76, 270);
    g.fillStyle = "rgba(255,255,255,.5)"; g.font = F(500, 24); g.fillText((r.name ? String(r.name).slice(0, 30) + " · " : "") + r.mint.slice(0, 6) + "…" + r.mint.slice(-6), 76, 312);
    // gauge setengah lingkaran
    const cx = 300, cy = 600, R0 = 190; g.lineCap = "round"; g.lineWidth = 34; g.strokeStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.arc(cx, cy, R0, Math.PI, 0); g.stroke();
    if (!unk) { g.strokeStyle = col; g.beginPath(); g.arc(cx, cy, R0, Math.PI, Math.PI + Math.PI * Math.min(1, r.score / 100)); g.stroke(); }
    g.lineCap = "butt"; g.textAlign = "center"; g.fillStyle = col; g.font = F(900, 110); g.fillText(unk ? "?" : String(r.score), cx, cy - 20);
    g.fillStyle = "rgba(255,255,255,.5)"; g.font = F(600, 26); g.fillText("/100", cx, cy + 24); g.textAlign = "left";
    g.fillStyle = "rgba(255,255,255,.55)"; g.font = F(600, 26); g.fillText(en ? "Pulsar risk" : "Risiko Pulsar", 560, 470);
    g.fillStyle = col; g.font = F(900, 64); g.fillText(A.riskLabel(r.level, en), 560, 545);
    g.fillStyle = "rgba(255,255,255,.55)"; g.font = F(500, 26); g.fillText((en ? "Data coverage " : "Kelengkapan data ") + Math.round(r.coverage * 100) + "%", 560, 595);
    if (r.issuer) { g.fillStyle = A.riskColor("mid"); g.font = F(600, 22); g.fillText((en ? "Regulated issuer: " : "Penerbit teregulasi: ") + r.issuer, 560, 635); }
    // temuan utama
    const ic = { ok: ["✓", A.riskColor("low")], mid: ["!", A.riskColor("mid")], bad: ["×", A.riskColor("high")], crit: ["×", A.riskColor("crit")], unk: ["?", A.riskColor("unk")] };
    const order = { crit: 0, bad: 1, mid: 2, unk: 3, ok: 4 };
    const fs = r.findings.slice().sort((a, b) => order[a.state] - order[b.state]).slice(0, 6);
    fs.forEach((f, i) => { const y = 690 + i * 78; g.fillStyle = "rgba(255,255,255,.045)"; rr(g, 76, y, W - 152, 64, 20); g.fill();
      const c = ic[f.state] || ic.unk; g.fillStyle = c[1] + "33"; g.beginPath(); g.arc(116, y + 32, 20, 0, 7); g.fill(); g.fillStyle = c[1]; g.font = F(900, 26); g.textAlign = "center"; g.fillText(c[0], 116, y + 41); g.textAlign = "left";
      g.fillStyle = "#fff"; g.font = F(600, 27); let t = f.title; while (g.measureText(t).width > W - 152 - 200) t = t.slice(0, -2); g.fillText(t === f.title ? t : t + "…", 152, y + 42);
      if (f.pts) { g.textAlign = "right"; g.fillStyle = c[1]; g.font = F(800, 26); g.fillText("+" + f.pts, W - 100, y + 42); g.textAlign = "left"; } });
    foot(g); out(cv, (en ? "Token safety check · " : "Cek keamanan token · ") + "https://pulsar-solana.pages.dev/?check=" + r.mint, "pulsar-check.png");
  };
})();
