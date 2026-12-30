/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  poweredByHeader: false,
  // OG cards render Bangla from bundled fonts via fontconfig (lib/og.tsx);
  // the font files and logo must ship inside the serverless function.
  outputFileTracingIncludes: {
    "/opengraph-image": ["./assets/**/*", "./public/logo-primary-transparent.png"],
    "/[username]/opengraph-image": ["./assets/**/*", "./public/logo-primary-transparent.png", "./public/avatars/**/*"],
    "/[username]/twitter-image": ["./assets/**/*", "./public/logo-primary-transparent.png", "./public/avatars/**/*"],
    "/letters/[id]/opengraph-image": ["./assets/**/*", "./public/logo-primary-transparent.png"],
  },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Frame-Options", value: "DENY" }] }];
  },
};
export default config;
