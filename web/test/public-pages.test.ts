import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** The suite runs from here and from the repository root. */
const web = existsSync("vite.config.ts") ? "." : "web";
const read = (file: string) => readFileSync(path.join(web, file), "utf8");
const SITE = /VITE_SITE_URL \?\? "([^"]+)"/.exec(read("vite.config.ts"))![1]!;

describe("what a crawler and a chat preview are told", () => {
  it("lists only public pages that exist, on the canonical host", () => {
    const app = read("src/App.tsx");
    const blocked = [...read("public/robots.txt").matchAll(/^Disallow: (.+)$/gm)].map((match) => match[1]!);
    const pages = [...read("public/sitemap.xml").matchAll(/<loc>(.+?)<\/loc>/g)].map((match) => match[1]!);
    expect(pages.length).toBeGreaterThan(0);
    for (const page of pages) {
      expect(page.startsWith(`${SITE}/`), page).toBe(true);
      const route = page.slice(SITE.length);
      expect(app, route).toContain(`path="${route}"`);
      expect(blocked.some((prefix) => route.startsWith(prefix)), route).toBe(false);
    }
    expect(read("public/robots.txt")).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });

  it("names a share image that ships with the site", () => {
    const image = /property="og:image" content="%VITE_SITE_URL%([^"]+)"/.exec(read("index.html"))![1]!;
    expect(existsSync(path.join(web, `public${image}`))).toBe(true);
  });
});
