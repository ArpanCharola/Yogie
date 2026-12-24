import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  redirects: async () => [
    { source: "/music/aadat-modd-ep", destination: "/music/aadat-modd", permanent: true },
  ],
  headers: async () => [
    {
      source: "/img/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
  ],
};

export default nextConfig;
