const BLOG_URL = "https://www.mill.com/blog";
const STORYBLOK_URL = "https://api-us.storyblok.com/v2/cdn/stories";

export function extractStoryblokToken(html) {
  const match = html.match(/sbAccessToken:\s*["']([^"']+)["']/);
  if (!match) throw new Error("Mill's public Storyblok token was not found");
  return match[1];
}

export function millStoriesToItems(payload) {
  if (!Array.isArray(payload?.stories)) {
    throw new Error("Mill's Storyblok response did not contain stories");
  }

  return payload.stories
    .filter((story) => story?.content?.title && story?.full_slug)
    .map((story) => {
      const content = story.content;
      const date = content.custom_publish_date
        ? new Date(`${content.custom_publish_date.replace(" ", "T")}Z`)
        : new Date(story.first_published_at ?? story.published_at);

      return {
        id: `mill:${story.uuid ?? story.full_slug}`,
        title: content.title.trim(),
        link: new URL(story.full_slug, "https://www.mill.com/").href,
        description: (content.subtitle ?? content.seo?.description ?? "").trim(),
        pubDate: Number.isNaN(date.valueOf()) ? new Date().toISOString() : date.toISOString(),
        image: content.hero_image?.filename || content.seo?.og_image || undefined,
      };
    });
}

export async function fetchMill(fetchImpl = fetch) {
  const pageResponse = await fetchImpl(BLOG_URL, {
    headers: { "user-agent": "feed-courier/1.0" },
  });
  if (!pageResponse.ok) throw new Error(`Mill page returned ${pageResponse.status}`);

  const token = extractStoryblokToken(await pageResponse.text());
  const apiUrl = new URL(STORYBLOK_URL);
  apiUrl.searchParams.set("token", token);
  apiUrl.searchParams.set("content_type", "blog_page");
  apiUrl.searchParams.set("sort_by", "content.custom_publish_date:desc");
  apiUrl.searchParams.set("per_page", "10");

  const apiResponse = await fetchImpl(apiUrl, {
    headers: { "user-agent": "feed-courier/1.0" },
    redirect: "follow",
  });
  if (!apiResponse.ok) throw new Error(`Mill Storyblok API returned ${apiResponse.status}`);

  const items = millStoriesToItems(await apiResponse.json());
  if (items.length === 0) throw new Error("Mill returned no published articles");

  return {
    title: "Mill blog",
    description: "New articles and announcements from Mill",
    siteUrl: BLOG_URL,
    items,
  };
}
