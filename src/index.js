import { renderRss } from "./rss.js";
import { fetchDurrell } from "./sources/durrell.js";
import { fetchMerriBekConversations } from "./sources/merriBekConversations.js";
import { fetchMerriBekNews } from "./sources/merriBekNews.js";
import { fetchMill } from "./sources/mill.js";

const SOURCES = {
  mill: { path: "/mill.xml", fetch: fetchMill },
  durrell: { path: "/durrell-current.xml", fetch: fetchDurrell },
  merriNews: { path: "/merri-bek-news.xml", fetch: fetchMerriBekNews },
  merriConversations: {
    path: "/merri-bek-conversations.xml",
    fetch: fetchMerriBekConversations,
  },
};

async function updateSource(env, name) {
  const source = SOURCES[name];
  const previous = await env.FEEDS.get(`feed:${name}`, "json");

  try {
    const fresh = await source.fetch();
    const feed = { ...fresh, fetchedAt: new Date().toISOString() };
    await Promise.all([
      env.FEEDS.put(`feed:${name}`, JSON.stringify(feed)),
      env.FEEDS.put(
        `status:${name}`,
        JSON.stringify({ ok: true, checkedAt: feed.fetchedAt, itemCount: feed.items.length }),
      ),
    ]);
    return feed;
  } catch (error) {
    const checkedAt = new Date().toISOString();
    await env.FEEDS.put(
      `status:${name}`,
      JSON.stringify({ ok: false, checkedAt, error: String(error?.message ?? error) }),
    );
    if (previous) return previous;
    throw error;
  }
}

async function getFeed(env, name) {
  return (await env.FEEDS.get(`feed:${name}`, "json")) ?? updateSource(env, name);
}

async function refreshAll(env) {
  return Promise.allSettled(Object.keys(SOURCES).map((name) => updateSource(env, name)));
}

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const match = Object.entries(SOURCES).find(([, source]) => source.path === url.pathname);

    if (match) {
      const [name] = match;
      try {
        const feed = await getFeed(env, name);
        return new Response(renderRss(feed, url.href), {
          headers: {
            "content-type": "application/rss+xml; charset=utf-8",
            "cache-control": "public, max-age=300",
          },
        });
      } catch (error) {
        return json({ error: String(error?.message ?? error) }, 502);
      }
    }

    if (url.pathname === "/health.json") {
      const statuses = Object.fromEntries(
        await Promise.all(
          Object.keys(SOURCES).map(async (name) => [
            name,
            (await env.FEEDS.get(`status:${name}`, "json")) ?? { ok: null, checkedAt: null },
          ]),
        ),
      );
      return json({ service: "feed-courier", statuses });
    }

    if (url.pathname === "/" || url.pathname === "") {
      return json({
        service: "feed-courier",
        schedule: "Daily at 12:00 UTC",
        feeds: Object.fromEntries(
          Object.entries(SOURCES).map(([name, source]) => [name, new URL(source.path, url).href]),
        ),
        health: new URL("/health.json", url).href,
      });
    }

    return json({ error: "Not found" }, 404);
  },

  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(refreshAll(env));
  },
};
