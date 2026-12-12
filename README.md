# Feed Courier

A small Cloudflare Worker that bridges websites without usable RSS into feeds any compatible reader can subscribe to:

- Mill's latest ten published articles
- Newly dated sections on Durrell Bishop's Current page
- Merri-bek City Council news and public notices
- Open and in-progress projects on Conversations Merri-bek

Each source adapter is a bridge: scrape or call a public page, normalise items, and emit RSS. The Worker refreshes all sources every day at 12:00 UTC. Cloudflare KV stores the most recent successful result, so a temporary source failure does not empty a feed.

Instagram is intentionally omitted. It can be added later as an isolated source without changing the reliable feeds.

If a site already exposes RSS (for example NationBuilder blogs at `/page-slug.rss`), subscribe there directly — Feed Courier is for the gaps.

## Deployed feed addresses

Subscribe to these in your RSS reader:

```text
https://feed-courier.dw-552.workers.dev/mill.xml
https://feed-courier.dw-552.workers.dev/durrell-current.xml
https://feed-courier.dw-552.workers.dev/merri-bek-news.xml
https://feed-courier.dw-552.workers.dev/merri-bek-conversations.xml
```

The service status is available at <https://feed-courier.dw-552.workers.dev/health.json>.

## Local development

```sh
npm install
npm test
npm run check:live
npm run dev
```

The first local request needs a KV binding. Wrangler supplies a local KV implementation while developing.

## Redeploying

The checked-in configuration points to the existing Cloudflare KV namespace. After making a change:

```sh
npm test
npm run check:live
npm run deploy
```

If this project is moved to another Cloudflare account, create a new namespace with `npx wrangler kv namespace create FEEDS` and replace the KV ID in `wrangler.jsonc` before deploying.

## Editing a source

Each source adapter lives in `src/sources`. An adapter returns feed metadata and an array of items with stable IDs. Failures are isolated per source, and the last successful feed remains available from KV.

The parser tests use small representative fixtures. Run `npm run check:live` after editing a source to confirm that the current public site still matches the parser.
