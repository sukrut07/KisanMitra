export default {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  outputFileTracingRoot: process.cwd(),
  async rewrites() {
    const apiOrigin =
      process.env.API_ORIGIN ||
      (process.env.VERCEL ? "" : "http://127.0.0.1:8000");
    if (!apiOrigin) return [];
    return [
      {
        source: "/api/v1/:path*",
        destination: apiOrigin.replace(/\/$/, "") + "/api/v1/:path*",
      },
    ];
  },
};
