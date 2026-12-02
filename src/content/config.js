// Zod schemas that Astro validates every piece of content frontmatter against.
// This file is the source of truth — adding or renaming a field here affects every review/boss feature.
import { defineCollection, z } from "astro:content";

const platformSchema = z.object({
  name: z.string(),
  played: z.boolean().optional(),
});

const reviews = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    heroImage: z.string().optional(),
    // content styling for the review page. A GOTY review's theme color is also its file color;
    // other reviews get a file color locked on first publish (src/data/file-colors.json, src/lib/file-colors.js)
    theme: z.enum(["default", "e33", "metaphor", "xc3", "cassette", "barrel", "wilds"]).optional(),
    // feature: true adds the .featured CSS modifier (larger card treatment on listing pages)
    feature: z.boolean().optional(),
    // only one review should have highlight: true — drives the "Year's Highlight" panel on the home page
    highlight: z.boolean().default(false),
    featured: z.boolean().default(false),
    comments: z.boolean().default(true),
    draft: z.boolean().default(false),
    // with draft: true, shows the review on Save Files as an unfinished save file: title, genres and
    // file number only, no link. It also takes its file number from the pool (by pubDate), so
    // publishing it later doesn't renumber anything.
    inProgress: z.boolean().default(false),
    // presence of gotyYear is what makes a review appear in the GOTY carousel on the home page
    gotyYear: z.number().int().optional(),
    // "FILE 01"-style number. Set it to pin a review's number (drafts keep theirs reserved too);
    // reviews without one fill the remaining numbers in pubDate order. See getFileNumbers in review-extras.js.
    fileNumber: z.number().int().positive().optional(),
    platforms: z.array(platformSchema).optional(),
    genres: z.array(z.string()).optional(),
    release: z.string().optional(),
    price: z.string().optional(),
    headline: z.string().optional(),
    blurb: z.string().optional(),
    imageCredit: z.string().optional(),
    related: z.array(z.string()).optional(),

    // ---- review page sidebar / verdict (ReviewLayout.astro). Every field is optional; blank ones hide. ----
    // Game Info box (platforms + price come from the fields above)
    developer: z.string().optional(),
    publisher: z.string().optional(),
    releaseDate: z.string().optional(), // full date for Game Info; cards keep using the shorter `release`
    // How I Played box + hero byline ("By Kat · ~16 hours in")
    playtime: z.string().optional(),
    playedOn: z.string().optional(), // defaults to the first platform marked played: true
    difficulty: z.string().optional(),
    completion: z.string().optional(),
    // System Specs box: only shown when present
    specs: z
      .object({
        os: z.string().optional(),
        cpu: z.string().optional(),
        gpu: z.string().optional(),
        ram: z.string().optional(),
      })
      .optional(),
    // Verdict card title; its paragraphs stay in the body's <div class="landing-note">
    verdict: z.string().optional(),
    // Final Score bar, written without the "/10" (the layout adds it)
    score: z.string().optional(),
    // the pixel stamp on the review hero and the Save Files preview: defaults to "Cleared";
    // any text replaces it (e.g. "Recorded"), false hides it
    stamp: z.union([z.string().min(1), z.literal(false)]).optional(),
  }),
});

const bossfeatures = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    heroImage: z.string().optional(),
    draft: z.boolean().default(false),
    // boss features default comments off (unlike reviews); enable per-post by setting comments: true
    comments: z.boolean().default(false),
    featured: z.boolean().default(false),
    game: z.string(),
    bossType: z.enum(["Story Boss", "Optional", "Mini-Boss", "Challenge", "Encounter"]),
    attempts: z.number().int().optional(),
    verdict: z.string().optional(),
    verdictTone: z.enum(["positive", "negative", "mixed"]).optional(),
    verdictText: z.string().optional(),
    // the pixel stamp in the hero: defaults to "Defeated"; any text replaces it, false hides it
    stamp: z.union([z.string().min(1), z.literal(false)]).optional(),
    // Light = demo content. The Bestiary starts every game at "Hide all" (readers raise it per game);
    // the home page's Side Quests card still shows the newest Light feature. See public/js/boss-spoiler-filter.js
    spoilerLevel: z.enum(["Light", "Mild", "Heavy", "Finale"]).default("Light"),
    hoursIn: z.string().optional(),
    chapter: z.string().optional(),
    platforms: z.array(platformSchema).optional(),
    blurb: z.string().optional(),
    imageCredit: z.string().optional(),
    tags: z.array(z.string()).optional(),
  }),
});

const excited = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    heroImage: z.string().optional(),
    draft: z.boolean().default(false),
    comments: z.boolean().default(true),
    // "Demo Played" = hands-on impressions; "Wishlist" = pure anticipation; "Early Access" = ongoing
    status: z.enum(["Demo Played", "Wishlist", "Early Access", "Coming Soon"]).default("Wishlist"),
    // slug of the full review, once there is one: Now Loading shows "Load complete" + "Continue to FILE nn".
    // Without it, a published review with the same title is matched automatically.
    review: z.string().optional(),
    developer: z.string().optional(),
    releaseDate: z.string().optional(),
    platforms: z.array(platformSchema).optional(),
    genres: z.array(z.string()).optional(),
    headline: z.string().optional(),
    blurb: z.string().optional(),
    imageCredit: z.string().optional(),
  }),
});

export const collections = {
  reviews,
  bossfeatures,
  excited,
};
