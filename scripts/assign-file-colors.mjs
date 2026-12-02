// Locks a file color for every newly published review into src/data/file-colors.json.
// Runs automatically before `npm run dev` and `npm run build` (predev / prebuild in package.json).
//
// A review gets its color the first time it counts as published (draft isn't true and its pubDate
// has arrived), using the same rule as the live site. Existing entries are never changed, so a
// color stays the same forever; edit the JSON by hand if you want a different one.
// GOTY reviews with a theme use their theme color instead and aren't added here.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isGotyThemed, nextFileColor, publishOrder } from "../src/lib/file-colors.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const reviewsDir = join(root, "src/content/reviews");
const registryPath = join(root, "src/data/file-colors.json");

// top-level `key: value` scalars from the frontmatter block (enough for slug/draft/pubDate/gotyYear/theme)
function readFrontmatter(text) {
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const data = {};
  if (!block) return data;
  for (const line of block[1].split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z][\w-]*):\s*(.*?)\s*(?:#.*)?$/);
    if (!m || m[2] === "") continue;
    let value = m[2];
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    data[m[1]] = value;
  }
  return data;
}

const registry = existsSync(registryPath) ? JSON.parse(readFileSync(registryPath, "utf8")) : {};
const now = new Date();

const published = readdirSync(reviewsDir)
  .filter((file) => file.endsWith(".mdx") && !file.startsWith("_"))
  .map((file) => {
    const fm = readFrontmatter(readFileSync(join(reviewsDir, file), "utf8"));
    return {
      slug: fm.slug || basename(file, ".mdx").toLowerCase().replace(/\s+/g, "-"),
      title: fm.title || file,
      draft: fm.draft === "true",
      pubDate: new Date(fm.pubDate),
      gotyYear: fm.gotyYear ? Number(fm.gotyYear) : undefined,
      theme: fm.theme,
    };
  })
  .filter((r) => !r.draft && !Number.isNaN(r.pubDate.valueOf()) && r.pubDate <= now);

const added = [];
for (const review of published.sort(publishOrder)) {
  if (registry[review.slug] || isGotyThemed(review)) continue;
  registry[review.slug] = nextFileColor(Object.values(registry));
  added.push(`${registry[review.slug]}  ${review.title}`);
}

if (added.length > 0) {
  writeFileSync(registryPath, JSON.stringify(registry, null, 2) + "\n");
  console.log(`file colors: locked ${added.length} new color(s) in src/data/file-colors.json`);
  for (const line of added) console.log(`  ${line}`);
}
