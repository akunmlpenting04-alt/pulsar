/* Connect Phantom (HANYA baca alamat). Pulsar tidak pernah meminta transaksi; versi web hanya meminta tanda tangan PESAN untuk bukti kepemilikan.
   Alur resmi Phantom deeplink: kunci X25519 sementara -> Phantom -> balik ke pulsar://phantom/connect
   -> data terenkripsi dibuka dengan nacl.box -> dapat public_key (alamat dompet). */
(function () {
  "use strict";
  const A = window.APP, { $, LS, E, short, I } = A;
  const AL = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const b58e = b => { let d = [], s = ""; for (const x of b) { let c = x; for (let j = 0; j < d.length; j++) { c += d[j] << 8; d[j] = c % 58; c = (c / 58) | 0; } while (c) { d.push(c % 58); c = (c / 58) | 0; } }
    for (const x of b) { if (x) break; s += "1"; } return s + d.reverse().map(i => AL[i]).join(""); };
  const b58d = s => { const b = []; for (const ch of s) { let c = AL.indexOf(ch); if (c < 0) throw new Error("base58"); for (let j = 0; j < b.length; j++) { c += b[j] * 58; b[j] = c & 255; c >>= 8; } while (c) { b.push(c & 255); c >>= 8; } }
    for (const ch of s) { if (ch !== "1") break; b.push(0); } return new Uint8Array(b.reverse()); };
  const RED = "pulsar://phantom/connect";

  A.acts.phConnect = () => {
    if (!window.nacl) { A.toast("Gagal memuat modul enkripsi"); return; }
    const kp = nacl.box.keyPair(); LS.set("phSec", b58e(kp.secretKey));
    const u = "https://phantom.com/ul/v1/connect?" + new URLSearchParams({ app_url: "pulsar://phantom", dapp_encryption_public_key: b58e(kp.publicKey), redirect_link: RED, cluster: "mainnet-beta" });
    if (A.B && A.B.openUrl) A.B.openUrl(u); else location.href = u;
  };
  A.acts.phOff = () => { LS.set("phAddr", null); A.toast(A.lang === "en" ? "Phantom disconnected (only forgotten in Pulsar)" : "Phantom diputus (hanya dilupakan di Pulsar)"); A.mods.wallet.reshell(); };

  A.onLink = url => {
    // pintasan pulsar://go/<menu>?q=... : buka menu langsung (dipakai widget, notifikasi & tes otomatis)
    if (url.indexOf("pulsar://go/") === 0) {
      const u = new URL(url.replace("pulsar://", "https://x/")), tab = u.pathname.split("/")[2] || "home", q = u.searchParams.get("q");
      if (tab === "selftest") { setTimeout(() => A.selfTest && A.selfTest(), 1500); return; }
      if (tab === "share") { A.go("home"); setTimeout(() => A.acts.shareSol && A.acts.shareSol(), 2500); return; }
      if (tab === "settings") { A.go("home"); setTimeout(() => A.acts.settings && A.acts.settings(), 200); return; }
      if (tab === "ai") { A.go("home"); A.acts.aiOpen(); if (q) setTimeout(() => A.acts.aiAsk({ dataset: { q } }), 300); return; }
      A.go(tab);
      if (tab === "check" && q) setTimeout(() => { const i = $("#kQ"); if (i) { i.value = q; A.acts.kGo(); } }, 300);
      if (tab === "wallet" && q && A.isAddr(q)) setTimeout(() => { const W = A.mods.wallet; if (!W) return; if (W.list.some(w => w.a === q)) A.acts.wPick({ dataset: { a: q } }); else { const i = $("#wQ"); if (i) { i.value = q; A.acts.wAdd(); } } }, 500);
      return;
    }
    try {
      const q = new URL(url.replace("pulsar://", "https://x/")).searchParams;
      if (q.get("errorCode")) { A.toast((A.lang === "en" ? "Phantom: " : "Phantom: ") + (q.get("errorMessage") || q.get("errorCode"))); return; }
      const sec = LS.get("phSec", null); if (!sec) throw new Error("no key");
      const shared = nacl.box.before(b58d(q.get("phantom_encryption_public_key")), b58d(sec));
      const raw = nacl.box.open.after(b58d(q.get("data")), b58d(q.get("nonce")), shared); if (!raw) throw new Error("decrypt");
      const d = JSON.parse(new TextDecoder().decode(raw)), pk = d.public_key; LS.set("phSec", null);
      if (!A.isAddr(pk)) throw new Error("addr");
      LS.set("phAddr", pk); LS.set("mwaWallet", "Phantom"); A.mods.wallet.addMine(pk, "Phantom");
      A.toast(A.lang === "en" ? "Phantom connected: " + short(pk) : "Phantom terhubung: " + short(pk));
    } catch (e) { A.toast(A.lang === "en" ? "Could not read the Phantom answer" : "Jawaban Phantom tidak bisa dibaca"); }
  };
  A.phCard = () => {
    const pk = LS.get("phAddr", null), w = LS.get("mwaWallet", "Phantom");
    return pk ? `<div class="g card rise phc"><div class="phl">${I("wallet")}</div><div style="flex:1;min-width:0"><b>Dompet saya · ${E(w)}${(LS.get("walletProof", null) || {}).pk === pk ? ` <span class="tag">✓ ${A.lang === "en" ? "signed" : "ditandatangani"}</span>` : ""}</b><small class="addr">${E(short(pk))}</small></div><button class="chip press" data-act="phOff">Putuskan</button></div>`
      : `<div class="g card rise phc" style="flex-wrap:wrap"><div class="phl">${I("wallet")}</div><div style="flex:1;min-width:0"><b>${A.lang === "en" ? "Connect wallet" : "Hubungkan dompet"}</b><small>${A.lang === "en" ? "Read-only" : "Hanya baca"}</small></div>
        ${A.B ? `<button class="btn press" style="width:100%" data-act="phConnect">Phantom</button>` : `<div style="display:flex;gap:8px;width:100%"><button class="btn press" style="flex:1" data-act="webWallet">${A.lang === "en" ? "Connect & verify wallet" : "Hubungkan & verifikasi dompet"}</button></div>`}</div>`;
  };
  /* Versi web (browser desktop/HP dengan dompet ekstensi): connect + tanda tangan PESAN (bukan transaksi)
     untuk membuktikan dompet ini milikmu. Tanda tangan dicek langsung di perangkat dengan ed25519. */
  const injected = () => !A.B && ((window.phantom && window.phantom.solana) || (window.solflare && window.solflare.isSolflare && window.solflare) || (window.backpack && window.backpack.solana) || window.solana || null);
  A.acts.webWallet = async () => {
    const p = injected(), en = A.lang === "en";
    if (!p) { A.toast(en ? "No Solana wallet extension found (Phantom, Solflare, Backpack)" : "Tidak ada ekstensi dompet Solana (Phantom, Solflare, Backpack)"); return; }
    try {
      const r = await p.connect(); const pk = (r && r.publicKey ? r.publicKey : p.publicKey).toString();
      if (!A.isAddr(pk)) throw new Error("addr");
      const nonce = b58e(nacl.randomBytes(12)), msg = `Pulsar: verify I own ${pk}\nNonce: ${nonce}\nTime: ${new Date().toISOString()}\nThis signature does not move funds.`;
      const sg = await p.signMessage(new TextEncoder().encode(msg), "utf8"), sig = sg && sg.signature ? sg.signature : sg;
      const ok = nacl.sign.detached.verify(new TextEncoder().encode(msg), new Uint8Array(sig), b58d(pk));
      const nm = p.isPhantom ? "Phantom" : p.isSolflare ? "Solflare" : p.isBackpack ? "Backpack" : "Wallet";
      LS.set("phAddr", pk); LS.set("mwaWallet", nm); LS.set("walletProof", ok ? { pk, at: Date.now(), sig: b58e(new Uint8Array(sig)) } : null);
      A.toast(ok ? (en ? "Ownership verified by signature" : "Kepemilikan terverifikasi lewat tanda tangan") : (en ? "Signature did not verify" : "Tanda tangan tidak valid"));
      A.mods.wallet.addMine(pk, nm);
    } catch (e) { A.toast((en ? "Wallet: " : "Dompet: ") + (e && e.message ? e.message : "dibatalkan")); }
  };
  A.acts.mwaGo = () => A.mwaConnect && A.mwaConnect();
  // link yang datang saat aplikasi baru dibuka
  setTimeout(() => { try { const l = A.B && A.B.pendingLink && A.B.pendingLink(); if (l) A.onLink(l); } catch (e) {} }, 600);
  // versi web: link yang bisa dibagikan, mis. ?check=<mint>, ?wallet=<alamat atau nama.sol>, ?ai=<pertanyaan>
  if (!A.B) setTimeout(() => { try { const q = new URLSearchParams(location.search);
    if (q.get("check")) A.onLink("pulsar://go/check?q=" + encodeURIComponent(q.get("check")));
    else if (q.get("wallet")) { const w = q.get("wallet"); A.go("wallet"); setTimeout(() => { const i = $("#wQ"); if (i) { i.value = w; A.acts.wAdd(); } }, 500); }
    else if (q.get("ai")) A.onLink("pulsar://go/ai?q=" + encodeURIComponent(q.get("ai")));
    else if (q.get("tab")) A.onLink("pulsar://go/" + encodeURIComponent(q.get("tab")));
  } catch (e) {} }, 900);
})();
