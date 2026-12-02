// Helpers shared by the home page, the Save Files index, the Bestiary and the review layout.
// Review page metadata (developer, playtime, specs, verdict, score...) lives in each review's
// frontmatter; see the reviews schema in src/content/config.js.
import { getCollection } from "astro:content";
import { isInProgressReview } from "./content";

// ---- File numbers & accent colors -------------------------------------------------------------

// theme → accent; reviews without a theme get a stable color from FALLBACK_ACCENTS by file number
const THEME_ACCENTS = {
  cassette: "#b98cff",
  barrel: "#d9a35f",
  e33: "#e8c96b",
  metaphor: "#ff6b6b",
  xc3: "#4fd1e8",
  wilds: "#7ee0a1",
};
const FALLBACK_ACCENTS = ["#ff9a3d", "#ff6b8b", "#7ee0a1", "#4fd1e8", "#ff8fcf"];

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

export function reviewAccent(entryOrTheme, fileNumber = 0) {
  const theme = typeof entryOrTheme === "string" ? entryOrTheme : entryOrTheme?.data?.theme;
  return THEME_ACCENTS[theme] ?? FALLBACK_ACCENTS[(Math.max(1, fileNumber) - 1) % FALLBACK_ACCENTS.length];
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
