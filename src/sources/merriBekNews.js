import { htmlToText, slugify } from "../text.js";

const NEWS_URL = "https://www.merri-bek.vic.gov.au/my-council/news-and-publications/news/";
const SITE_ORIGIN = "https://www.merri-bek.vic.gov.au";
const MONTHS = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};
const CARD_RE =
  /<li class=['"]collection__item['"]>\s*<a class=['"]card[^'"]*['"] href=['"]([^'"]+)['"]>([\s\S]*?)<\/a>\s*<\/li>/gi;
const TITLE_RE = /<h4>([\s\S]*?)<\/h4>/i;
const META_RE = /<p class=['"]card__meta['"]>([\s\S]*?)<\/p>/i;
const DESC_RE = /<p class=['"]card__description['"]>([\s\S]*?)<\/p>/i;
const IMAGE_RE = /<img[^>]+src=['"]([^'"]+)['"]/i;
const DATE_RE =
  /^(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(20\d{2})$/i;

export function parseMerriNewsDate(label) {
  const match = String(label ?? "")
    .trim()
    .match(DATE_RE);
  if (!match) return undefined;
  const day = Number(match[1]);
  const month = MONTHS[match[2].toLowerCase()];
  const year = Number(match[3]);
  if (month === undefined) return undefined;
  return new Date(Date.UTC(year, month, day, 12)).toISOString();
}

function absoluteUrl(href) {
  return new URL(href, SITE_ORIGIN).href;
}

export function merriBekNewsHtmlToItems(html) {
  const items = [];

  for (const match of html.matchAll(CARD_RE)) {
    const href = match[1];
    const body = match[2];
    const title = htmlToText(TITLE_RE.exec(body)?.[1] ?? "");
    if (!title) continue;

    const dateLabel = htmlToText(META_RE.exec(body)?.[1] ?? "");
    const description = htmlToText(DESC_RE.exec(body)?.[1] ?? "");
    const imagePath = IMAGE_RE.exec(body)?.[1];
    const link = absoluteUrl(href);
    const pubDate = parseMerriNewsDate(dateLabel);

    items.push({
      id: `merri-bek-news:${slugify(href)}`,
      title,
      link,
      description,
      pubDate: pubDate ?? new Date().toISOString(),
      image: imagePath ? absoluteUrl(imagePath) : undefined,
    });
  }

  return items;
}

export async function fetchMerriBekNews(fetchImpl = fetch) {
  const response = await fetchImpl(NEWS_URL, {
    headers: { "user-agent": "feed-courier/1.0" },
  });
  if (!response.ok) throw new Error(`Merri-bek News returned ${response.status}`);

  const items = merriBekNewsHtmlToItems(await response.text());
  if (items.length === 0) throw new Error("Merri-bek News returned no articles");

  return {
    title: "Merri-bek News",
    description: "News and public notices from Merri-bek City Council",
    siteUrl: NEWS_URL,
    items,
  };
}
