import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 画面はすべてログイン中の参加者ごとに変わるので、Cache Components は使わない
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
