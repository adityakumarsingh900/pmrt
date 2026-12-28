import type { NextConfig } from "next";

// Files named `page.dev.tsx` are routes only in development and in test builds.
const showDevPages =
  process.env.NODE_ENV === "development" || process.env.COMPONENT_PREVIEW === "1";

const nextConfig: NextConfig = {
  // Stop `next dev` from writing AGENTS.md. This repo keeps its instructions in CLAUDE.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  pageExtensions: showDevPages ? ["dev.tsx", "tsx", "ts"] : ["tsx", "ts"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
