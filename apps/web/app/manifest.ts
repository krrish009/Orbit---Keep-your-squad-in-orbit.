import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Orbit • Squad launchpad",
    short_name: "Orbit",
    start_url: "/",
    display: "standalone",
    theme_color: "#07090f",
    background_color: "#07090f",
    scope: "/",
    id: "/",
    description: "Chat, play and plan with your squad.",
    shortcuts: [{ name: "Comms", url: "/?comms=1" }],
    icons: [
      { src: "/app-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/app-icon/512", sizes: "512x512", type: "image/png" },
      {
        src: "/app-icon/512",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
