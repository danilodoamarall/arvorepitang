import type { NextConfig } from "next";
import path from "node:path";

const screenGuard = "./scripts/canvas-portal-loader.mjs";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.tsx": {
        condition: {
          all: [
            "development",
            { path: /(^|\/)src\/canvas-screens\/screens\/[^/]+\.tsx$/ },
          ],
        },
        loaders: [screenGuard],
      },
    },
  },
  webpack(config, { dev }) {
    if (dev) {
      config.module.rules.push({
        test: /[\\/]src[\\/]canvas-screens[\\/]screens[\\/][^\\/]+\.tsx$/,
        enforce: "pre",
        loader: path.resolve(screenGuard),
      });
    }
    return config;
  },
  // The local agent connection has no endpoint in the exported site.
  ...(process.env.NODE_ENV === "development"
    ? { pageExtensions: ["dev.ts", "tsx", "ts", "jsx", "js"] }
    : { output: "export" as const }),
  staticPageGenerationTimeout: 180,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.ytimg.com",
        pathname: "/vi/**",
      },
    ],
  },
};

export default nextConfig;
