import type { NextConfig } from "next";

// Load Node.js compatibility fixes for SSR
require("./node-compat.cjs");

const nextConfig: NextConfig = {
  devIndicators: false,
};

export default nextConfig;
