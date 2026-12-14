# Pulsar — Solana, explained honestly

**Long Tail Hackathon (CoinGecko API × Superteam) · Track: Consumer Apps**

**Live web app:** https://pulsar-solana.pages.dev · **Android APK:** https://pulsar-solana.pages.dev/apk/Pulsar.apk · **Demo video:** https://youtu.be/Vn7m6jyY_wA

Pulsar is for everyday people who hold or watch Solana tokens. It answers three questions in plain words:

1. **What is moving right now?** Live SOL chart, live trades, new tokens the second they launch, a Radar that explains *why* a pool is hot.
2. **Is this token or my wallet safe?** An on-chain risk engine with a published methodology, and **Guardian**, which scans every token in a wallet and warns when risk gets worse.
3. **Why is the market doing this?** **Pulsar Intelligence** answers questions using only live CoinGecko data fetched at that moment, cites the source of every number, and states its uncertainty.

Available in **English and Indonesian**, with a Solana theme in **Dark / Light / System** mode.

Pulsar is **watch-only**. It never asks for a transaction. Wallet connect only reads your address (and, on the web, asks you to sign a plain *message* to prove ownership).

> Data provided by [CoinGecko](https://www.coingecko.com). Every screen and every share card carries this attribution.

| Home | Token check | Radar | Pulsar Intelligence |
|---|---|---|---|
| ![Home](docs/home.jpg) | ![Token check](docs/token-check.jpg) | ![Radar](docs/radar.jpg) | ![AI](docs/ai.jpg) |

---

## Features

| Feature | What it does | CoinGecko API |
|---|---|---|
| **Live SOL chart** | Exchange-style candles (5m–1D) plus a strip of the last trades in the biggest SOL/USDC pool. | WebSocket `OnchainTrade`, REST `/onchain/.../ohlcv` |
| **Just launched** | New Solana tokens appear the second they launch. Tap → risk check. | WebSocket `OnchainNewToken` |
| **Radar** | Scores ~60 pools for momentum and risk every minute, with readable reasons ("Volume 8.2× average", "Pool < 2h old"). | `/onchain/networks/solana/trending_pools`, `new_pools`, `pools` |
| **Radar track record** | A Cloudflare **Cron job every 15 minutes** scores the same pools server-side, logs *every* Hot signal (no cherry-picking) in KV, and judges it after **15m, 1h, 4h and 24h** from 15-minute candle closes — even when nobody has the app open. Shows hit rate, median, worst, and how many **failed** (−20% at 24h or pool gone). | `/onchain/.../trending_pools`, `new_pools`, `pools`, `/onchain/.../pools/{pool}/ohlcv/minute?aggregate=15` |
| **Long-tail labels** | Tokenized real-world assets (xStocks, funds, ETFs) are tagged and filterable (Meme / RWA) instead of being mixed with memecoins. | same |
| **Token risk check** | On-chain first: mint & freeze authority, Token-2022 extensions (permanent delegate, frozen-by-default, transfer hook, transfer fee, non-transferable), top-10 holder share, liquidity, LP lock (RugCheck, optional). Score 0–100 → Low / Medium / High / Critical / **Unknown**. | `/onchain/networks/solana/tokens/{mint}` |
| **Share cards** | SOL card (price, real candles, 24h stats, latest trades), Radar leaderboard card, and a Token Safety card with the score, findings and a `?check=` link. | — |
| **Guardian** | Scans up to 15 largest tokens in a wallet, value-weighted **wallet health**, counts per risk level, history of scans, and an alert + notification when a token's risk gets worse. Can also watch single tokens. | same as risk check |
| **Pulsar Intelligence (AI)** | Ask "Why is SOL down today?" The server fetches fresh CoinGecko data, the model may only use that data (plus your wallet scan), must cite `[CoinGecko markets]`-style sources, and must state uncertainty. | `/coins/markets`, `/global`, `/search/trending`, `/coins/categories` |
| **Wallet tracker** | Value, 24h change, composition, health tips (concentration, scam airdrops, dust, closable accounts), history decoded as Buy / Sell / Swap / Received / Sent, P/L estimate. | onchain token prices |
| **Watch a wallet** | Phone notification when a watched wallet makes a new transaction. | — |
| **Market** | Market cap, dominance, Solana categories, Big & Meme tabs with sparklines. | `/global`, `/coins/categories`, `/coins/markets` |
| **Solana ecosystem** | JUP, RENDER, PYTH, RAY, BONK, WIF, JTO and more on Home; tap any of them to ask Pulsar Intelligence about it. | `/coins/markets?ids=…` |
| **Solana news** | Cointelegraph, Decrypt and CoinDesk Solana stories with images, tags (security, policy, market, ecosystem), Indonesian titles translated server-side, optional notifications. | — |
| **Home-screen widget, share cards, price alarms** | SOL widget with 7-day sparkline; one-tap share images; background alerts. | `/coins/markets?sparkline=true` |

### The risk rules we refuse to break

- **Unknown is never safe.** If a check has no data it is shown as *Unknown*, adds 0 points, and is never displayed as "revoked" or "0%".
- If fewer than half of the checks have data, the level is **Unknown**, not Low.
- A low score only means *no clear danger found*. The app says so on screen.
- Regulated stablecoins (USDC, USDT, PYUSD) keep their issuer freeze/mint authority visible as **centralisation risk** (0 points) instead of being labelled a scam.
- The full methodology (every weight) is one tap away inside the app.

### Try it in 10 seconds

- Token check: https://pulsar-solana.pages.dev/?check=2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo (PYUSD) or tap **Try: BONK / JUP / PYUSD / Newest launch**
- Wallet + Guardian: https://pulsar-solana.pages.dev/?wallet=toly.sol
- AI: https://pulsar-solana.pages.dev/?ai=Why%20is%20SOL%20moving%20today
- Force English: add `&lang=en`

## How Solana is used

- **Solana RPC (via Helius, server-side key):** `getAccountInfo` (jsonParsed mint + Token-2022 extensions), `getTokenLargestAccounts`, `getTokenAccountsByOwner` (both token programs), `getSignaturesForAddress`, `getTransaction` (Buy/Sell decoding), `getBalance`, `getPriorityFeeEstimate` (network fee meter).
- **Wallet connection:**
  - Android: **Phantom deeplink** connect (X25519 + XSalsa20-Poly1305 encrypted session), read-only — the app only learns the public address.
  - Web: Phantom / Solflare / Backpack extension → `connect` + **`signMessage`** of a nonce; the ed25519 signature is verified in the browser to prove ownership. No transaction is ever requested.
- **`.sol` names:** resolved on-chain (SNS PDA derivation + ed25519 curve check in the app).

## How the CoinGecko API is used

All CoinGecko calls go through a Cloudflare Worker (`cloud/pulsar-api.js`) so the key never reaches the client:

- **REST** (allow-listed read-only paths, cached 10–120 s): `/simple/price`, `/coins/markets`, `/coins/categories`, `/global`, `/search/trending`, `/onchain/networks/solana/{trending_pools,new_pools,pools}`, `/onchain/networks/solana/tokens/{mint}`, `/onchain/networks/solana/pools/{pool}/ohlcv/{minute|hour|day}`.
- **WebSocket** relay `/ws` → `stream.coingecko.com` with only five channels allowed (`CGSimplePrice`, `OnchainTrade`, `OnchainOHLCV`, `OnchainNewToken`, `OnchainPoolStats`), Solana pools only, max 6 pools per message.
- **AI grounding:** `/ai` fetches `/coins/markets`, `/global`, `/search/trending`, `/coins/categories` at question time and passes only those numbers to the model.

## Architecture

```
Android app (WebView UI + Java)  ─┐
Web app (pulsar-solana.pages.dev)   ─┼─▶ Cloudflare Worker (cloud/pulsar-api.js)
                                  │     GET  /onchain/…, /coins/…  ──▶ pro-api.coingecko.com  (CG_KEY)
                                  │     WSS  /ws                   ──▶ stream.coingecko.com   (CG_KEY)
                                  │     POST /rpc (7 read methods) ──▶ Helius RPC             (HELIUS_KEY)
                                  │     POST /ai  (8 req/min/IP)   ──▶ OpenAI-compatible LLM  (VIKEY_KEY)
                                  │     GET  /radar-track  ◀── Cron */15 min scores pools → KV "TRACK"
assets/risk.js   Pulsar Risk Engine (on-chain first)
assets/guard.js  Guardian (wallet health, history, alerts)
assets/radar.js  Radar + track record
assets/ai.js     Pulsar Intelligence client
assets/phantom.js  Phantom deeplink + web wallets · assets/mwa.js  experimental Mobile Wallet Adapter (not shown in the UI)
```

**No API key is in the app, the web build or this repo.** Keys are Cloudflare secrets.

## Setup

1. **Worker:** create a Cloudflare Worker, paste `cloud/pulsar-api.js`, add the secrets from `cloud/.env.example` (`CG_KEY`, `HELIUS_KEY`, optional `VIKEY_KEY` + `VIKEY_BASE` + `VIKEY_MODEL`), bind a KV namespace as `TRACK`, and add a Cron trigger `*/15 * * * *`.
2. **Point the app at it:** set the Worker URL in `assets/app.js` (`APP.CG`) and `assets/radar.js`/`ai.js` (`cgProxy` default).
3. **Web:** serve the `assets/` folder as a static site (we use Cloudflare Pages direct upload).
4. **Android:** `build.sh` uses plain SDK tools (`aapt`, `javac`, `d8/dx`, `zipalign`, `apksigner`), no Gradle. The keystore password is read from an environment variable and never stored.

## Built during the hackathon (1–15 Dec 2026)

Started 7 Dec 2026. Everything here was built for Long Tail: the Worker, live WebSocket layer, Radar and its track record, risk engine, Guardian, AI grounding, wallet tracker, Phantom connect, web wallet signing, widget and share cards.

## Honest limits

- Scores describe on-chain activity. They are **not** predictions and **not** financial advice.
- The server track record started on 14 Dec 2026, so the history is short.
- Guardian scans the 15 largest tokens; results are cached for 20 minutes.
- P/L is an estimate from the latest transactions only; sells without a matching buy in that window are excluded and shown as such.
- The AI can be wrong; it is told to use only the data it is given and to say when data is missing.
- Android background jobs run about every 15 minutes.

Built by **Bisma Putra Rastika** (Central Java, Indonesia).
