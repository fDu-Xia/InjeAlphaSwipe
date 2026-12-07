/**
 * Demo AI analysis for the events in data/prediction-cache.json, keyed by event id.
 * Written against that snapshot's news and odds. An event without an entry here
 * (after a re-sync) still gets an analysis built from its odds in lib/eventAnalysis.
 */

export type EventInsight = {
  /** One-line read, shown as the verdict. */
  lean: string;
  take: string;
  yesCase: string;
  noCase: string;
  drivers: string[];
  risk: string;
};

export const EVENT_INSIGHTS: Readonly<Record<string, EventInsight>> = {
  "770450": {
    lean: "A 25 bp hike is close to fully priced",
    take: "The market prices a 25 bp increase at about 94%, in line with the coverage calling a December 9 hike almost certain. At these odds the trade is less about direction and more about whether the Fed surprises in size.",
    yesCase: "YES on the 25 bp hike collects a small but likely payout if the FOMC does what it has signalled.",
    noCase: "NO pays well if the Fed holds or goes 50 bp. The 50+ bp row at about 5% is the cheaper way to bet on a hawkish surprise.",
    drivers: ["Last CPI and payrolls before the meeting", "Fed speakers in the blackout run-up", "Treasury yields at the 2-year point"],
    risk: "A soft data print in the final week could revive the no-change scenario, which the market barely prices.",
  },
  "89502": {
    lean: "A drop below $45k is a coin flip",
    take: "Bitcoin has already traded through $55k and $60k on the way down, and $50k is priced near 92%. The live question is how deep the drawdown runs before year end; $45k sits right at even odds.",
    yesCase: "YES on the lower strikes fits the record ETF outflows and the weak momentum since November.",
    noCase: "NO on $45k and below fits the view that long-term holders and a possible Strategy purchase put a floor near current prices.",
    drivers: ["Spot ETF flows", "Exchange inflows from dormant wallets", "Risk appetite after the Fed decision"],
    risk: "Year-end liquidity is thin, so a single large seller or buyer can move the price through several strikes quickly.",
  },
  "1500907": {
    lean: "Vitality slightly favored over NAVI",
    take: "The match-winner row puts Natus Vincere near 37%, so Vitality are the favorite. Most map rows are already settled at 0% or 100%, which means only a few rows still carry real uncertainty.",
    yesCase: "YES backs Natus Vincere's upset at better than 2.5x the stake.",
    noCase: "NO backs Vitality, the steadier side of the bracket in Stage 3.",
    drivers: ["Map veto and the decider map", "Recent Stage 3 form", "Round-handicap rows on map 3"],
    risk: "Esports markets resolve fast. Settled rows show the match may already be under way or over.",
  },
  "1501324": {
    lean: "Mostly settled: NIP took the series",
    take: "Nearly every row sits at 0% or 100%, consistent with the reported Falcons upset. Only the map 3 rounds handicap is still open, at even odds.",
    yesCase: "Little left to trade. YES on a settled row pays almost nothing.",
    noCase: "NO on a settled row also pays almost nothing.",
    drivers: ["Official PGL result", "Map 3 rounds handicap"],
    risk: "Anything left here is resolution risk, not a view on the match.",
  },
  "1500905": {
    lean: "Spirit favored; maps look close",
    take: "FUT Esports trade near 38% to win the match, but the individual map rows sit around 40–50%. That spread suggests the market expects competitive maps even if Spirit take the series.",
    yesCase: "YES on FUT gets about 2.7x the stake if the underdog converts close maps.",
    noCase: "NO on FUT backs Spirit's stronger record at Majors.",
    drivers: ["Map veto", "Opening map result", "Overtime-heavy maps pushing round totals over 21.5"],
    risk: "Live odds swing hard round by round. A snapshot price can be stale within minutes.",
  },
  "79987": {
    lean: "Le Pen leads, but under 50%",
    take: "Marine Le Pen is the favorite near 48%, with David Lisnard the main alternative near 27%. Everyone else is priced as a long shot, so the market sees this as a two-name race well before the first round.",
    yesCase: "YES on Le Pen backs her lead in first-round polling and a fragmented field.",
    noCase: "NO on Le Pen bets on the runoff, where other parties have historically united against her.",
    drivers: ["Whether Le Pen is eligible to run", "Consolidation on the centre-right", "Foreign interference claims after Macron's warning"],
    risk: "The election is months away; candidacies and legal rulings can reshape the field.",
  },
  "1482303": {
    lean: "A $48k print this week is favored",
    take: "With Bitcoin down 23% in November, $50k this week is priced near 89% and $48k near 60%. The upside strikes are all priced below 3%.",
    yesCase: "YES on $46k (about 37%) is the asymmetric bet if outflows continue into the weekend.",
    noCase: "NO on the deep strikes wins if the sell-off stalls around $47–48k.",
    drivers: ["ETF outflow pace", "Weekend liquidity", "Leverage flushes on perp venues"],
    risk: "The window closes December 6. Time decay is fast, and one wick decides the outcome.",
  },
  "1488034": {
    lean: "Downside strikes favored for December",
    take: "December odds lean down: $50k near 91%, $47.5k near 71%, $45k near 53%. A rebound to $65k is priced around 16%.",
    yesCase: "YES on $45k backs continued de-risking into year end.",
    noCase: "NO on the lower strikes, or YES on $65k, backs a relief rally if the Fed hike is already priced.",
    drivers: ["Fed decision on December 9", "ETF flows", "Old-wallet movements reaching exchanges"],
    risk: "A month is long in crypto, and both tails are reachable.",
  },
  "1468888": {
    lean: "$50k close is slightly favored",
    take: "After the move back above $51k, the noon close above $50k is priced near 57% and above $52k near 28%. The strikes above $54k are long shots.",
    yesCase: "YES on $50k fits the bounce headline and short-term momentum.",
    noCase: "NO fits the broader downtrend: one red hour before noon ET flips it.",
    drivers: ["Binance BTC/USDT 1-minute close at noon ET", "US session open", "Funding rates"],
    risk: "Settles on a single 1-minute candle, so it is very sensitive to noise.",
  },
  "81557": {
    lean: "Eizenkot strongly favored",
    take: "Gadi Eizenkot is priced near 88% to be sworn in after the October election, with Netanyahu near 10%. The market treats coalition building as close to done.",
    yesCase: "YES on Eizenkot collects a small edge if the coalition holds through the swearing-in.",
    noCase: "NO, or YES on Netanyahu, bets on coalition talks collapsing.",
    drivers: ["Coalition agreements", "Knesset confidence vote", "Mandate from the President"],
    risk: "The market only resolves at the swearing-in, so a late defection can still change the result.",
  },
  "1448088": {
    lean: "A second exit is a real tail",
    take: "Jensen Huang was reinstated on November 23, yet the market prices about 12% for another exit by year end and about 40% by the end of 2027. The Senate hearing and the ongoing investigation keep the tail alive.",
    yesCase: "YES on the later dates backs continued legal and political pressure.",
    noCase: "NO backs the board's reinstatement decision and the Attorney General saying there is no evidence of a crime.",
    drivers: ["Progress of the investigation", "Board statements", "Nvidia's late 10-Q filing"],
    risk: "Headlines move this market more than fundamentals do; prices can gap on a single report.",
  },
  "1451173": {
    lean: "The 340–359 range leads",
    take: "Lower ranges are already ruled out. The 340–359 range is priced near 67% and 360–379 near 30%, so the count is tracking slightly ahead of a normal week.",
    yesCase: "YES on 340–359 backs the current posting pace holding to the deadline.",
    noCase: "NO on 340–359 (or YES on 360–379) bets on a late burst of posts.",
    drivers: ["Posting pace in the final 24 hours", "Big news cycles that trigger reposts", "The tracker's counting rules"],
    risk: "Deleted posts and the tracker's rules can shift the final count by a few posts.",
  },
};
