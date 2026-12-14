import type { NextConfig } from "next";

// cacheComponents is OFF on purpose, so we can use the classic rendering
// options from the course in every page:
//   SSR: fetch(url, { cache: "no-store" })
//   SSG: fetch(url, { cache: "force-cache" }) or a page with no data
//   ISR: export const revalidate = 60
const nextConfig: NextConfig = {
  devIndicators: false,
};

export default nextConfig;
