/* Bahasa: Indonesia (asli) atau English (bahasa Inggris dasar). Dipilih di Pengaturan.
   Cara kerja: semua teks di layar dibuat dalam Bahasa Indonesia; kalau English dipilih, teks diterjemahkan
   lewat kamus kata/kalimat + pola angka di bawah. */
(function () {
  "use strict";
  const A = window.APP, LS = A.LS || { get: (k, d) => { try { const v = localStorage.getItem("vs_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } } };
  try { const ql = new URLSearchParams(location.search).get("lang"); if (ql === "en" || ql === "id") LS.set("lang", ql); } catch (e) { }
  A.lang = LS.get("lang", A.B || /^id\b/i.test(navigator.language || "") ? "id" : "en") === "en" ? "en" : "id"; // aplikasi: Indonesia; web: ikut bahasa browser
  const EN = {
    "Beranda": "Home", "Koin Baru": "New Coins", "Cek Token": "Check Token", "Dompet": "Wallet", "Fundamental": "Basics", "Radar": "Radar",
    "Pengaturan": "Settings", "Tema": "Theme", "Bahasa": "Language", "Tampilan kaca": "Glass effect", "Otomatis": "Auto", "Penuh": "Full", "Ringan": "Light",
    "Cepat = kartu tanpa blur supaya HP lancar. Blur penuh = efek kaca di semua kartu (lebih berat).": "Fast = cards without blur, so the phone runs smoothly. Full blur = glass effect on every card (heavier).", "Cepat": "Fast", "Blur penuh": "Full blur",
    "Status sumber data": "Data source status", "Periksa ulang": "Check again", "Cek update": "Check for update", "Server update (online)": "Update server (online)",
    "Kalau ada yang \"Gagal\", berarti sumber itu sedang sibuk atau diblokir jaringanmu. Coba ganti Wi-Fi/data seluler. Kirim tangkapan layar ini kalau ingin diperbaiki.": "If something says \"Failed\", that source is busy or blocked by your network. Try another Wi-Fi or mobile data.",
    "Harga SOL (CoinGecko API)": "SOL price (CoinGecko API)", "Radar (CoinGecko API)": "Radar (CoinGecko API)", "Node Solana (jaringan & dompet)": "Solana node (network & wallets)",
    "DEX Screener (koin & harga token)": "DEX Screener (coins & token prices)", "GeckoTerminal (koin ramai & baru)": "GeckoTerminal (hot & new coins)", "RugCheck (cek keamanan)": "RugCheck (safety check)",
    "DefiLlama (TVL, DEX, fee)": "DefiLlama (TVL, DEX, fees)", "Memeriksa…": "Checking…",
    "Aplikasi sudah versi terbaru. Update diambil dari server online (Cloudflare), tetap jalan walau laptop mati.": "You have the latest version. Updates come from an online server (Cloudflare).",
    "SOL / USD · CoinGecko": "SOL / USD · CoinGecko", "Tertinggi 24j": "24h high", "Terendah": "Low", "Volume": "Volume", "1 mnt": "1 min", "5 mnt": "5 min", "15 mnt": "15 min", "1 jam": "1 hour", "4 jam": "4 hours", "Harian": "Daily", "Garis": "Line", "Candle": "Candle",
    "Alarm harga SOL": "SOL price alarm", "TPS jaringan": "Network TPS", "transaksi / detik": "transactions / second", "Epoch": "Epoch", "TVL DeFi": "DeFi TVL", "Volume DEX 24j": "DEX volume 24h",
    "Koin ramai sekarang": "Hot coins now", "Lihat semua": "See all", "Berita Solana": "Solana news", "Belum ada berita.": "No news yet.", "Memuat berita…": "Loading news…",
    "Live · Solana": "Live · Solana", "Live · data by CoinGecko": "Live · data by CoinGecko", "Terputus · mencoba lagi": "Offline · retrying", "Grafik gagal dimuat": "Chart failed to load", "Lebih banyak": "More", "Lebih sedikit": "Less",
    "Ramai": "Hot", "Baru": "New", "Naik 24j": "Top gainers 24h", "Promosi": "Promoted", "Pantauan": "Watchlist", "Semua": "All", "Terbaru": "Latest",
    "Pool paling ramai di Solana. Diperbarui tiap menit.": "The busiest pools on Solana. Updated every minute.",
    "Pool yang baru dibuat (banyak dari pump.fun). Sangat berisiko — selalu cek keamanan dulu.": "Newly created pools (many from pump.fun). Very risky — always check safety first.",
    "Token yang dibayar untuk dipromosikan di DEX Screener. Promosi bukan tanda aman.": "Tokens paid to be promoted on DEX Screener. Promoted does not mean safe.",
    "Token yang kamu pantau.": "Tokens you watch.", "Belum ada token dipantau. Buka token lalu tekan tombol bintang.": "No tokens yet. Open a token and tap the star.",
    "Likuiditas ≥ $10 rb": "Liquidity ≥ $10K", "Muat ulang": "Reload",
    "Market cap": "Market cap", "Likuiditas": "Liquidity", "Volume 24j": "Volume 24h", "Umur pool": "Pool age", "Beli / Jual 1j": "Buys / Sells 1h", "DEX": "DEX",
    "Keamanan (RugCheck)": "Safety (RugCheck)", "Laporan lengkap": "Full report", "Alamat token": "Token address", "Salin": "Copy", "Alarm": "Alarm",
    "Pulsar hanya untuk memantau. Bukan saran beli/jual — memecoin sangat berisiko.": "Pulsar is for watching only. Not buy/sell advice — memecoins are very risky.",
    "Token tiruan": "Copycat token", "Nama/simbolnya meniru token lain yang sudah terkenal.": "Its name/symbol copies a famous token.",
    "Penyedia likuiditas sedikit": "Few liquidity providers", "Likuiditas bergantung pada sedikit dompet, bisa ditarik mendadak.": "Liquidity comes from a few wallets and can be pulled suddenly.",
    "Sebagian besar likuiditas tidak dikunci": "Most liquidity is not locked", "Likuiditas bisa ditarik (rug pull) kapan saja.": "Liquidity can be pulled (rug pull) at any time.",
    "Cek keamanan token": "Check token safety", "Tempel alamat token atau link pump.fun / DEX Screener / Solscan.": "Paste a token address or a pump.fun / DEX Screener / Solscan link.", "Cek sekarang": "Check now",
    "Pantau dompet": "Watch a wallet", "Masukkan alamat dompet Solana siapa pun (misalnya trader yang kamu ikuti). Hanya melihat — tidak perlu kunci dompet.": "Enter any Solana wallet address (for example a trader you follow). View only — no wallet keys needed.",
    "Simpan": "Save", "Hapus": "Delete", "Aktivitas terbaru": "Recent activity", "Untung / rugi dagang": "Trading P/L", "Hubungkan dompet": "Connect wallet", "Biaya jaringan": "Network fees", "PH:Alamat dompet atau nama .sol": "Wallet address or .sol name", "Tidak ada token yang cocok dengan filter.": "No token matches the filter.", "Bagikan": "Share", "Gagal membagikan": "Could not share", "Tidak ada token selain SOL.": "No tokens other than SOL.", "Daftar token belum bisa dimuat (dompet sangat besar atau node Solana sibuk).": "Could not load the token list (very large wallet or busy Solana node).", "Coba lagi": "Try again", "Menyambung…": "Connecting…", "Menyambung...": "Connecting...", "Dompet saya · Phantom": "My wallet · Phantom", "Putuskan": "Disconnect", "Hubungkan Phantom": "Connect Phantom",
    "Hanya membaca alamat dompetmu. Pulsar tidak bisa mengirim atau menandatangani apa pun.": "Only reads your wallet address. Pulsar cannot send or sign anything.", "Pantau": "Watch", "Dipantau": "Watching", "Pantauan dompet dimatikan": "Wallet alerts off", "Maksimal 10 dompet dipantau": "You can watch up to 10 wallets",
    "Kamu akan dapat notifikasi tiap ada transaksi baru (dicek ±15 menit sekali)": "You will get a notification for every new transaction (checked about every 15 min)", "Ada transaksi baru": "New transaction",
    "Kirim": "Sent", "Terima": "Received", "Tukar": "Swap", "Cek kesehatan dompet": "Wallet health check", "Terlalu numpuk di satu koin": "Too much in one coin", "Saldo SOL hampir habis": "SOL balance almost empty",
    "Butuh sedikit SOL untuk biaya transaksi.": "You need a little SOL to pay transaction fees.", "Nilainya di bawah $1 per token.": "Worth less than $1 each.", "Transaksi": "Transaction", "Gagal": "Failed", "Lainnya": "Others",
    "Tidak punya harga atau likuiditasnya di bawah $1rb. Sering berupa token kiriman iseng (airdrop scam). Jangan buka link apa pun dari token ini.": "No price, or liquidity under $1k. Often a scam airdrop. Do not open any link from these tokens.", "Pasar crypto": "Crypto market", "Trending di CoinGecko": "Trending on CoinGecko", "Ekosistem Solana": "Solana ecosystem", "Market cap crypto": "Crypto market cap", "Dominasi": "Dominance",
    "Meme Solana": "Solana memes", "Ekosistem Solana": "Solana ecosystem", "Teratas di meme Solana": "Top Solana memes", "Total transaksi sepanjang masa": "All-time transactions", "sejak Solana berjalan": "since Solana launched",
    "Belum bisa memuat data pasar.": "Could not load market data.", "Belum bisa memuat.": "Could not load.", "Besar": "Big", "Meme": "Meme", "Belum ada data.": "No data yet.",
    "Koin meme terbesar di Solana, urut market cap. Grafik = 7 hari terakhir.": "The biggest meme coins on Solana, by market cap. Chart = last 7 days.",
    "Koin besar di ekosistem Solana, urut market cap. Grafik = 7 hari terakhir.": "The biggest coins in the Solana ecosystem, by market cap. Chart = last 7 days.",
    "Jumlah semua transaksi yang pernah diproses Solana sejak jaringan berjalan (angka yang juga ditampilkan di solana.com).": "All transactions Solana has ever processed since it started (the same number shown on solana.com).",
    "Perkiraan imbal staking": "Estimated staking yield", "SOL beredar": "SOL in circulation", "per tahun, sebelum komisi": "per year, before fees", "Ekonomi & DeFi": "Economy & DeFi", "Isi dompet": "Wallet holdings", "Versi baru dibagikan sebagai file APK. Cukup unduh lalu pasang menimpa aplikasi ini — data kamu tetap aman.": "New versions come as an APK file. Just download it and install it over this app — your data stays safe.", "Saldo": "Balance", "Token": "Tokens", "Riwayat": "History",
    "Fundamental Solana": "Solana basics", "Jaringan": "Network", "Ekonomi & DeFi": "Economy & DeFi", "Ketuk angka mana pun untuk penjelasannya.": "Tap any number to see what it means.",
    "TPS (transaksi/detik)": "TPS (transactions/second)", "Validator aktif": "Active validators", "Koefisien Nakamoto": "Nakamoto coefficient", "validator untuk 1/3 stake": "validators hold 1/3 of stake",
    "SOL di-stake": "Staked SOL", "Inflasi per tahun": "Inflation per year", "Stablecoin di Solana": "Stablecoins on Solana", "Volume DEX 24 jam": "DEX volume 24h", "Volume DEX 30 hari": "DEX volume 30d",
    "Fee pengguna 24 jam": "User fees 24h", "Fee 30 hari": "Fees 30d", "DEX terbesar (24 jam)": "Top DEXs (24h)", "Aplikasi dengan fee terbesar (24 jam)": "Top apps by fees (24h)",
    "Sebagian data node belum termuat": "Some node data is still loading",
    "Sumber: node publik Solana (PublicNode, cadangan api.mainnet-beta) dan DefiLlama. Angka bisa berbeda sedikit dari situs lain.": "Source: public Solana nodes (PublicNode, backup api.mainnet-beta) and DefiLlama. Numbers may differ a little from other sites.",
    "Jumlah transaksi pengguna per detik (rata-rata 10 menit terakhir). Makin tinggi = jaringan makin ramai dipakai.": "User transactions per second (average of the last 10 minutes). Higher = the network is busier.",
    "Validator adalah komputer yang menjalankan jaringan. Yang 'tertinggal' sedang tidak ikut memproses blok.": "Validators are computers that run the network. 'Delinquent' ones are not processing blocks now.",
    "Koefisien Nakamoto: jumlah validator terkecil yang bersama-sama menguasai 1/3 stake. Makin besar makin terdesentralisasi.": "Nakamoto coefficient: the smallest number of validators that together hold 1/3 of the stake. Bigger = more decentralized.",
    "SOL yang dikunci untuk mengamankan jaringan. Persentase tinggi = banyak pemilik memilih menahan SOL.": "SOL locked to secure the network. A high % means many holders keep their SOL.",
    "Laju pencetakan SOL baru per tahun untuk hadiah staking. Turun 15% tiap tahun sampai 1,5%.": "How fast new SOL is created each year for staking rewards. It drops 15% every year down to 1.5%.",
    "Solana dibagi per epoch (±2–3 hari). Di akhir epoch hadiah staking dibagikan.": "Solana runs in epochs (about 2–3 days). Staking rewards are paid at the end of each epoch.",
    "Total Value Locked: nilai aset yang disimpan di aplikasi DeFi Solana (DEX, pinjam-meminjam, staking cair).": "Total Value Locked: the value of assets in Solana DeFi apps (DEXs, lending, liquid staking).",
    "Jumlah stablecoin (USDC, USDT, dll) di Solana — tanda modal yang siap berputar di ekosistem.": "Stablecoins (USDC, USDT, etc.) on Solana — money ready to move in the ecosystem.",
    "Nilai jual-beli token di bursa terdesentralisasi di Solana.": "Value of token trades on Solana's decentralized exchanges.",
    "Total biaya yang dibayar pengguna aplikasi di Solana. Menunjukkan seberapa nyata jaringan dipakai dan menghasilkan uang.": "Total fees paid by app users on Solana. Shows how much the network is really used and earns.",
    "Pasang alarm": "Set alarm", "Alarm aktif": "Active alarms", "Belum ada alarm.": "No alarms yet.", "Naik ke atas": "Goes above", "Turun ke bawah": "Goes below",
    "Saat aplikasi terbuka, alarm dicek langsung. Saat ditutup, Android mengecek sekitar tiap 15 menit lalu mengirim notifikasi.": "While the app is open, alarms are checked right away. When closed, Android checks about every 15 minutes and sends a notification.",
    "Data by": "Data by", "bukan saran beli": "not buy advice", "sedang: penuh": "now: full", "sedang: ringan": "now: light", "Pulsar web": "Pulsar web",
    "Tidak ada sinyal menonjol": "Nothing stands out", "Pembeli unggul": "More buyers", "Penjual unggul": "More sellers", "Seimbang": "Balanced",
    "PH:Alamat dompet": "Wallet address", "PH:Alamat token Solana": "Solana token address", "PH:Cari nama, simbol, atau alamat token": "Search name, symbol or token address",
    "PH:Harga target": "Target price", "PH:Nama (opsional)": "Name (optional)",
    "Sudah versi terbaru": "You have the latest version", "Gagal cek update": "Update check failed", "Disalin": "Copied", "Tersimpan": "Saved"
  };
  const RULES = [
    [/^(.*) · (\d+) dtk$/, "$1 · $2s"], [/^(.*) · (\d+) mnt$/, "$1 · $2m"], [/^(.*) · (\d+) jam$/, "$1 · $2h"], [/^(.*) · (\d+) hr$/, "$1 · $2d"],
    [/^5 mnt (.*)$/, "5m $1"], [/^1 jam (.*)$/, "1h $1"], [/^6 jam (.*)$/, "6h $1"], [/^24 jam (.*)$/, "24h $1"], [/^7 hari (.*)$/, "7d $1"], [/^30 hari (.*)$/, "30d $1"], [/^(.*) jt SOL$/, "$1M SOL"],
    [/^(\d+) tertinggal$/, "$1 delinquent"], [/^(\d+) token mencurigakan$/, "$1 suspicious tokens"], [/^(\d+) token receh$/, "$1 dust tokens"], [/^Beli (.+)$/, "Buy $1"], [/^(\d+) transaksi$/, "$1 transactions"], [/^(\d+) transaksi baru$/, "$1 new transactions"], [/^Dompet saya · (.+)$/, "My wallet · $1"], [/^(.+)\.sol tidak ditemukan$/, "$1.sol not found"], [/^Jual (.+)$/, "Sell $1"], [/^(\d+) akun token kosong$/, "$1 empty token accounts"],
    [/^Kalau ditutup lewat dompetmu, SOL sewa ±(.*) SOL bisa kembali\.$/, "Close them in your wallet app to get back about $1 SOL of rent."],
    [/^(.*) = (.*)% dari isi dompet\. Kalau koin ini turun, hampir seluruh nilai ikut turun\.$/, "$1 = $2% of this wallet. If it drops, almost everything drops."], [/^(.*) miliar$/, "$1 billion"], [/^(.*) · 24j$/, "$1 · 24h"], [/^(.*)% dari total suplai$/, "$1% of total supply"], [/^dari (.*) jt total$/, "of $1M total"], [/^(.*) 7h · (.*) 30h$/, "$1 7d · $2 30d"],
    [/^(\d+) dtk$/, "$1s"], [/^(\d+) mnt$/, "$1m"], [/^(\d+) jam$/, "$1h"], [/^(\d+) hr$/, "$1d"],
    [/^diperbarui (.+) dtk lalu$/, "updated $1s ago"], [/^diperbarui (.+) mnt lalu$/, "updated $1m ago"], [/^diperbarui (.+) lalu$/, "updated $1 ago"],
    [/^Volume ([\d.]+)× rata-rata$/, "Volume $1× avg"], [/^Pembeli (\d+)%$/, "Buyers $1%"], [/^Naik (\d+)% 1j$/, "Up $1% 1h"], [/^Turun (\d+)% 1j$/, "Down $1% 1h"],
    [/^Pembeli (\d+)% · Penjual (\d+)% \(rata-rata (\d+) pool\)$/, "Buyers $1% · Sellers $2% (avg of $3 pools)"], [/^(\d+) trader\/jam$/, "$1 traders/hour"],
    [/^Normal · (\d+) ms$/, "OK · $1 ms"], [/^Gagal: (.*)$/, "Failed: $1"], [/^Gagal cek update: (.*)$/, "Update check failed: $1"],
    [/^Risiko rendah · (.*)$/, "Low risk · $1"], [/^Risiko sedang · (.*)$/, "Medium risk · $1"], [/^Risiko tinggi · (.*)$/, "High risk · $1"], [/^LP terkunci (.*)$/, "LP locked $1"],
    [/^(.*) · kemarin$/, "$1 · vs yesterday"], [/^(.*) vs kemarin$/, "$1 vs yesterday"], [/^(.*) · 7 hari$/, "$1 · 7 days"], [/^(.*) · 30 hari$/, "$1 · 30 days"],
    [/^(.*)% · sisa ±(\d+) jam$/, "$1% · about $2h left"], [/^sisa ±(\d+) j (\d+) m$/, "about $1h $2m left"], [/^blok (.*)$/, "block $1"], [/^puncak (.*)$/, "peak $1"], [/^epoch (.*)$/, "epoch $1"],
    [/^(.*) rb$/, "$1K"], [/^(.*) jt$/, "$1M"], [/^(.*) M$/, "$1B"], [/^Versi (.*) tersedia$/, "Version $1 available"], [/^Versi baru (.*) tersedia$/, "New version $1 available"], [/^Perbarui ke (.*)$/, "Update to $1"]
  ];
  const tr = s => {
    const k = s.trim(); if (!k) return s; let v = EN[k];
    if (v == null) for (const [re, to] of RULES) if (re.test(k)) { v = k.replace(re, to); break; }
    return v == null ? s : s.replace(k, v);
  };
  A.tr = s => A.lang === "en" ? tr(String(s)) : s;
  function walk(root) {
    if (A.lang !== "en" || !root) return;
    if (root.nodeType === 3) { const t = tr(root.nodeValue); if (t !== root.nodeValue) root.nodeValue = t; return; }
    if (root.nodeType !== 1 || root.closest && root.closest("script,style,canvas,.notr")) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; const todo = [];
    while ((n = w.nextNode())) todo.push(n);
    todo.forEach(n => { if (n.parentElement && n.parentElement.closest(".notr")) return; const t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; });
    (root.querySelectorAll ? root.querySelectorAll("[placeholder]") : []).forEach(e => { const v = EN["PH:" + e.placeholder]; if (v) e.placeholder = v; });
  }
  if (A.lang === "en") {
    document.documentElement.lang = "en";
    new MutationObserver(ms => ms.forEach(m => { if (m.type === "characterData") walk(m.target); else m.addedNodes.forEach(walk); }))
      .observe(document.body, { childList: true, subtree: true, characterData: true });
    document.addEventListener("DOMContentLoaded", () => walk(document.body)); walk(document.body);
  }
  A.setLang = v => { try { localStorage.setItem("vs_lang", JSON.stringify(v)); localStorage.setItem("vs_rlang", JSON.stringify(v)); } catch (e) { } if (A.B && A.B.setStr) A.B.setStr("rlang", v); location.reload(); };
})();
