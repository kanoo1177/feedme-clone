import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { signInForTest, signOutForTest, TEST_USER } from "@/lib/supabase/test-session";

import SavedArticlePage from "./page";

const { toastMock, router } = vi.hoisted(() => ({
  toastMock: { success: vi.fn(), error: vi.fn() },
  router: { replace: vi.fn(), refresh: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("next/headers", async () => {
  const { cookiesForTest } = await import("@/lib/supabase/test-session");
  return { cookies: cookiesForTest };
});
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => router,
}));

const ID = "11111111-1111-4111-8111-111111111111";
const ROW = {
  id: ID,
  title: "글 제목",
  author: "박지민",
  markdown: "본문 **굵게**",
  url: "https://example.com/a",
  saved_at: "2026-12-15T20:00:00Z",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
let get: () => Response;
let remove: () => Response | Promise<Response>;
let deletes: URL[];

beforeEach(() => {
  signInForTest();
  vi.stubEnv("TZ", "Asia/Seoul");
  get = () => json([ROW]);
  remove = () => new Response(null, { status: 204 });
  deletes = [];
  vi.stubGlobal("fetch", async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.pathname === "/auth/v1/user") return json(TEST_USER);
    if (init?.method === "DELETE") {
      deletes.push(url);
      return remove();
    }
    return get();
  });
});
afterEach(() => {
  signOutForTest();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const page = (id = ID) =>
  SavedArticlePage({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) });

describe("다시 보기", () => {
  test("저장한 제목, 저자, 날짜, 원문 링크와 렌더링한 본문을 보여 준다", async () => {
    render(await page());
    expect(screen.getByRole("heading", { level: 1, name: "글 제목" })).toBeInTheDocument();
    expect(screen.getByText(/박지민/)).toBeInTheDocument();
    expect(screen.getByText("2026년 12월 16일")).toBeInTheDocument();
    const original = screen.getByRole("link", { name: /원문 보기/ });
    expect(original).toHaveAttribute("href", "https://example.com/a");
    expect(original).toHaveAttribute("target", "_blank");
    expect(screen.getByText("굵게").tagName).toBe("STRONG");
    expect(screen.getByRole("link", { name: /목록/ })).toHaveAttribute("href", "/saved");
  });

  test("내보내기는 변환 화면과 같은 문서를 쓰고, 프롬프트는 열기에만 붙는다", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const open = vi.fn();
    vi.stubGlobal("open", open);
    render(await page());

    await user.click(screen.getByRole("button", { name: /프롬프트 추가하기/ }));
    await user.click(screen.getByRole("button", { name: "요약해줘" }));
    await user.click(screen.getByRole("button", { name: "복사하기" }));
    expect(writeText).toHaveBeenLastCalledWith("# 글 제목\n\n본문 **굵게**");

    await user.click(screen.getByRole("button", { name: "다른 내보내기" }));
    expect(await screen.findByRole("menuitem", { name: /\.md 다운로드/ })).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: /Claude로 열기/ }));
    await waitFor(() => expect(open).toHaveBeenCalled());
    expect(writeText).toHaveBeenLastCalledWith("요약해줘\n\n# 글 제목\n\n본문 **굵게**");
  });

  test.each<[string, () => Response]>([
    ["없는 글이나 다른 사용자의 글", () => json([])],
    ["id 형식이 아닌 주소", () => json({ code: "22P02", message: "invalid input syntax for type uuid" }, 400)],
  ])("%s은 찾을 수 없음으로 처리한다", async (_, response) => {
    get = response;
    await expect(page("x")).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  });

  test("불러오지 못하면 찾을 수 없음이 아니라 경고를 보여 준다", async () => {
    get = () => json({ code: "XX000", message: "boom" }, 500);
    render(await page());
    expect(screen.getByRole("alert")).toHaveTextContent("글을 불러오지 못했습니다");
  });

  test("로그인하지 않았으면 이 글로 돌아올 주소를 담아 로그인 화면으로 보낸다", async () => {
    signOutForTest();
    await expect(page()).rejects.toMatchObject({
      digest: expect.stringContaining(`;/auth/login?next=%2Fsaved%2F${ID};`),
    });
  });
});

describe("삭제", () => {
  async function openDialog() {
    const user = userEvent.setup();
    render(await page());
    await user.click(screen.getByRole("button", { name: "삭제" }));
    const dialog = await screen.findByRole("alertdialog");
    return { user, dialog };
  }

  test("되돌릴 수 없다고 알리고, 취소하면 지우지 않는다", async () => {
    const { user, dialog } = await openDialog();
    expect(dialog).toHaveTextContent(/되돌릴 수 없습니다/);
    await user.click(within(dialog).getByRole("button", { name: "취소" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(deletes).toEqual([]);
  });

  test("확인하면 그 글만 지우고 목록으로 돌아가 알린다", async () => {
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole("button", { name: "삭제" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/saved"));
    expect(deletes).toHaveLength(1);
    expect(deletes[0].searchParams.get("id")).toBe(`eq.${ID}`);
    expect(toastMock.success).toHaveBeenCalledWith("삭제했습니다", expect.anything());
  });

  test("지우지 못하면 알리고 화면에 남는다", async () => {
    remove = () => json({ code: "XX000", message: "boom" }, 500);
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole("button", { name: "삭제" }));
    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith("삭제하지 못했습니다. 다시 시도해 주세요", expect.anything()),
    );
    expect(router.replace).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("button", { name: "삭제" })).toBeEnabled();
  });
});
