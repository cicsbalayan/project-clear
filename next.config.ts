import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // The ledger is managed in the CICS Membership console now; old admin
  // bookmarks land there.
  async redirects() {
    return [
      {
        source: "/admin/:path*",
        destination: "https://cics-membership-admin.vercel.app/dashboard/ledger",
        permanent: false,
      },
    ]
  },
  partialPrefetching: true,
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
