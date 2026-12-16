import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { MarkdownView } from "./markdown-view";

test("제목·목록·표·코드·링크·이미지를 Markdown 문법대로 렌더링한다", () => {
  const md = [
    "## 소제목",
    "",
    "- 하나",
    "- 둘",
    "",
    "| 지표 | 값 |",
    "| --- | ---: |",
    "| JS | 1 |",
    "",
    "```ts",
    "const a = 1;",
    "```",
    "",
    "[링크](https://example.com/a) ![대체](https://example.com/i.png)",
  ].join("\n");
  const { container } = render(<MarkdownView>{md}</MarkdownView>);

  expect(screen.getByRole("heading", { name: "소제목" })).toBeInTheDocument();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(screen.getByRole("table")).toBeInTheDocument();
  expect(container.querySelector("pre code")?.textContent).toContain("const a = 1;");
  expect(screen.getByRole("link", { name: "링크" })).toHaveAttribute("href", "https://example.com/a");
  expect(screen.getByRole("img", { name: "대체" })).toHaveAttribute("src", "https://example.com/i.png");
});

test("넓은 표는 가로 스크롤 래퍼 안에 둔다", () => {
  const { container } = render(<MarkdownView>{"| a | b |\n| - | - |\n| 1 | 2 |"}</MarkdownView>);
  expect(container.querySelector("table")?.parentElement).toHaveClass("overflow-x-auto");
});

test("원시 HTML과 스크립트는 실행되지 않고, javascript: 링크는 제거한다", () => {
  const md = '<script>window.__pwned = 1</script>\n\n<img src=x onerror="window.__pwned = 1">\n\n[나쁜 링크](javascript:alert(1))';
  const { container } = render(<MarkdownView>{md}</MarkdownView>);

  expect(container.querySelector("script")).toBeNull();
  expect(container.querySelector("img")).toBeNull();
  expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
  const bad = screen.getByText("나쁜 링크").closest("a");
  expect(bad?.getAttribute("href") ?? "").not.toContain("javascript:");
});

test("외부 링크는 새 탭에서 noopener로 연다", () => {
  render(<MarkdownView>{"[x](https://example.com)"}</MarkdownView>);
  const a = screen.getByRole("link", { name: "x" });
  expect(a).toHaveAttribute("target", "_blank");
  expect(a.getAttribute("rel")).toContain("noopener");
});
