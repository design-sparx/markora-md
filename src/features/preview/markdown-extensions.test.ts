import { describe, expect, it } from "vitest";
import { postProcessMarkdownExtensions } from "./markdown-extensions";

describe("postProcessMarkdownExtensions", () => {
  it("renders inline math with KaTeX", async () => {
    const html = await postProcessMarkdownExtensions(
      "p <span class=\"math inline\">E=mc^2</span> q",
    );

    expect(html).toContain("class=\"math inline\"");
    expect(html).toContain("mord"); // KaTeX token class
    expect(html).not.toContain("E=mc^2"); // replaced by KaTeX output
  });

  it("renders block math with KaTeX", async () => {
    const html = await postProcessMarkdownExtensions(
      "<div class=\"math block\">E=mc^2</div>",
    );

    expect(html).toContain('class="math block"');
    expect(html).toContain("mord");
  });

  it("renders callouts with title and type", async () => {
    const html = await postProcessMarkdownExtensions(
      "<blockquote><p>[!NOTE] Remember this</p><p>content</p></blockquote>",
    );

    expect(html).toContain("class=\"callout callout-NOTE\"");
    expect(html).toContain("data-callout-type=\"NOTE\"");
    expect(html).toContain("<div class=\"callout-title\">Remember this</div>");
    expect(html).toContain("<p>content</p>");
    expect(html).not.toContain("[!NOTE]");
  });

  it("renders callouts without a title", async () => {
    const html = await postProcessMarkdownExtensions(
      "<blockquote><p>[!WARNING]</p><p>content</p></blockquote>",
    );

    expect(html).toContain("class=\"callout callout-WARNING\"");
    expect(html).not.toContain("callout-title");
    expect(html).not.toContain("[!WARNING]");
  });

  it("renders footnote references linked to definitions", async () => {
    const html = await postProcessMarkdownExtensions(
      'text <a class="footnote-ref" href="#fn-1">[^1]</a>' +
        '<div class="footnote-def" id="fn-1">footnote here</div>',
    );

    expect(html).toContain('class="footnote-ref"');
    expect(html).toContain('href="#fn-1"');
    expect(html).toContain('id="fn-1"');
  });

  it("converts mermaid fenced blocks to mermaid containers", async () => {
    const html = await postProcessMarkdownExtensions(
      "<pre><code class=\"language-mermaid\">graph TD\n  A-->B</code></pre>",
    );

    expect(html).toContain("class=\"mermaid\"");
    expect(html).toContain("graph TD");
    expect(html).not.toContain("language-mermaid");
  });
});
