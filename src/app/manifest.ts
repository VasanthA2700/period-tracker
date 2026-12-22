import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cycle",
    short_name: "Cycle",
    description: "A private period and cycle tracker. Your data stays on your phone.",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#f43f5e",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
