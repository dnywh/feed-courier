import { htmlToText, slugify } from "../text.js";

const CURRENT_URL = "https://durrellbishop.com/current";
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
const DATE_LINE = /^(?:(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+)?(20\d{2})$/i;

export function extractCurrentPageContent(html) {
  const marker = "window.__PRELOADED_STATE__=";
  const start = html.indexOf(marker);
  if (start === -1) throw new Error("Durrell's Cargo page data was not found");

  const jsonStart = start + marker.length;
  const jsonEnd = html.indexOf("</script>", jsonStart);
  if (jsonEnd === -1) throw new Error("Durrell's Cargo page data was incomplete");

  const raw = html.slice(jsonStart, jsonEnd).replace(/;\s*$/, "");
  const state = JSON.parse(raw);
  const pages = Object.values(state?.pages?.byId ?? {});
  const page = pages.find((candidate) => candidate?.purl === "current");
  if (!page?.content) throw new Error("Durrell's Current page was not in Cargo's page data");
  return page.content;
}

function dateLineToIso(label) {
  const match = label.match(DATE_LINE);
  if (!match) return undefined;
  const month = match[1] ? MONTHS[match[1].toLowerCase()] : 0;
  return new Date(Date.UTC(Number(match[2]), month, 1, 12)).toISOString();
}

export function durrellContentToItems(content) {
  const blocks = content.match(/<column-set\b[\s\S]*?<\/column-set>/gi) ?? [];
  const items = [];

  for (const block of blocks) {
    const text = htmlToText(block);
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
    const dateIndex = lines.findIndex((line) => DATE_LINE.test(line));
    if (dateIndex === -1) continue;

    const dateLabel = lines[dateIndex];
    const title = lines.find((line, index) => index < dateIndex && !DATE_LINE.test(line));
    if (!title) continue;

    const description = lines.filter((_, index) => index !== dateIndex).join("\n\n");
    items.push({
      id: `durrell-current:${slugify(dateLabel)}:${slugify(title)}`,
      title: `${title} — ${dateLabel}`,
      link: CURRENT_URL,
      description,
      pubDate: dateLineToIso(dateLabel),
    });
  }

  return items.sort((a, b) => b.pubDate.localeCompare(a.pubDate));
}

export async function fetchDurrell(fetchImpl = fetch) {
  const response = await fetchImpl(CURRENT_URL, {
    headers: { "user-agent": "feed-courier/1.0" },
  });
  if (!response.ok) throw new Error(`Durrell Current returned ${response.status}`);

  const content = extractCurrentPageContent(await response.text());
  const items = durrellContentToItems(content);
  if (items.length === 0) throw new Error("Durrell Current returned no dated sections");

  return {
    title: "Durrell Bishop — Current",
    description: "New dated sections from Durrell Bishop's Current page",
    siteUrl: CURRENT_URL,
    items,
  };
}
