import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return [
    {
      url: absoluteUrl("/"),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7
    },
    {
      url: absoluteUrl("/recipe-oracle"),
      lastModified,
      changeFrequency: "weekly",
      priority: 1
    }
  ];
}
