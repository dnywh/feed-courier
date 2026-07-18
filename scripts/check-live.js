import { fetchDurrell } from "../src/sources/durrell.js";
import { fetchMill } from "../src/sources/mill.js";

for (const [name, load] of [
  ["Mill", fetchMill],
  ["Durrell Current", fetchDurrell],
]) {
  const feed = await load();
  console.log(`${name}: ${feed.items.length} items`);
  for (const item of feed.items.slice(0, 3)) console.log(`  - ${item.title}`);
}
