/* Pulsar Intelligence: obrolan soal pasar Solana. Server mengambil data CoinGecko + Solana RPC TERBARU saat ditanya,
   model AI (lewat Vikey, kunci di server) hanya boleh memakai angka dari data itu, menyebut sumber, dan menulis tingkat ketidakpastian.
   Riwayat 3 tanya-jawab terakhir ikut dikirim supaya pertanyaan lanjutan nyambung. */
(function () {
  "use strict";
  const A = window.APP, { $, E, LS, I } = A;
  const PROXY = LS.get("cgProxy", "https://pulsar-api.bsvk-news-ai-cloud.workers.dev");
  const en = () => A.lang === "en";
  const Q = { id: ["Kenapa SOL naik/turun hari ini?", "Sektor Solana mana yang paling kuat 24 jam ini?", "Bandingkan JUP dan RAY minggu ini", "Apa itu otoritas mint dan kenapa berbahaya?"],
    en: ["Why is SOL moving today?", "Which Solana sector is strongest in the last 24h?", "Compare JUP and RAY this week", "What is mint authority and why does it matter?"] };
  let EXTRA = null, CHAT = [], BUSY = false;

  A.aiMark = s => `<span class="aim" style="--s:${s}px"><i class="aim-r"></i><img src="logo-mark.svg" alt=""><b class="aim-b"><svg viewBox="0 0 24 24"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z"/></svg></b></span>`;
  function ctx() {
    const W = A.mods.wallet, out = {}; if (EXTRA) out.focus = EXTRA;
    if (W && W.last) {
      const rc = LS.get("riskCache", {});
      out.wallet = { sol_usd: Math.round(W.last.solVal), tokens: W.last.rows.slice(0, 12).map(t => ({ sym: t.sym, usd: Math.round(t.val || 0), ch24: t.ch && t.ch.h24, risk: rc[t.addr] ? rc[t.addr].level + " " + rc[t.addr].score : "not scanned" })) };
    }
    const h = A.mods.home; if (h && h.px) out.sol_live = { price: h.px, ch24: h.ch };
    return Object.keys(out).length ? out : null;
  }
  // jawaban -> HTML rapi: baris "Alasan/Why", butir "•", label sumber [..] jadi chip kecil, "Ketidakpastian" jadi lencana
  const SRC = { user_context: ["Data aplikasimu", "Your app data"], "general knowledge": ["Pengetahuan umum", "General knowledge"], "pengetahuan umum": ["Pengetahuan umum", "General knowledge"] };
  function srcName(x) { const k = SRC[x.trim().toLowerCase()]; return k ? k[en() ? 1 : 0] : x.trim().replace(/_/g, " "); }
  function fmtAns(t) {
    return E(t).split(/\n+/).map(l => l.trim()).filter(Boolean).map(l => {
      l = l.replace(/\[([^\]]{2,90})\]/g, (m, x) => x.split(/\s*[;,]\s*/).filter(Boolean).map(srcName).filter((v, i, a) => a.indexOf(v) === i).map(v => `<span class="asrc">${v}</span>`).join(""));
      if (/^(alasan|why)\s*:/i.test(l)) return `<div class="ah">${l}</div>`;
      if (/^(ketidakpastian|uncertainty)\s*:/i.test(l)) { const lv = /tinggi|high/i.test(l) ? "hi" : /sedang|medium/i.test(l) ? "md" : "lo"; return `<div class="aunc ${lv}">${l}</div>`; }
      if (/^[•\-*]\s*/.test(l)) return `<div class="ab">${l.replace(/^[•\-*]\s*/, "")}</div>`;
      return `<p>${l}</p>`;
    }).join("");
  }
  function paint() {
    const box = $("#aiChat"); if (!box) return;
    box.innerHTML = CHAT.length ? CHAT.map((m, i) => m.r === "u" ? `<div class="am u"><div>${E(m.t)}</div></div>`
      : m.r === "w" ? `<div class="am a">${A.aiMark(30)}<div class="atyp"><i></i><i></i><i></i></div></div>`
      : m.r === "e" ? `<div class="am a">${A.aiMark(30)}<div class="aer">${E(m.t)}</div></div>`
      : `<div class="am a">${A.aiMark(30)}<div class="abub">${fmtAns(m.t)}<div class="afoot"><span>${E((m.src || []).length + (en() ? " live sources" : " sumber live"))} · ${new Date(m.ts).toLocaleTimeString(en() ? "en-US" : "id-ID", { hour: "2-digit", minute: "2-digit" })}</span><button class="press" data-act="aiCopy" data-i="${i}">${I("copy")}</button></div></div></div>`).join("")
      : `<div class="aempty">${A.aiMark(64)}<b>${en() ? "Ask anything about Solana" : "Tanya apa saja soal Solana"}</b><small>${en() ? "Live CoinGecko data · sources on every answer" : "Data CoinGecko live · sumber di setiap jawaban"}</small></div>`;
    const sg = $("#aiSug"); if (sg) sg.innerHTML = (BUSY ? [] : Q[en() ? "en" : "id"]).map(q => `<button class="chip press" data-act="aiAsk" data-q="${E(q)}">${E(q)}</button>`).join("");
    const sc = $("#sbody"); if (sc) sc.scrollTop = sc.scrollHeight;
  }
  A.acts.aiOpen = b => {
    if (b && b.dataset) EXTRA = null;
    A.sheet(`<div class="aihd">${A.aiMark(42)}<div style="flex:1"><b style="font-size:17px">Pulsar Intelligence</b><small class="mut" style="display:block;font-size:12px">${en() ? "Not financial advice" : "Bukan saran keuangan"}</small></div>${CHAT.length ? `<button class="ib press" data-act="aiClear" aria-label="clear">${I("ref")}</button>` : ""}</div>
      <div id="aiChat" class="achat"></div><div class="chips asug" id="aiSug"></div>
      <div class="ainp g soft"><input id="aiQ" maxlength="300" placeholder="${en() ? "Ask about the Solana market…" : "Tanya soal pasar Solana…"}"><button class="asend press" data-act="aiAsk" aria-label="send"><svg viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2.5-6.5z"/></svg></button></div>`);
    paint(); const q = $("#aiQ"); if (q) q.addEventListener("keydown", e => { if (e.key === "Enter") A.acts.aiAsk(); });
  };
  A.acts.aiClear = () => { CHAT = []; EXTRA = null; A.acts.aiOpen(); };
  A.acts.aiCopy = b => { const m = CHAT[+b.dataset.i]; if (!m) return; if (A.B && A.B.copy) A.B.copy(m.t); else navigator.clipboard && navigator.clipboard.writeText(m.t); A.toast(en() ? "Copied" : "Disalin"); };
  A.aiAbout = (q, extra) => { EXTRA = extra || null; A.acts.aiOpen(); setTimeout(() => A.acts.aiAsk({ dataset: { q } }), 200); };
  A.acts.aiAsk = async b => {
    if (BUSY) return; const inp = $("#aiQ"), q = ((b && b.dataset && b.dataset.q) || (inp && inp.value) || "").trim(); if (!q) return;
    if (inp) inp.value = ""; BUSY = true;
    const h = CHAT.filter(m => m.r === "a").slice(-3).map(m => ({ q: m.q, a: m.t }));
    CHAT.push({ r: "u", t: q }); CHAT.push({ r: "w" }); paint();
    let res;
    try {
      const r = await fetch(PROXY + "/ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q, lang: en() ? "en" : "id", ctx: ctx(), h }) });
      const j = await r.json().catch(() => ({}));
      res = r.ok && j.answer ? { r: "a", t: j.answer, q, src: j.sources, ts: j.ts } : { r: "e", t: r.status === 503 ? (en() ? "AI is not switched on on the server yet." : "AI belum diaktifkan di server.") : r.status === 429 ? (en() ? "Too many questions — wait a minute." : "Terlalu banyak pertanyaan — tunggu semenit.") : (en() ? "AI could not answer right now. Try again." : "AI belum bisa menjawab. Coba lagi.") };
    } catch (e) { res = { r: "e", t: en() ? "No connection." : "Tidak ada koneksi." }; }
    CHAT.pop(); CHAT.push(res); CHAT = CHAT.slice(-20); BUSY = false; paint();
  };
})();
