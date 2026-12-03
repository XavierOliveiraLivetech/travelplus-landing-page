import type { NextConfig } from "next";

/**
 * GITHUB_PAGES=true builds a fully static site (./out) for GitHub Pages.
 * NEXT_PUBLIC_BASE_PATH is the repo sub-path, e.g. "/travelplus-landing-page".
 * Without these, the normal standalone server build is produced.
 */
const isStaticExport = process.env.GITHUB_PAGES === "true";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  // Dev only: lets a phone on the LAN load the dev server by IP for testing.
  allowedDevOrigins: ["192.168.2.110", "100.81.61.120"],
  /**
   * Server routes (payments, ifthenpay callback) are named `route.api.ts`.
   * The static GitHub Pages build has no server, so it leaves the `api.ts`
   * extension out and those files are simply ignored there.
   */
  pageExtensions: isStaticExport ? ["tsx", "ts", "jsx", "js"] : ["tsx", "ts", "jsx", "js", "api.ts"],
  // Lets the /aderir form know there is no payments API (static demo build).
  env: { NEXT_PUBLIC_PAGAMENTOS_DEMO: isStaticExport ? "true" : "false" },
  ...(isStaticExport
    ? { output: "export", trailingSlash: true, basePath }
    : { output: "standalone" }),
  images: {
    unoptimized: isStaticExport,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;
