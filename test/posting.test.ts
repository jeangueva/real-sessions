import { describe, expect, it } from "vitest";
import { htmlToText, isPublicAddress, PostingError, postingFromHtml, postingUrl } from "../src/training/posting.js";
import { planFromUrl } from "../src/training/plan.js";
import type { ModelProvider } from "../src/providers/index.js";

const DESCRIPTION = "Buscamos una persona para liderar el producto de pagos, con discovery, roadmap y métricas. ".repeat(4);

describe("reading a job ad from its address", () => {
  it("only connects to public addresses", () => {
    for (const address of ["127.0.0.1", "10.0.0.8", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::ffff:127.0.0.1", "fd00::1", "fe80::1", "64:ff9b::7f00:1", "2002:7f00:1::", "nope"]) {
      expect(isPublicAddress(address), address).toBe(false);
    }
    expect(isPublicAddress("8.8.8.8")).toBe(true);
    expect(isPublicAddress("2606:4700:4700::1111")).toBe(true);
  });

  it("accepts web pages and nothing else", () => {
    expect(postingUrl(" jobs.acme.com/1 ").href).toBe("https://jobs.acme.com/1");
    for (const bad of ["javascript:alert(1)", "ftp://acme.com/1", "http://2130706433/", "http://[::1]/", "https://a:b@acme.com/", "http://acme.com:6379/", "localhost"]) {
      expect(() => postingUrl(bad), bad).toThrow(PostingError);
    }
    // A redirect is held to the same rules.
    expect(() => postingUrl("http://127.0.0.1/", new URL("https://acme.com/"))).toThrow(PostingError);
    expect(postingUrl("/2", new URL("https://acme.com/1")).href).toBe("https://acme.com/2");
  });

  it("opens the job itself when LinkedIn's search screen was copied", () => {
    expect(postingUrl("https://www.linkedin.com/jobs/search/?currentJobId=42&keywords=pm").href).toBe("https://www.linkedin.com/jobs/view/42");
  });

  it("prefers the data published for search engines to the page around it", () => {
    const job = { "@graph": [{ "@type": "JobPosting", title: "Product Manager", hiringOrganization: { name: "Yape" }, description: `&lt;p&gt;${DESCRIPTION}&lt;/p&gt;&lt;p&gt;Lima&lt;/p&gt;` }] };
    const text = postingFromHtml(`<body><nav>Menú</nav><script type="application/ld+json">${JSON.stringify(job)}</script><p>${"Otras ofertas ".repeat(50)}</p></body>`);
    expect(text).toBe(`Product Manager\nYape\n${DESCRIPTION.trim()}\nLima`);
  });

  it("falls back to the visible text, and says when there is none", () => {
    const text = postingFromHtml(`<head><title>x</title></head><header>Menú</header><main><h1>Dise&ntilde;o</h1><script>var a = "<p>";</script><p>${DESCRIPTION}</p></main>`);
    expect(text).toBe(`Diseño\n${DESCRIPTION.trim()}`);
    expect(() => postingFromHtml('<div id="root"></div><script src="/app.js"></script>')).toThrow(PostingError);
  });

  it("stays linear on a hostile page", () => {
    const started = performance.now();
    for (const piece of ["<script ", "<nav>", "<!--", "<", "<svg>", "<script>"]) htmlToText(piece.repeat(100_000));
    expect(performance.now() - started).toBeLessThan(10_000);
  }, 30_000);
});

describe("planning from a job ad's address", () => {
  const provider = (value: unknown) => ({ json: async () => ({ value, refused: false }) }) as unknown as ModelProvider;

  it("sends what it read as the posting", async () => {
    const plan = await planFromUrl({ url: "https://acme.com/1", language: "es" }, provider({ allowed: true, kind: "interview", title: "Entrevista en Acme", avatars: ["Entrevistadora"], interview: { role: "PM", company: "Acme" } }), async () => DESCRIPTION);
    expect(plan).toMatchObject({ kind: "interview", role: "PM", company: "Acme", jobPosting: DESCRIPTION });
  });

  it("explains a page that cannot be read and one that is not a job", async () => {
    await expect(planFromUrl({ url: "https://acme.com/1", language: "es" }, provider({}), async () => { throw new PostingError("unreadable", "status 999"); })).rejects.toMatchObject({ status: 422, message: expect.stringContaining("Copia el texto") });
    await expect(planFromUrl({ url: "https://acme.com/1", language: "es" }, provider({ allowed: true, kind: "defense", title: "Sustentación" }), async () => DESCRIPTION)).rejects.toMatchObject({ status: 422, message: expect.stringContaining("No encontramos") });
  });
});
