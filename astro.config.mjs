// Astro build config. output: "static" means every page is pre-rendered at build time — no server.
// MDX enables .mdx content files; React enables client-side islands (LikeButton, SearchFilters, CommentsWidget).
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";

export default defineConfig({
  site: process.env.SITE_URL ?? "https://katkronicles.com",
  integrations: [mdx(), react()],
  output: "static",
  devToolbar: { enabled: false },
  vite: {
    optimizeDeps: {
      // Pre-bundle client-only deps at dev-server start. If Vite only discovers them when a page
      // first loads (fuse.js is used by the Codex alone), it re-bundles mid-session and islands can
      // end up importing stale chunks ("504 Outdated Optimize Dep" / broken hydration).
      include: ["fuse.js"],
    },
  },
});
