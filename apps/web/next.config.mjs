const backend = process.env.NEXT_PUBLIC_ORBIT_BACKEND;
if (backend) {
  const url = new URL(backend);
  if (url.protocol !== "https:" || backend !== url.origin)
    throw Error(
      "NEXT_PUBLIC_ORBIT_BACKEND must be an HTTPS origin without a trailing slash",
    );
}

export default {
  devIndicators: false,
  env: { ORBIT_PENDING: process.env.VERCEL && !backend ? "1" : "0" },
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
    if (process.env.VERCEL && !backend) return [];
    return [
      {
        source: "/api/:path*",
        destination: `${backend || "http://127.0.0.1:4000"}/api/:path*`,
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
