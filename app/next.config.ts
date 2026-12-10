import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Relate loads a native library; keep it out of the server bundle.
  serverExternalPackages: ["@relate/relate", "koffi", "@huggingface/transformers", "onnxruntime-node", "sharp"],
  cacheComponents: true,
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
