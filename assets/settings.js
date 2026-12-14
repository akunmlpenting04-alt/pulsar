/* Pengaturan: pembaruan aplikasi (dari server Pulsar di Cloudflare, jalan walau laptop mati), bahasa, tema, notifikasi, status sumber data. */
(function () {
  "use strict";
  const A = window.APP, { $, E, LS, J, I } = A;
  const SITE = "https://pulsar-solana.pages.dev";
  const curCode = () => { try { return A.B && A.B.appVersionCode ? A.B.appVersionCode() : 0; } catch (e) { return 0; } };
  const curName = () => { try { return A.B && A.B.appVersionName ? A.B.appVersionName() : "web"; } catch (e) { return ""; } };
  const en = () => A.lang === "en";

  /* ---------- pembaruan ---------- */
  A.upd = null;
  A.checkUpdate = async () => { try { const v = await J(SITE + "/apk/version.json?t=" + Date.now()); A.upd = v; if (A.B && v.code > curCode()) { const b = $("#updBox"); if (b) b.innerHTML = A.updCard(); } return v; } catch (e) { return null; } };
  A.updCard = () => { const v = A.upd; if (!A.B || !v || !(v.code > curCode())) return "";
    return `<div class="g card rise upc"><div style="display:flex;align-items:center;gap:12px">${A.aiMark ? `<img src="logo-mark.svg" style="width:40px;height:40px">` : ""}<div style="flex:1"><b>Pulsar ${E(v.name)} ${en() ? "is ready" : "sudah ada"}</b><small class="mut" style="display:block">${E((en() ? v.notes_en : v.notes) || "")}</small></div></div>
      <button class="btn press" style="width:100%;margin-top:10px" data-act="updGo" id="updBtn">${I("dl")} ${en() ? "Update now" : "Perbarui sekarang"}</button></div>`; };
  A.acts.updGo = () => { if (!A.B || !A.B.update || !A.upd) return; const b = $("#updBtn"); if (b) b.disabled = true; A.B.update(SITE + "/apk/" + A.upd.file); };
  A.onUpd = pc => { const b = $("#updBtn"), sb = $("#setUpdBtn"), t = pc === -2 ? (en() ? "Download failed — try again" : "Gagal mengunduh — coba lagi") : pc === 101 ? (en() ? "Opening installer…" : "Membuka layar pasang…") : (en() ? "Downloading " : "Mengunduh ") + (pc >= 0 ? pc + "%" : "…");
    [b, sb].forEach(x => { if (x) { x.textContent = t; x.disabled = pc >= 0 && pc < 101; } }); };

  /* ---------- status sumber data ---------- */
  const SRC = [
    ["CoinGecko API · harga & pasar", () => J(A.CG + "/coins/markets?vs_currency=usd&ids=solana")],
    ["CoinGecko API · onchain (Radar)", () => J(A.CG + "/onchain/networks/solana/trending_pools?include=base_token&duration=1h")],
    ["Server Pulsar · rekam jejak Radar", () => J(A.CG + "/radar-track")],
    ["Server Pulsar · berita", () => J(A.CG + "/news")],
    ["Solana RPC", () => A.rpc("getEpochInfo")],
    ["DEX Screener", () => J("https://api.dexscreener.com/token-boosts/top/v1")],
    ["RugCheck", () => J("https://api.rugcheck.xyz/v1/tokens/So11111111111111111111111111111111111111112/report/summary")],
    ["DefiLlama", () => J("https://api.llama.fi/v2/historicalChainTvl/Solana", { filter: "tvl" })]
  ];
  A.acts.srcTest = async () => {
    const box = $("#srcList"); if (!box) return;
    box.innerHTML = SRC.map((s, i) => `<div class="chk"><div class="ic mid" id="si${i}">${I("ref")}</div><div><b>${s[0]}</b><small id="sm${i}">…</small></div></div>`).join("");
    SRC.forEach(async (s, i) => { const t0 = performance.now(); try { await s[1](); $("#si" + i).className = "ic ok"; $("#si" + i).innerHTML = I("ok"); $("#sm" + i).textContent = Math.round(performance.now() - t0) + " ms"; }
      catch (e) { $("#si" + i).className = "ic bad"; $("#si" + i).innerHTML = I("x"); $("#sm" + i).textContent = e.message || "—"; } });
  };
  A.newsOn = () => (A.B ? A.B.getStr("newsAlert") : LS.get("newsAlert", "1")) !== "0";
  A.acts.settings = () => {
    const app = !!A.B, v = A.upd, newer = app && v && v.code > curCode();
    A.sheet(`<div class="sec" style="margin-top:4px"><b>${en() ? "Settings" : "Pengaturan"}</b></div>
      <div class="g soft card setv"><img src="logo-mark.svg" alt=""><div style="flex:1"><b>Pulsar ${E(curName())}</b><small class="mut" style="display:block">${newer ? (en() ? "Version " : "Versi ") + E(v.name) + (en() ? " available" : " tersedia") : app ? (en() ? "Up to date" : "Versi terbaru") : (en() ? "Web version" : "Versi web")}</small></div>
        ${app ? `<button class="btn ${newer ? "" : "ghost"} press" id="setUpdBtn" data-act="${newer ? "updGo" : "updCheck"}">${newer ? (en() ? "Update" : "Perbarui") : (en() ? "Check" : "Cek")}</button>` : `<button class="btn press" data-open="${SITE}/apk/${v ? E(v.file) : "Pulsar.apk"}">${I("dl")} APK</button>`}</div>
      <div class="sec"><b>${en() ? "Language" : "Bahasa"}</b></div>${A.seg("lang", [["id", "Indonesia"], ["en", "English"]], A.lang)}
      <div class="sec"><b>${en() ? "Appearance" : "Tampilan"}</b></div>${A.seg("mode", [["dark", en() ? "Dark" : "Gelap"], ["light", en() ? "Light" : "Terang"], ["auto", en() ? "System" : "Ikuti HP"]], A.mode)}
      <div class="sec"><b>${en() ? "Notifications" : "Notifikasi"}</b></div>
      <div class="g soft"><div class="tgl press" data-act="newsTgl"><div><b>${en() ? "Solana news" : "Berita Solana"}</b></div><i class="sw ${A.newsOn() ? "on" : ""}" id="newsSw"></i></div>
        <div class="tgl press" data-act="srcTgl"><div><b>${en() ? "Show data sources" : "Tampilkan sumber data"}</b></div><i class="sw ${LS.get("showSrc", false) ? "on" : ""}" id="srcSw"></i></div></div>
      <details class="meth srcd" id="srcD"><summary>${en() ? "Data source status" : "Status sumber data"}</summary><div class="g soft" id="srcList" style="margin-top:8px"></div></details>`);
    A.segFix($("#sheet"));
    const d = $("#srcD"); if (d) d.addEventListener("toggle", () => { if (d.open) A.acts.srcTest(); });
  };
  A.acts.updCheck = async () => { const b = $("#setUpdBtn"); if (b) b.textContent = "…"; const v = await A.checkUpdate();
    if (b) { if (v && v.code > curCode()) { b.textContent = en() ? "Update" : "Perbarui"; b.dataset.act = "updGo"; b.classList.remove("ghost"); } else b.textContent = en() ? "Up to date" : "Sudah terbaru"; } };
  A.acts.newsTgl = () => { const v = A.newsOn() ? "0" : "1"; if (A.B) { A.B.setStr("newsAlert", v); if (v === "1" && A.B.askNotif) A.B.askNotif(); } else LS.set("newsAlert", v); const s = $("#newsSw"); if (s) s.classList.toggle("on", v === "1"); };
  A.acts.srcTgl = () => { const v = !LS.get("showSrc", false); LS.set("showSrc", v); document.documentElement.classList.toggle("showsrc", v); const s = $("#srcSw"); if (s) s.classList.toggle("on", v); };
  document.documentElement.classList.toggle("showsrc", LS.get("showSrc", false));
  A.onSeg.lang = v => { if (v !== A.lang) A.setLang(v); };
  A.onSeg.mode = v => { A.setMode(v); };
  setTimeout(A.checkUpdate, 2500);
})();
