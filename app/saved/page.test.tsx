import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { SiteHeader } from "@/components/auth/site-header";
import { signInForTest, signOutForTest, TEST_USER } from "@/lib/supabase/test-session";

import SavedPage from "./page";

vi.mock("next/headers", async () => {
  const { cookiesForTest } = await import("@/lib/supabase/test-session");
  return { cookies: cookiesForTest };
});
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({}),
}));

const ROWS = [
  { id: "id-2", title: "나중 글", author: "", url: "https://blog.example.org/b?x=1", saved_at: "2026-12-15T20:00:00Z" },
  { id: "id-1", title: "먼저 글", author: "박지민", url: "https://example.com/a", saved_at: "2026-12-01T03:00:00Z" },
];

let restUrls: URL[];
let list: () => Response;

beforeEach(() => {
  signInForTest();
  restUrls = [];
  list = () => new Response(JSON.stringify(ROWS), { status: 200 });
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const url = new URL(String(input));
    if (url.pathname === "/auth/v1/user") return new Response(JSON.stringify(TEST_USER), { status: 200 });
    restUrls.push(url);
    return list();
  });
});
afterEach(() => {
  signOutForTest();
  vi.unstubAllGlobals();
});

test("저장한 글을 최근 순으로 보여 주고, 줄 전체가 다시 보기로 가는 링크다", async () => {
  vi.stubEnv("TZ", "Asia/Seoul");
  render(await SavedPage());
  const rows = within(screen.getByRole("list")).getAllByRole("listitem");
  expect(rows).toHaveLength(2);

  const first = within(rows[0]).getByRole("link");
  expect(first).toHaveAttribute("href", "/saved/id-2");
  // UTC로는 15일이지만 브라우저 시간대(서울)로는 16일이다.
  expect(first).toHaveTextContent(/^나중 글blog\.example\.org · 2026년 12월 16일$/);
  expect(within(rows[1]).getByRole("link")).toHaveTextContent(/^먼저 글박지민 · example\.com · 2026년 12월 1일$/);

  expect(restUrls[0].searchParams.get("order")).toBe("saved_at.desc");
});

test("목록은 본문을 요청하지 않는다", async () => {
  render(await SavedPage());
  const columns = restUrls[0].searchParams.get("select");
  expect(columns).toContain("title");
  expect(columns).not.toMatch(/markdown|\*/);
});

test("저장한 글이 없으면 안내와 변환 화면 링크를 보여 준다", async () => {
  list = () => new Response("[]", { status: 200 });
  render(await SavedPage());
  expect(screen.getByText("아직 저장한 글이 없습니다")).toBeInTheDocument();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/");
});

test("불러오지 못하면 빈 목록이 아니라 경고를 보여 준다", async () => {
  list = () => new Response(JSON.stringify({ code: "XX000", message: "boom" }), { status: 500 });
  render(await SavedPage());
  expect(screen.getByRole("alert")).toHaveTextContent("저장한 글을 불러오지 못했습니다");
  expect(screen.queryByText("아직 저장한 글이 없습니다")).toBeNull();
});

test("로그인하지 않았으면 목록을 요청하지 않고 로그인 화면으로 보낸다", async () => {
  signOutForTest();
  await expect(SavedPage()).rejects.toMatchObject({
    digest: expect.stringContaining(";/auth/login?next=%2Fsaved;"),
  });
  expect(restUrls).toEqual([]);
});

test("헤더의 저장한 글 링크는 로그인한 사용자에게만 보인다", async () => {
  const { unmount } = render(await SiteHeader());
  expect(screen.getByRole("link", { name: "저장한 글" })).toHaveAttribute("href", "/saved");
  unmount();

  signOutForTest();
  render(await SiteHeader());
  expect(screen.queryByRole("link", { name: "저장한 글" })).toBeNull();
});
