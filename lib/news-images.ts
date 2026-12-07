/**
 * Local demo photos for news cards (public/news-images, Unsplash License, 960x600).
 * A card gets a photo by topic: the first rule whose pattern matches its text wins, and
 * the card id picks between that rule's variants so neighbouring cards don't repeat.
 * Import-free so `node --experimental-strip-types` can unit-test it.
 */

export type NewsImage = { src: string; alt: string };

const PHOTOS = {
  bitcoin: "A gold bitcoin coin in front of a blurred price chart",
  "bitcoin-ethereum": "Bitcoin and Ethereum coins resting on a trading chart",
  ethereum: "A gold Ethereum coin on a circuit board",
  "ethereum-glow": "A glowing Ethereum logo above water",
  chips: "Close-up of a circuit board with chips",
  apple: "A silver laptop with the Apple logo",
  meta: "A blue Facebook logo icon",
  tesla: "A white Tesla parked on a coastal road",
  blockchain: "Connected glowing blocks forming a network",
  "crypto-app": "A phone showing a crypto markets list",
  dollars: "A spread of US dollar bills",
  "market-red": "Red candlesticks falling on a dark trading chart",
  "market-chart": "A stock trading screen with price lines",
  "trading-desk": "A laptop and phone showing market charts on a dark desk",
  ballot: "A hand dropping a ballot into a box",
  parliament: "A parliament chamber seen from the gallery",
  paris: "The Eiffel Tower over the Seine at dusk",
  esports: "A player in headphones at an esports stage",
  "esports-arena": "A neon-lit gaming room",
  social: "A blue social app icon on a dark background",
} as const;

type PhotoKey = keyof typeof PHOTOS;

/** Most specific topics first; the broad market and crypto rules come last. */
const RULES: ReadonlyArray<readonly [RegExp, readonly PhotoKey[]]> = [
  [/counter-strike|\bcs2\b|esports|\bpgl\b|natus vincere|vitality|falcons/i, ["esports", "esports-arena"]],
  [/elon musk|\btweets?\b|posts on x/i, ["social"]],
  [/\bfed\b|federal funds|interest rate|\bfomc\b|rate (hike|cut)/i, ["dollars", "market-red"]],
  [/french|france|macron|paris/i, ["paris"]],
  [/israel|netanyahu|knesset/i, ["parliament"]],
  [/election|president|prime minister|ballot|\bvote\b/i, ["ballot", "parliament"]],
  [/nvidia|\bnvda\b|jensen|huang|semiconductor|\bgpu\b|\bchips?\b/i, ["chips"]],
  [/\bapple\b|\baapl\b|iphone/i, ["apple"]],
  [/\bmeta\b|facebook|instagram/i, ["meta"]],
  [/tesla|\btsla\b/i, ["tesla"]],
  [/ethereum|\bether\b|\beth\b/i, ["ethereum", "ethereum-glow"]],
  [/bitcoin|\bbtc\b|satoshi|saylor/i, ["bitcoin", "bitcoin-ethereum"]],
  [/\bbnb\b|binance|injective|\binj\b|crypto|blockchain|defi|token/i, ["blockchain", "crypto-app"]],
  [/stock|market|shares|earnings|dividend|futures/i, ["trading-desk", "market-chart"]],
];

const FALLBACK: readonly PhotoKey[] = ["market-chart", "trading-desk"];

function hash(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h;
}

export function pickNewsImage(text: string, seed: string): NewsImage {
  const keys = RULES.find(([pattern]) => pattern.test(text))?.[1] ?? FALLBACK;
  const key = keys[hash(seed) % keys.length];
  return { src: `/news-images/${key}.jpg`, alt: PHOTOS[key] };
}
