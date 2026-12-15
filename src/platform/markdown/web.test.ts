import { describe, expect, it } from "vitest";
import { webMarkdownAdapter } from "./web";

describe("webMarkdownAdapter", () => {
  it("renders headings and emphasis", async () => {
    const html = await webMarkdownAdapter.render("# Hello\n\n**world**");

    expect(html).toContain("<h1>Hello</h1>");
    expect(html).toContain("<strong>world</strong>");
  });

  it("renders fenced code blocks", async () => {
    const html = await webMarkdownAdapter.render("```ts\nconst answer = 42;\n```");

    expect(html).toContain("<pre><code");
    expect(html).toContain("const answer = 42;");
    expect(html).toContain(`class="language-ts"`);
  });

  it("renders GitHub-flavored tables and task lists", async () => {
    const html = await webMarkdownAdapter.render(
      "| A | B |\n| --- | --- |\n| 1 | 2 |\n\n- [x] done",
    );

    expect(html).toContain("<table>");
    expect(html).toContain('type="checkbox"');
  });

  it("renders inline math", async () => {
    const html = await webMarkdownAdapter.render("inline $E=mc^2$ here");

    expect(html).toContain('<span class="math inline">E=mc^2</span>');
  });

  it("renders block math", async () => {
    const html = await webMarkdownAdapter.render("x $$\nE=mc^2\n$$ y");

    expect(html).toContain('<div class="math block">');
    expect(html).toContain("E=mc^2");
    expect(html).toContain("</div>");
  });

  it("renders footnotes with links", async () => {
    const html = await webMarkdownAdapter.render("text [^1]\n\n[^1]: footnote here");

    expect(html).toContain('<a class="footnote-ref" href="#fn-1">[^1]</a>');
    expect(html).toContain('<div class="footnote-def" id="fn-1">footnote here</div>');
  });
});
