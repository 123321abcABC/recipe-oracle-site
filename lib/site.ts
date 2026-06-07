export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://recipe-oracle.vercel.app";

export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl).toString();
}
