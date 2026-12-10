import type { NextConfig } from "next";

// Cache Components is off: the builder and generated apps read live, user-owned
// data on every request, so pages are rendered dynamically instead of cached.
const nextConfig: NextConfig = {
  // Hide the idle Next.js badge so screenshots and the demo show only the app.
  devIndicators: false,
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
