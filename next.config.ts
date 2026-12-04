import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Every page in this app depends on the authenticated user (cookies()),
  // so there's nothing to statically cache — Cache Components just adds
  // Suspense ceremony for no benefit here.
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
