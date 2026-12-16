import { expect, test } from "vitest";

import { displayUrl, normalizeUrl } from "./normalize-url";

test("스킴이 없으면 https://를 붙인다", () => {
  expect(normalizeUrl("example.com/a")).toBe("https://example.com/a");
  expect(displayUrl(" example.com/a ")).toBe("https://example.com/a");
});

test("http와 https는 그대로 둔다", () => {
  expect(normalizeUrl("http://example.com")).toBe("http://example.com");
  expect(normalizeUrl("HTTPS://example.com/x")).toBe("HTTPS://example.com/x");
});

test("http·https가 아닌 스킴과 깨진 입력은 형식 오류다", () => {
  expect(normalizeUrl("ftp://example.com")).toBeNull();
  expect(normalizeUrl("file:///etc/passwd")).toBeNull();
  expect(normalizeUrl("javascript://x")).toBeNull();
  expect(normalizeUrl("abc")).toBeNull();
  expect(normalizeUrl("https://")).toBeNull();
  expect(normalizeUrl("   ")).toBeNull();
});

test("형식이 틀린 입력은 고치지 않고 그대로 보여 준다", () => {
  expect(displayUrl("abc")).toBe("abc");
  expect(displayUrl("ftp://example.com")).toBe("ftp://example.com");
});

test("localhost와 IP 주소는 형식상 올바르다(차단은 서버가 한다)", () => {
  expect(normalizeUrl("localhost:3000")).toBe("https://localhost:3000");
  expect(normalizeUrl("[::1]:8080")).toBe("https://[::1]:8080");
  expect(normalizeUrl("127.0.0.1")).toBe("https://127.0.0.1");
});
