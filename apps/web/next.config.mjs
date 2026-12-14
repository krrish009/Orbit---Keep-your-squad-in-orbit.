export default {
  devIndicators: false,
  transpilePackages: ["@orbit/ui", "@orbit/shared-types", "@orbit/game-engine"],
  async redirects() {
    if (
      process.env.NODE_ENV !== "development" ||
      (process.env.APP_ORIGIN &&
        process.env.APP_ORIGIN !== "http://localhost:3000")
    )
      return [];
    return [
      {
        source: "/",
        has: [{ type: "host", value: "127[.]0[.]0[.]1" }],
        destination: "http://localhost:3000/",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://127.0.0.1:4000/api/:path*",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
