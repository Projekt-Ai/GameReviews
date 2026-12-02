// "Now Loading" (I'm Excited) load stages, shared by the index page and the impressions layout.
// Wishlist → Coming Soon → Demo Played → Early Access → Reviewed (a published review exists).

export const LOAD_STAGES = [
  { key: "Wishlist", label: "Wishlist", color: "#b98cff", progress: 20 },
  { key: "Coming Soon", label: "Coming soon", color: "#38bdf8", progress: 40 },
  { key: "Demo Played", label: "Demo played", color: "#4ade80", progress: 60 },
  { key: "Early Access", label: "Early access", color: "#facc15", progress: 80 },
  { key: "Reviewed", label: "Reviewed", color: "#ff8fcf", progress: 100 },
];

export function stageFor(key) {
  return LOAD_STAGES.find((s) => s.key === key) ?? LOAD_STAGES[0];
}

// the entry's full review: the `review` frontmatter slug, or a published review with the same title
export function findReviewFor(entry, reviews) {
  return (
    (entry.data.review && reviews.find((r) => r.slug === entry.data.review)) ||
    reviews.find((r) => r.data.title.toLowerCase() === entry.data.title.toLowerCase()) ||
    null
  );
}

export function loadText(stage) {
  return stage.progress === 100 ? "Load complete" : `Loading… ${stage.progress}%`;
}
