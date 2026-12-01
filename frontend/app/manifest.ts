import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MyPianoBuddy",
    short_name: "MyPianoBuddy",
    description: "Learn, practice, play. A piano practice workspace.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F7F3EB",
    theme_color: "#241044",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
