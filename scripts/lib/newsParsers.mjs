// Import-free RSS parsers for scripts/sync-predictions.mjs (and its tests).

const decodeEntities = (s) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&")
    .trim();

const tag = (block, name) => {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decodeEntities(m[1]) : "";
};

const isoOrEmpty = (value) => {
  const t = Date.parse(value);
  return Number.isFinite(t) ? new Date(t).toISOString() : "";
};

const items = (xml) => {
  if (typeof xml !== "string" || !/<rss[\s>]|<channel[\s>]/i.test(xml)) return [];
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map((m) => m[1]);
};

/** Bing wraps links in apiclick.aspx?...&url=<encoded>; return the real URL (or the raw link). */
export function decodeBingLink(link) {
  try {
    const url = new URL(link);
    const target = url.searchParams.get("url");
    return target && /^https?:\/\//i.test(target) ? target : link;
  } catch {
    return link;
  }
}

export function parseBingRss(xml) {
  return items(xml).flatMap((block) => {
    const title = tag(block, "title");
    const url = decodeBingLink(tag(block, "link"));
    if (!title || !/^https?:\/\//i.test(url)) return [];
    return [{ title, url, source: tag(block, "News:Source") || "Bing News", publishedAt: isoOrEmpty(tag(block, "pubDate")) }];
  });
}

export function parseGoogleRss(xml) {
  return items(xml).flatMap((block) => {
    let title = tag(block, "title");
    const source = tag(block, "source");
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));
    const url = tag(block, "link");
    if (!title || !/^https?:\/\//i.test(url)) return [];
    return [{ title, url, source: source || "Google News", publishedAt: isoOrEmpty(tag(block, "pubDate")) }];
  });
}
