import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 允许跨域请求 WeWe RSS
  async rewrites() {
    return [
      {
        source: "/api/rss/:path*",
        destination: `${process.env.WEWE_RSS_BASE_URL}/:path*`,
      },
    ];
  },
};

export default nextConfig;
