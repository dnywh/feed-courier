import test from "node:test";
import assert from "node:assert/strict";

import {
  durrellContentToItems,
  extractCurrentPageContent,
} from "../src/sources/durrell.js";
import { merriBekConversationsHtmlToItems } from "../src/sources/merriBekConversations.js";
import {
  merriBekNewsHtmlToItems,
  parseMerriNewsDate,
} from "../src/sources/merriBekNews.js";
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

test("parses Merri-bek News card dates", () => {
  assert.equal(parseMerriNewsDate("04 Dec 2026"), "2026-12-04T12:00:00.000Z");
  assert.equal(parseMerriNewsDate("30 Nov 2026"), "2026-11-30T12:00:00.000Z");
});

test("maps Merri-bek News listing cards into stable feed items", () => {
  const html = `
    <ul class="collection">
      <li class='collection__item'><a class='card card is-horizontal is-yellow' href='/my-council/news-and-publications/news/mayoral-election-meeting-2026/'>
        <div class='card__content'>
          <h4>Mayoral election meeting</h4>
          <p class='card__meta'>03 Dec 2026</p>
          <p class='card__description'>Merri-bek City Council will hold a Mayoral Election meeting.</p>
        </div>
        <div class="card__image"><img src='/globalassets/website-merri-bek/areas/my-council/news-and-publications/news/mayoral-election-2026.jpg' alt='Mayoral election meeting'></div>
      </a></li>
      <li class='collection__item'><a class='card card is-horizontal is-yellow' href='/my-council/news-and-publications/news/proposed-sale/'>
        <div class='card__content'>
          <h4>Proposed Sale of Land &amp; Easement</h4>
          <p class='card__meta'>01 Dec 2026</p>
          <p class='card__description'>Council gives notice of its intention to sell land.</p>
        </div>
      </a></li>
    </ul>
  `;

  const items = merriBekNewsHtmlToItems(html);
  assert.equal(items.length, 2);
  assert.deepEqual(items[0], {
    id: "merri-bek-news:my-council-news-and-publications-news-mayoral-election-meeting-2026",
    title: "Mayoral election meeting",
    link: "https://www.merri-bek.vic.gov.au/my-council/news-and-publications/news/mayoral-election-meeting-2026/",
    description: "Merri-bek City Council will hold a Mayoral Election meeting.",
    pubDate: "2026-12-03T12:00:00.000Z",
    image:
      "https://www.merri-bek.vic.gov.au/globalassets/website-merri-bek/areas/my-council/news-and-publications/news/mayoral-election-2026.jpg",
  });
  assert.equal(items[1].title, "Proposed Sale of Land & Easement");
  assert.equal(items[1].image, undefined);
});

test("maps Conversations Merri-bek open and in-progress cards, skipping templates", () => {
  const html = `
    <section class="hive-block projects-list">
      <h3 class="ljs">Open projects</h3>
      <div class="cards">
        <article class="h-entry project card" data-project-name="Lorne Street Reserve Disc Golf Trial">
          <a href="https://conversations.merri-bek.vic.gov.au/disc-golf">
            <div class="card-img-inner b-lazy" data-src="https://example.com/disc.jpg"></div>
            <small class="card-date">Last updated: <time class="dt-updated" datetime="2026-12-03">3 Dec 2026</time></small>
            <h4 class="card-heading p-name ljs">Lorne Street Reserve Disc Golf Trial</h4>
            <p class="card-summary p-summary ljs">Let us know your thoughts on the temporary disc golf course.</p>
          </a>
        </article>
        <article class="h-entry project card" data-project-name="<%-projectName%>">
          <a href="#"><h4><%-projectName%></h4><p class="card-summary"><%-projectDescription%></p></a>
        </article>
      </div>
    </section>
    <section class="hive-block projects-list">
      <h3 class="ljs">In progress</h3>
      <div class="cards">
        <article class="h-entry project card" data-project-name="Local Law Review 2026">
          <a href="/local-law-review-2026">
            <small class="card-date">Last updated: <time class="dt-updated" datetime="2026-11-30">30 Nov 2026</time></small>
            <h4 class="card-heading p-name ljs">Local Law Review 2026</h4>
            <p class="card-summary p-summary ljs">Share your feedback on the draft Merri-bek General Local Law</p>
          </a>
        </article>
      </div>
    </section>
  `;

  const items = merriBekConversationsHtmlToItems(html);
  assert.equal(items.length, 2);
  assert.equal(items[0].id, "merri-bek-conversations:disc-golf");
  assert.equal(items[0].title, "Lorne Street Reserve Disc Golf Trial");
  assert.equal(items[0].description, "Open — Let us know your thoughts on the temporary disc golf course.");
  assert.equal(items[0].pubDate, "2026-12-03T12:00:00.000Z");
  assert.equal(items[0].image, "https://example.com/disc.jpg");
  assert.equal(items[1].id, "merri-bek-conversations:local-law-review-2026");
  assert.equal(items[1].link, "https://conversations.merri-bek.vic.gov.au/local-law-review-2026");
  assert.match(items[1].description, /^In progress —/);
});
