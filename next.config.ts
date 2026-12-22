import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// GitHub Pages serves this repo at /seisho-study. Local dev and a root custom
// domain leave the path empty. The Pages workflow sets the value from the
// site's configured base path.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function nextConfig(phase: string): NextConfig {
  return {
    output: "export",
    trailingSlash: true,
    ...(basePath ? { basePath } : {}),
    ...(phase === PHASE_DEVELOPMENT_SERVER
      ? { instrumentationClientInject: ["./src/design-inspector/client.ts"] }
      : {}),
  };
}
