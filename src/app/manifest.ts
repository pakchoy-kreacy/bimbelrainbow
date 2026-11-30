import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rainbow Kids",
    short_name: "Rainbow Kids",
    description: "Pantau perkembangan belajar anak di Bimba Rainbow Kids.",
    start_url: "/",
    display: "standalone",
    background_color: "#fffbf2",
    theme_color: "#fff9ee",
    orientation: "portrait",
    lang: "id",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
