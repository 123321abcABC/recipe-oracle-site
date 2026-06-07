import type { Metadata } from "next";
import { absoluteUrl, siteUrl } from "@/lib/site";

const title = "今天吃什么？选择困难终结器";
const description = "先确定食材，再按口味和用时生成一份今天的菜单。";
const path = "/recipe-oracle";

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: absoluteUrl(path)
  },
  openGraph: {
    title,
    description,
    url: absoluteUrl(path),
    siteName: "今天吃什么？选择困难终结器",
    locale: "zh_CN",
    type: "website",
    images: [
      {
        url: absoluteUrl("/recipe-oracle-og.png"),
        width: 1200,
        height: 630,
        alt: "今天吃什么？选择困难终结器"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [absoluteUrl("/recipe-oracle-og.png")]
  },
  metadataBase: new URL(siteUrl)
};

export default function RecipeOracleLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
