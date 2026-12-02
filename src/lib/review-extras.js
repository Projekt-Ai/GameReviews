// Helpers shared by the home page, the Save Files index, the Bestiary and the review layout.
// Review page metadata (developer, playtime, specs, verdict, score...) lives in each review's
// frontmatter; see the reviews schema in src/content/config.js.
import { getCollection } from "astro:content";
import { isInProgressReview } from "./content";
import { THEME_COLORS, isGotyThemed, nextFileColor, publishOrder } from "./file-colors";
import lockedFileColors from "../data/file-colors.json";

// ---- File numbers -----------------------------------------------------------------------------

/**
 * slug → file number for the given (visible) reviews, plus every in-progress draft.
 *  1. A review with `fileNumber` in frontmatter keeps it.
 *  2. Every other review is sorted by pubDate (oldest first) and takes the lowest free numbers.
 *     In-progress drafts (draft + inProgress) are part of this pool, so they hold their number
 *     and nothing shifts when they're published.
 * Numbers pinned by drafts count as taken too, so an unpublished review keeps its slot and other
 * reviews don't shift when it goes live. Two reviews pinning the same number fail the build.
 */
export async function getFileNumbers(visibleReviews) {
  const allReviews = await getCollection("reviews", (entry) => !entry.id.startsWith("_"));
  const seen = new Set(visibleReviews.map((entry) => entry.slug));
  const reviews = [...visibleReviews, ...allReviews.filter((entry) => isInProgressReview(entry) && !seen.has(entry.slug))];
  const taken = new Map(); // number → slug, across drafts and published reviews
  for (const entry of allReviews) {
    const n = entry.data.fileNumber;
    if (n == null) continue;
    if (taken.has(n)) {
      throw new Error(`fileNumber ${n} is set on both "${taken.get(n)}" and "${entry.slug}". Each review needs its own number.`);
    }
    taken.set(n, entry.slug);
  }

  const numbers = new Map();
  for (const entry of reviews) {
    if (entry.data.fileNumber != null) numbers.set(entry.slug, entry.data.fileNumber);
  }

  const pool = reviews
    .filter((entry) => entry.data.fileNumber == null)
    // same pubDate → alphabetical, so ties always number the same way
    .sort((a, b) => a.data.pubDate.valueOf() - b.data.pubDate.valueOf() || a.data.title.localeCompare(b.data.title));
  let next = 1;
  for (const entry of pool) {
    while (taken.has(next)) next++;
    numbers.set(entry.slug, next++);
  }
  return numbers;
}

export function padFileNumber(n) {
  return String(n ?? 0).padStart(2, "0");
}

// ---- File colors ------------------------------------------------------------------------------
// GOTY reviews: their theme color. Everyone else: the color locked in src/data/file-colors.json the
// first time they were published (scripts/assign-file-colors.mjs). Reviews not published yet
// (in-progress drafts, dev-only drafts) get a provisional color that continues the same sequence.

let fileColorsPromise;

/** slug → file color for every review (cached for the whole build). */
export function getFileColors() {
  fileColorsPromise ??= (async () => {
    const all = await getCollection("reviews", (entry) => !entry.id.startsWith("_"));
    const colors = new Map();
    const taken = Object.values(lockedFileColors);
    const unregistered = [];
    for (const entry of all) {
      if (isGotyThemed(entry.data)) colors.set(entry.slug, THEME_COLORS[entry.data.theme]);
      else if (lockedFileColors[entry.slug]) colors.set(entry.slug, lockedFileColors[entry.slug]);
      else unregistered.push(entry);
    }
    unregistered
      .sort((a, b) => publishOrder(
        { pubDate: a.data.pubDate, title: a.data.title },
        { pubDate: b.data.pubDate, title: b.data.title },
      ))
      .forEach((entry) => {
        const color = nextFileColor(taken);
        taken.push(color);
        colors.set(entry.slug, color);
      });
    return colors;
  })();
  return fileColorsPromise;
}

/** The review page's accent: its content theme's color if it has one, otherwise its file color. */
export function contentAccent(theme, fileColor) {
  return THEME_COLORS[theme] ?? fileColor;
}

export function playedPlatform(platforms = []) {
  return platforms.find((p) => p.played)?.name ?? platforms[0]?.name ?? null;
}

// ---- Verdict --------------------------------------------------------------------------------

/**
 * Split rendered review HTML into the article body and the verdict paragraphs, which the layout
 * shows in the Verdict card. The paragraphs are authored in the MDX body inside
 * <div class="landing-note">; the card's title and score come from frontmatter (verdict, score).
 */
export function splitVerdict(html = "") {
  const note = html.match(/<div class="landing-note"[^>]*>([\s\S]*?)<\/div>/);
  if (!note) return { bodyHtml: html, verdictHtml: "" };
  return { bodyHtml: html.replace(note[0], ""), verdictHtml: note[1].trim() };
}

// "Free my boy Tank" → "Free my boy Tank/10" (tolerates a score already written with "/10")
export function formatScore(score) {
  if (!score) return null;
  return `${String(score).replace(/\s*\/\s*10\s*$/, "").trim()}/10`;
}
