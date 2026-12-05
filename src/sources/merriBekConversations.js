import { htmlToText, slugify } from "../text.js";

const HOME_URL = "https://conversations.merri-bek.vic.gov.au/";
const SECTION_RE =
  /<section\b[^>]*class="[^"]*\bprojects-list\b[^"]*"[^>]*>([\s\S]*?)<\/section>/gi;
const HEADING_RE = /<h3\b[^>]*>([\s\S]*?)<\/h3>/i;
const ARTICLE_RE = /<article\b[^>]*class="[^"]*\bh-entry\b[^"]*\bproject\b[^"]*"[^>]*>([\s\S]*?)<\/article>/gi;
const NAME_ATTR_RE = /\bdata-project-name="([^"]+)"/i;
const HREF_RE = /<a\b[^>]*\bhref="([^"]+)"/i;
const TIME_RE = /<time\b[^>]*\bdatetime="([^"]+)"[^>]*>/i;
const SUMMARY_RE = /class="[^"]*\bcard-summary\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i;
const IMAGE_RE = /\bdata-src="(https?:\/\/[^"]+)"/i;
const TEMPLATE_RE = /<%-|%>/;

function decodeAttr(value) {
  return htmlToText(`<span>${value}</span>`);
}

function sectionStatus(heading) {
  const text = htmlToText(heading).toLowerCase();
  if (text.includes("open")) return "Open";
  if (text.includes("progress")) return "In progress";
  if (text.includes("upcoming")) return "Upcoming";
  if (text.includes("closed") || text.includes("completed")) return "Closed";
  return htmlToText(heading) || "Project";
}

function projectIdFromLink(link) {
  try {
    const { pathname } = new URL(link, HOME_URL);
    const slug = pathname.replace(/^\/+|\/+$/g, "") || "home";
    return `merri-bek-conversations:${slugify(slug)}`;
  } catch {
    return `merri-bek-conversations:${slugify(link)}`;
  }
}

function dateToIso(datetime) {
  if (!datetime) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(datetime)) {
    return new Date(`${datetime}T12:00:00.000Z`).toISOString();
  }
  const parsed = new Date(datetime);
  return Number.isNaN(parsed.valueOf()) ? undefined : parsed.toISOString();
}

export function merriBekConversationsHtmlToItems(html) {
  const items = [];
  const seen = new Set();

  for (const sectionMatch of html.matchAll(SECTION_RE)) {
    const section = sectionMatch[1];
    const heading = HEADING_RE.exec(section)?.[1] ?? "";
    const status = sectionStatus(heading);

    for (const articleMatch of section.matchAll(ARTICLE_RE)) {
      const article = articleMatch[0];
      const nameAttr = NAME_ATTR_RE.exec(article)?.[1] ?? "";
      if (!nameAttr || TEMPLATE_RE.test(nameAttr) || TEMPLATE_RE.test(article)) continue;

      const title = decodeAttr(nameAttr) || htmlToText(articleMatch[1]);
      const href = HREF_RE.exec(article)?.[1];
      if (!title || !href || href === "#") continue;

      const link = new URL(href, HOME_URL).href;
      const id = projectIdFromLink(link);
      if (seen.has(id)) continue;
      seen.add(id);

      const summary = htmlToText(SUMMARY_RE.exec(article)?.[1] ?? "");
      const description = [status, summary].filter(Boolean).join(" — ");
      const pubDate = dateToIso(TIME_RE.exec(article)?.[1]);
      const image = IMAGE_RE.exec(article)?.[1];

      items.push({
        id,
        title,
        link,
        description,
        pubDate: pubDate ?? new Date().toISOString(),
        image,
      });
    }
  }

  return items.sort((a, b) => b.pubDate.localeCompare(a.pubDate));
}

export async function fetchMerriBekConversations(fetchImpl = fetch) {
  const response = await fetchImpl(HOME_URL, {
    headers: { "user-agent": "feed-courier/1.0" },
  });
  if (!response.ok) throw new Error(`Conversations Merri-bek returned ${response.status}`);

  const items = merriBekConversationsHtmlToItems(await response.text());
  if (items.length === 0) {
    throw new Error("Conversations Merri-bek returned no open or in-progress projects");
  }

  return {
    title: "Conversations Merri-bek",
    description: "Open and in-progress community engagement projects from Merri-bek City Council",
    siteUrl: HOME_URL,
    items,
  };
}
