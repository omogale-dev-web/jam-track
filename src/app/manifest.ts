import type { MetadataRoute } from "next";

/** Lets phones and computers install JAM TRACK with its own icon, in its own window. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "JAM TRACK",
    short_name: "JAM TRACK",
    description: "Private IIT JAM Mathematics examinations",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#e8e9eb",
    theme_color: "#111213",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
