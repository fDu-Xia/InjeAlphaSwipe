# AlphaSwipe

AlphaSwipe turns focused stock and crypto news into a swipeable decision feed.
Swipe left to go long, right to go short, or up to skip on Injective Mainnet.
Tap a card to inspect its thesis, or hold it to open a contextual Signal AI
discussion.

## Game Lobby (`/`)

The home page is a demo Game Lobby: a swipeable 3D carousel of the three
arenas (Perp / Prediction / Meme), a demo portfolio summary, and Home /
Positions / Stats / Me navigation. All lobby data is clearly labelled `DEMO`;
nothing on the lobby home connects a wallet or places an order. Code lives in
`features/` (carousel math in `features/home/lib/carouselMath.ts`, gesture
state machine in `features/home/hooks/useArenaCarousel.ts`). In-app routes are
hash-based (`#/arena/perp`, `#/positions`, `#/stats`, `#/me`, `#/settings`).

### Perp arena (`#/arena/perp`)

Entering Perp opens the live news-signal deck, restyled in the lobby's Arcade
theme (`features/perp/`). The direction matches the lobby card: **swipe right
= LONG, swipe left = SHORT, up = skip**; arrow keys and the Short / Skip / Long
buttons do the same. Tap a card for research, hold it for Signal AI. A swipe
never places an order by itself: it opens a confirmation sheet (size, leverage,
margin, fees, risk, Cancel), and only "Approve in Phantom" builds the order,
which Phantom then asks you to sign. The arena also has live Positions (10s
refresh, two-step close) and Setup (Phantom, max notional, leverage).
Prediction and Meme remain previews.

The original feed is still served unchanged at `/signals` (note: it uses the
older left = long / right = short direction).

## Live signal feed (`/signals`) — first-version scope

- Mobile-first card stack adapted from PaperSwipe
- A fixed signal universe: META, NVDA, AAPL, TSLA, BTC, ETH, BNB, and INJ
- English-only Financial Modeling Prep news from the latest seven-day window
- Cached English AI research covering signal, macro, industry, fundamentals, and risk
- Earnings metrics and analysis for every stock signal
- Three-direction pointer, touch, and keyboard controls
- Discover, Position, and Settings navigation
- Live Injective Mainnet positions and unrealized PnL
- Phantom Ethereum Mainnet connection with linked Injective address discovery
- Injective Mainnet derivative-market discovery, live orderbook lookup, gas
  simulation, signing, and broadcast
- Phantom-confirmed EIP-712 signing for entries and position closes
- Tap-only details and long-press contextual Signal AI

## Wallet safety

AlphaSwipe never requests or stores a private key or seed phrase. Phantom
provides the selected public EVM address, which is mapped to its Injective
address. Phantom stays on standard Ethereum Mainnet for EIP-712 signing; orders
are still broadcast to Injective Mainnet's native exchange module. Every entry
and close request must be approved in Phantom before it can be broadcast.

## Run locally

Requires Node.js `>=22.13.0`.

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

## Validation

```bash
npm run test:unit   # carousel + money unit tests (no build)
npm test            # unit tests, build, server-render tests
npx tsc --noEmit
npm run lint
```

`scripts/sync-news.mjs` refreshes the approved stock and crypto symbols from
Financial Modeling Prep. `scripts/enrich-news.mjs` builds the English research
cache, while `app/api/signals/route.ts` falls back to the verified editorial
analysis in `app/news-data.ts` when the cache is unavailable.
