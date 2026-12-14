/* Solana Mobile Wallet Adapter (MWA) — hanya "authorize" untuk membaca alamat dompet.
   Pulsar TIDAK pernah memanggil sign_transactions / sign_and_send / sign_messages.
   Protokol: association key P-256 -> intent solana-wallet:/v1/associate/local -> WebSocket ke dompet di localhost
   -> HELLO (ECDH P-256 + tanda tangan ECDSA) -> kunci sesi HKDF-SHA256 -> pesan JSON-RPC terenkripsi AES-128-GCM. */
(function () {
  "use strict";
  const A = window.APP, { LS } = A, S = crypto.subtle;
  const b64u = b => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const fromB64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; a.forEach(x => { o.set(x, i); i += x.length; }); return o; };
  const u32 = n => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function connect(port, ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const ws = await new Promise(res => {
        let w; try { w = new WebSocket("ws://localhost:" + port + "/solana-wallet", ["com.solana.mobilewalletadapter.v1"]); } catch (e) { return res(null); }
        w.binaryType = "arraybuffer"; const t = setTimeout(() => { try { w.close(); } catch (e) {} res(null); }, 1500);
        w.onopen = () => { clearTimeout(t); res(w); }; w.onerror = () => { clearTimeout(t); res(null); };
      });
      if (ws) return ws; await sleep(300);
    }
    throw new Error("timeout");
  }
  const next = ws => new Promise((res, rej) => { ws.onmessage = e => res(new Uint8Array(e.data)); ws.onclose = () => rej(new Error("closed")); });

  const log = m => { try { A.B && A.B.log && A.B.log(m); } catch (e) {} };
  A.mwaConnect = async () => {
    const en = A.lang === "en";
    try { await run(en); } catch (e) { log("fatal " + (e && e.message)); A.toast((en ? "Wallet adapter error: " : "Wallet adapter gagal: ") + (e && e.message || e)); }
  };
  async function run(en) {
    log("start subtle=" + !!(window.crypto && crypto.subtle) + " secure=" + window.isSecureContext);
    if (!A.B || !A.B.openWallet) { A.toast(en ? "Only in the Android app" : "Hanya di aplikasi Android"); return; }
    if (!(window.crypto && crypto.subtle)) throw new Error("WebCrypto tidak tersedia");
    const assoc = await S.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
    const Qa = new Uint8Array(await S.exportKey("raw", assoc.publicKey));
    const port = 49152 + Math.floor(Math.random() * 16000);
    const uri = "solana-wallet:/v1/associate/local?association=" + b64u(Qa) + "&port=" + port + "&v=v1";
    log("open " + uri.slice(0, 60));
    if (!A.B.openWallet(uri)) { A.toast(en ? "No Solana wallet app found (install Phantom or Solflare)" : "Belum ada dompet Solana di HP (pasang Phantom atau Solflare)"); return; }
    let ws;
    try {
      ws = await connect(port, 20000).catch(() => { throw new Error(en ? "this wallet did not answer the Wallet Adapter request — try the Phantom button" : "dompet ini tidak menjawab Wallet Adapter — coba tombol Phantom"); }); log("ws open");
      const ecdh = await S.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
      const Qd = new Uint8Array(await S.exportKey("raw", ecdh.publicKey));
      const Sa = new Uint8Array(await S.sign({ name: "ECDSA", hash: "SHA-256" }, assoc.privateKey, Qd));
      ws.send(cat(Qd, Sa));
      const hello = await next(ws), Qw = hello.slice(0, 65); log("hello rsp " + hello.length);
      const wkey = await S.importKey("raw", Qw, { name: "ECDH", namedCurve: "P-256" }, false, []);
      const secret = await S.deriveBits({ name: "ECDH", public: wkey }, ecdh.privateKey, 256);
      const hk = await S.importKey("raw", secret, "HKDF", false, ["deriveKey"]);
      const key = await S.deriveKey({ name: "HKDF", hash: "SHA-256", salt: Qa, info: new Uint8Array(0) }, hk, { name: "AES-GCM", length: 128 }, false, ["encrypt", "decrypt"]);
      let seq = 0;
      const send = async obj => { seq++; const iv = crypto.getRandomValues(new Uint8Array(12)), sq = u32(seq);
        const ct = new Uint8Array(await S.encrypt({ name: "AES-GCM", iv, additionalData: sq, tagLength: 128 }, key, new TextEncoder().encode(JSON.stringify(obj)))); ws.send(cat(sq, iv, ct)); };
      const recv = async () => { const m = await next(ws), sq = m.slice(0, 4), iv = m.slice(4, 16), ct = m.slice(16);
        return JSON.parse(new TextDecoder().decode(await S.decrypt({ name: "AES-GCM", iv, additionalData: sq, tagLength: 128 }, key, ct))); };
      await send({ jsonrpc: "2.0", id: 1, method: "authorize", params: { identity: { name: "Pulsar", uri: "https://pulsar-solana.pages.dev", icon: "favicon.ico" }, chain: "solana:mainnet", cluster: "mainnet-beta" } });
      const r = await recv(); log("auth rsp " + JSON.stringify(r).slice(0, 200));
      if (r.error) throw new Error(r.error.message || "rejected");
      const acc = (r.result.accounts || [])[0], raw = acc ? acc.address : (r.result.addresses || [])[0];
      if (!raw) throw new Error("no account");
      const pk = window.SNS.b58e(fromB64(raw)), wallet = acc && acc.label ? acc.label : "Wallet";
      LS.set("phAddr", pk); LS.set("mwaWallet", wallet);
      A.mods.wallet.addMine(pk, wallet);
      A.toast((en ? "Connected: " : "Terhubung: ") + wallet + " · " + A.short(pk));
    } catch (e) {
      log("err " + (e && e.message));
      A.toast((en ? "Wallet connection cancelled or failed" : "Koneksi dompet dibatalkan atau gagal") + " (" + (e && e.message) + ")");
    } finally { try { ws && ws.close(); } catch (e) {} }
  }
})();
