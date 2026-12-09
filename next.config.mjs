/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {
    // Keep source resolution and file watching scoped to this extracted project.
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
