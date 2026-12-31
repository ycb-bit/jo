import type { NextConfig } from "next";
import path from "node:path";

// The Node entry of the Firebase JS SDK loads @grpc/grpc-js and protobufjs,
// which call `new Function` at import time. workerd blocks that, so SSR must
// use the browser build of Firestore (the same one the browser uses).
const firestoreBrowserBuild = path.resolve(__dirname, "node_modules/@firebase/firestore/dist/index.esm2017.js");

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  turbopack: {
    resolveAlias: {
      "firebase/firestore": firestoreBrowserBuild,
      "@firebase/firestore": firestoreBrowserBuild,
    },
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      "firebase/firestore": firestoreBrowserBuild,
      "@firebase/firestore": firestoreBrowserBuild,
    };
    return config;
  },
  // jose ships a workerd build that Next's trace does not pick up. Include it
  // so the Cloudflare Workers bundle can resolve it.
  outputFileTracingIncludes: {
    "/*": ["./node_modules/jwks-rsa/node_modules/jose/dist/browser/**/*"],
  },
  images: {
    // Firebase Storage download URLs are signed and long-lived per object, so
    // we allow that host through the optimizer. Keeping optimization on
    // (rather than `unoptimized: true`) is what gives us lazy loading,
    // responsive sizing and no layout shift on real product photography.
    remotePatterns: [
      { protocol: "https", hostname: "firebasestorage.googleapis.com" },
      { protocol: "https", hostname: "storage.googleapis.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
    // Legacy inline data-URI swatches bypass the optimizer in ProductImage;
    // this keeps next/image from rejecting them if one is ever passed through.
    dangerouslyAllowSVG: false,
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
