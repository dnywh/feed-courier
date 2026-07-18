import test from "node:test";
import assert from "node:assert/strict";

import {
  durrellContentToItems,
  extractCurrentPageContent,
} from "../src/sources/durrell.js";
import { extractStoryblokToken, millStoriesToItems } from "../src/sources/mill.js";

test("extracts Mill's public Storyblok token", () => {
  assert.equal(extractStoryblokToken('data:{sbAccessToken:"public-token",other:true}'), "public-token");
});

test("maps Mill stories into stable feed items", () => {
  const [item] = millStoriesToItems({
    stories: [
      {
        uuid: "story-1",
        full_slug: "blog/example",
        content: {
          title: "An example",
          subtitle: "A useful summary",
          custom_publish_date: "2026-07-01 00:00",
          hero_image: { filename: "https://example.com/image.jpg" },
        },
      },
    ],
  });

  assert.deepEqual(item, {
    id: "mill:story-1",
    title: "An example",
    link: "https://www.mill.com/blog/example",
    description: "A useful summary",
    pubDate: "2026-07-01T00:00:00.000Z",
    image: "https://example.com/image.jpg",
  });
});

test("finds the Current page inside Cargo's preloaded state", () => {
  const state = { pages: { byId: { abc: { purl: "current", content: "<p>Current</p>" } } } };
  const html = `<script>window.__PRELOADED_STATE__=${JSON.stringify(state)}</script>`;
  assert.equal(extractCurrentPageContent(html), "<p>Current</p>");
});

test("creates one Durrell item for each explicitly dated section", () => {
  const content = `
    <column-set><span>Making Robots<br><br>Some details.<br><br>April 2026</span></column-set>
    <hr>
    <column-set><span>Undated experiment<br><br>Some details.</span></column-set>
    <hr>
    <column-set><span>Sketchbooks<br><br>Drawings.<br><br>Dec 2022</span></column-set>
  `;
  const items = durrellContentToItems(content);

  assert.equal(items.length, 2);
  assert.equal(items[0].title, "Making Robots — April 2026");
  assert.equal(items[0].pubDate, "2026-04-01T12:00:00.000Z");
  assert.equal(items[1].id, "durrell-current:dec-2022:sketchbooks");
});
