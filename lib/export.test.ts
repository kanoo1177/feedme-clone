import { expect, test } from "vitest";

import { buildDocument, buildOpenText, downloadFileName } from "./export";

test("문서는 `# 제목`, 빈 줄, 본문 순서다", () => {
  expect(buildDocument("제목", "본문입니다")).toBe("# 제목\n\n본문입니다");
});

test("열기에서 프롬프트가 있으면 프롬프트, 빈 줄, 문서 순서다", () => {
  const doc = buildDocument("제목", "본문");
  expect(buildOpenText("  요약해줘 ", doc)).toBe("요약해줘\n\n# 제목\n\n본문");
});

test("프롬프트가 비어 있으면 문서만 낸다", () => {
  const doc = buildDocument("제목", "본문");
  expect(buildOpenText("", doc)).toBe(doc);
  expect(buildOpenText("   \n", doc)).toBe(doc);
});

test("파일 이름에서 쓸 수 없는 문자를 뺀다", () => {
  expect(downloadFileName('a/b:c*d?"e<f>g|h\\i', "x.com")).toBe("abcdefghi.md");
});

test("제목이 비거나 문자만 남지 않으면 도메인 이름을 쓴다", () => {
  expect(downloadFileName("", "notes.example.com")).toBe("notes.example.com.md");
  expect(downloadFileName('/:*?', "notes.example.com")).toBe("notes.example.com.md");
});
