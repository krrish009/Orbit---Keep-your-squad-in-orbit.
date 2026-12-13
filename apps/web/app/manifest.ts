import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Orbit • Squad launchpad",
    short_name: "Orbit",
    start_url: "/",
    display: "standalone",
    theme_color: "#07090f",
    background_color: "#07090f",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
