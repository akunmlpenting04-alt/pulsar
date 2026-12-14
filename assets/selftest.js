/* Uji mandiri Pulsar: buka setiap menu, periksa SETIAP tombol punya fungsi, klik tombol yang aman, catat error.
   Dijalankan lewat pulsar://go/selftest atau ?selftest=1 — tidak aktif dalam pemakaian biasa. */
(function () {
  const A = window.APP; A.LSg = (k, d) => A.LS.get(k, d); A.LSs = (k, v) => A.LS.set(k, v); const
    $$ = (s, r) => Array.from((r || document).querySelectorAll(s)), sleep = ms => new Promise(r => setTimeout(r, ms));
  // HANYA tombol yang tidak mengubah data/pengaturan yang ditekan; sisanya cukup dipastikan punya fungsi
  const SAFE = ["cSort", "cLiq", "cFind", "cReload", "tFull", "gOpen", "gRescan", "kGo", "kAsk", "aiOpen", "ecoAsk", "nTag", "newsMore", "alarmSol", "alarms", "rReload", "settings", "updCheck", "srcTest", "wRef", "fRe", "fx", "gAsk"];
  function log(t) { console.log("PULSAR-TEST " + t); try { A.B && A.B.tlog && A.B.tlog(t); } catch (e) {} (A.testLog = A.testLog || []).push(t); }
  function kind(el) {
    if (el.closest("[data-tab]")) return ["tab", el.closest("[data-tab]").dataset.tab];
    const sv = el.closest("[data-segv]"); if (sv) { const s = sv.closest(".seg"); return ["seg", (s && s.dataset.seg) + "=" + sv.dataset.segv, s && A.onSeg[s.dataset.seg] ? 1 : 0]; }
    if (el.closest("[data-copy]")) return ["copy", el.closest("[data-copy]").dataset.copy ? 1 : 0];
    if (el.closest("[data-open]")) return ["open", el.closest("[data-open]").dataset.open];
    const ac = el.closest("[data-act]"); if (ac) return ["act", ac.dataset.act, A.acts[ac.dataset.act] ? 1 : 0];
    if (el.closest("[data-tok]")) return ["tok", el.closest("[data-tok]").dataset.tok];
    if (el.tagName === "SUMMARY" || el.closest("summary")) return ["details", 1];
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "A" && el.href) return ["input", 1];
    if (el.onclick || el._h || el.id) return ["own", el.id || "onclick"];
    return ["none"];
  }
  const label = el => (el.getAttribute("aria-label") || el.textContent || el.className || "").replace(/\s+/g, " ").trim().slice(0, 40);
  let errs = []; window.addEventListener("error", e => errs.push(String(e.message))); window.addEventListener("unhandledrejection", e => errs.push("reject: " + (e.reason && e.reason.message || e.reason)));
  async function scan(where) {
    const els = $$("button, .press, [data-act], [data-tab], summary, .chip").filter(e => e.offsetParent !== null && !e.closest("#nav-skip"));
    const seen = new Set(); let bad = 0, n = 0;
    for (const el of els) {
      const k = kind(el), key = k.join(":"); if (seen.has(key) && k[0] !== "none") continue; seen.add(key); n++;
      if (k[0] === "none") { bad++; log(`MATI [${where}] "${label(el)}"`); continue; }
      if ((k[0] === "act" || k[0] === "seg") && k[2] === 0) { bad++; log(`TANPA-FUNGSI [${where}] "${label(el)}" ${k[1]}`); continue; }
      if (k[0] === "open" && !/^https?:\/\//.test(k[1] || "")) { bad++; log(`LINK-RUSAK [${where}] "${label(el)}" ${k[1]}`); continue; }
      if (k[0] === "act" && SAFE.includes(k[1])) {
        errs = []; const tab = A.tab;
        try { await A.acts[k[1]](el, { target: el, preventDefault() {}, stopPropagation() {} }); } catch (e) { errs.push(String(e && e.message || e)); }
        await sleep(900);
        if (errs.length) { bad++; log(`ERROR [${where}] ${k[1]} "${label(el)}": ${errs.join(" | ").slice(0, 160)}`); }
        A.closeSheet && A.closeSheet(); if (A.tab !== tab) { A.go(tab); await sleep(600); }
      }
    }
    log(`OK [${where}] ${n} tombol diperiksa, ${bad} masalah`); return bad;
  }
  A.selfTest = async () => {
    const snap = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); snap[k] = localStorage.getItem(k); }
    log("MULAI versi " + (A.B && A.B.version ? A.B.version() : "web")); let total = 0;
    for (const t of ["home", "coins", "check", "wallet", "radar", "fund"]) { A.go(t); await sleep(t === "home" ? 6000 : 7000); total += await scan(t); const p = document.querySelector(".page.on"); if (p) { p.scrollTop = 0; } }
    A.go("home"); await sleep(800); A.acts.settings(); await sleep(1500); total += await scan("pengaturan"); A.closeSheet();
    A.acts.aiOpen && A.acts.aiOpen(); await sleep(1500); total += await scan("ai"); A.closeSheet();
    const tk = document.querySelector("[data-tok]"); A.go("coins"); await sleep(2500); const r = document.querySelector(".page.on [data-tok]"); if (r) { A.openToken(r.dataset.tok, r.dataset.pool); await sleep(5000); total += await scan("lembar-token"); A.closeSheet(); }
    log("SELESAI total masalah: " + total);
    // kembalikan semua data & pengaturan persis seperti sebelum uji
    const keep = A.testLog.slice(); localStorage.clear(); Object.keys(snap).forEach(k => localStorage.setItem(k, snap[k])); A.testLog = keep;
    setTimeout(() => location.reload(), 1500); return keep;
  };
  if (/[?&]selftest=1/.test(location.search)) setTimeout(A.selfTest, 4000);
})();
