import test from "node:test";
import assert from "node:assert/strict";

import { renderRss } from "../src/rss.js";

test("renders valid RSS-shaped XML and escapes source text", () => {
  const rss = renderRss(
    {
      title: "A & B",
      description: "Updates",
      siteUrl: "https://example.com",
      fetchedAt: "2026-07-18T12:00:00.000Z",
      items: [
        {
          id: "item-1",
          title: "One < two",
          link: "https://example.com/one",
          description: "An & item",
          pubDate: "2026-07-18T12:00:00.000Z",
        },
      ],
    },
    "https://feeds.example.com/feed.xml",
  );

  assert.match(rss, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(rss, /<title>A &amp; B<\/title>/);
  assert.match(rss, /<title>One &lt; two<\/title>/);
  assert.match(rss, /<guid isPermaLink="false">item-1<\/guid>/);
});
