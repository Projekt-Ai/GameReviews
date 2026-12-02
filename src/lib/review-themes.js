// Per-theme options for the review page (colors live in src/styles/layouts/review-themes.css).
//
//   introLabel     small pixel label above the article ("▶ Side A")
//   verdictLabel   replaces "Verdict" on the verdict card ("▶ Side B · Verdict")
//   overlayHeader  the hero runs to the top of the page with the site header floating over it
//                  (the header turns solid once you scroll)

export const REVIEW_THEME_OPTIONS = {
  cassette: {
    introLabel: "Side A",
    verdictLabel: "Side B · Verdict",
    overlayHeader: true,
  },
};

export function reviewThemeOptions(theme) {
  return REVIEW_THEME_OPTIONS[theme] ?? {};
}
