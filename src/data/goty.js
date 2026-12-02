const goty = {
  year: 2026,
  winner: null, // set to the exact title string when decided
  description: null, // optional line under the heading: what this award means on the site
  announceDate: null, // optional, e.g. "December 31" → "To be announced December 31."
  nominees: [
    {
      title: "Homura Hime",
      slug: "homura-hime-review-style-is-its-own-ceiling",
      thumbnail: null,   // fallback if no slug
      platform: null,    // fallback if no slug
      releaseDate: null, // fallback if no slug
      note: "Family Friendly Bayonetta",        // personal thoughts
    },
    {
      title: "Motorslice",
      slug: "motorslice-review-a-slice-of-p",
      thumbnail: null,   // fallback if no slug
      platform: null,    // fallback if no slug
      releaseDate: null, // fallback if no slug
      note: "It is a janky parkour game, and we love it for it.",        // personal thoughts
    },
    {
      title: "Pragmata",
      slug: null,
      thumbnail: null,
      platform: null,
      releaseDate: null,
      developer: null, // shown under the title (reviewed nominees use their review's frontmatter)
      publisher: null,
      note: null,
    },
    {
      title: "Stonemachia",
      slug: null,
      thumbnail: null,
      platform: null,
      releaseDate: null,
      developer: null, // shown under the title (reviewed nominees use their review's frontmatter)
      publisher: null,
      note: null,
    },
    {
      title: "Dinoblade",
      slug: "dinoblade-review-survival-of-the-sharpest",
      thumbnail: null,
      platform: null,
      releaseDate: null,
      note: null,
    },
    {
      title: "Ocarina of Time",
      slug: null,
      thumbnail: null,
      platform: null,
      releaseDate: null,
      developer: null, // shown under the title (reviewed nominees use their review's frontmatter)
      publisher: null,
      note: null,
    },
  ],
};

export default goty;
