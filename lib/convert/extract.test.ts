// @vitest-environment node
import { expect, test } from "vitest";

import { extract } from "./extract";

const ARTICLE = `<html><head><title>서버 컴포넌트 1년 - 블로그</title>
<meta name="author" content="박지민"></head><body>
<nav><a href="/">홈</a><a href="/about">소개</a></nav>
<aside class="sidebar">인기 글 목록 광고 배너</aside>
<article><h1>서버 컴포넌트 1년</h1>
<p>작년 3월, 상품 상세 페이지를 서버 컴포넌트로 옮기기 시작했습니다. 목표는 첫 화면을 2초 안으로 줄이는 것이었습니다.</p>
<h2>숫자로 본 변화</h2>
<table><thead><tr><th>지표</th><th>이전</th></tr></thead><tbody><tr><td>JS</td><td>1240KB</td></tr></tbody></table>
<p>두 번째 문단입니다. 충분히 긴 본문이 있어야 본문으로 인정됩니다. 문장을 더 붙입니다.</p>
<pre><code>const a = 1;</code></pre>
</article><footer>저작권 푸터</footer></body></html>`;

test("기사 페이지에서 제목·저자·본문 Markdown을 뽑고 내비게이션과 사이드바는 뺀다", async () => {
  const r = await extract(ARTICLE, "https://blog.example.com/post");
  expect(r.author).toBe("박지민");
  expect(r.title).toContain("서버 컴포넌트");
  expect(r.markdown).toContain("작년 3월");
  expect(r.markdown).toContain("## 숫자로 본 변화");
  expect(r.markdown).toContain("| 지표 | 이전 |");
  expect(r.markdown).toContain("const a = 1;");
  expect(r.markdown).not.toContain("인기 글 목록");
  expect(r.markdown).not.toContain("저작권 푸터");
});

test("본문이 없는 페이지는 빈 Markdown을 돌려준다", async () => {
  const r = await extract(
    "<html><head><title>앱</title></head><body><div id='root'></div><script>render()</script></body></html>",
    "https://app.example.com/",
  );
  expect(r.markdown).toBe("");
});
