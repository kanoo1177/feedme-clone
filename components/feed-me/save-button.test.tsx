import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { signInForTest, signOutForTest } from "@/lib/supabase/test-session";

import { Converter } from "./converter";

const toastMock = vi.hoisted(() =>
  Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
);
vi.mock("sonner", () => ({ toast: toastMock }));

const RESULT = { title: "글 제목", author: "박지민", markdown: "본문 **굵게**" };

type Handler = (init: RequestInit, url: string) => Response | Promise<Response>;
let rest: Record<string, Handler>;
let restCalls: { method: string; url: string; body: unknown }[];

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status });
const duplicate: Handler = () => json({ code: "23505", message: "duplicate key value" }, 409);

beforeEach(() => {
  signInForTest();
  restCalls = [];
  rest = { POST: () => json({ id: "id-1" }, 201) };
  vi.stubGlobal("fetch", async (input: string | URL, init: RequestInit = {}) => {
    const url = String(input);
    if (url.endsWith("/api/convert")) return json(RESULT, 200);
    const method = init.method ?? "GET";
    restCalls.push({ method, url, body: JSON.parse(String(init.body)) });
    return rest[method](init, url);
  });
});
afterEach(() => {
  signOutForTest();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function convert(text = "example.com/a") {
  const user = userEvent.setup();
  render(<Converter />);
  await user.type(screen.getByLabelText("웹 페이지 URL"), `${text}{Enter}`);
  await screen.findByRole("heading", { name: RESULT.title });
  return user;
}

describe("저장", () => {
  test("저장 버튼은 변환이 끝난 뒤에만 보이고, 변환만으로는 아무것도 저장하지 않는다", async () => {
    const user = userEvent.setup();
    render(<Converter />);
    expect(screen.queryByRole("button", { name: "저장" })).toBeNull();
    await user.type(screen.getByLabelText("웹 페이지 URL"), "example.com/a{Enter}");
    expect(await screen.findByRole("button", { name: "저장" })).toBeEnabled();
    expect(restCalls).toEqual([]);
  });

  test("변환 결과와 정리한 URL을 저장하고, 프롬프트는 보내지 않는다", async () => {
    const user = await convert();
    await user.click(screen.getByRole("button", { name: /프롬프트 추가하기/ }));
    await user.type(screen.getByLabelText("프롬프트"), "비밀 지시");
    await user.click(screen.getByRole("button", { name: "저장" }));

    expect(await screen.findByRole("button", { name: "저장됨" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "저장한 글 보기" })).toHaveAttribute("href", "/saved/id-1");
    expect(toastMock.success).toHaveBeenCalledWith("저장했습니다", expect.anything());
    expect(restCalls).toHaveLength(1);
    expect(restCalls[0].body).toEqual({ url: "https://example.com/a", ...RESULT });
  });

  test("변환한 뒤 입력란을 고쳐도 변환했던 URL로 저장한다", async () => {
    const user = await convert();
    await user.type(screen.getByLabelText("웹 페이지 URL"), "/other");
    await user.click(screen.getByRole("button", { name: "저장" }));
    await screen.findByRole("button", { name: "저장됨" });
    expect(restCalls[0].body).toMatchObject({ url: "https://example.com/a" });
  });

  test("저장하는 동안에는 진행 표시를 보이고 다시 누를 수 없다", async () => {
    let finish!: (r: Response) => void;
    rest.POST = () => new Promise((resolve) => (finish = resolve));
    const user = await convert();
    await user.click(screen.getByRole("button", { name: "저장" }));
    const saving = await screen.findByRole("button", { name: "저장 중" });
    expect(saving).toBeDisabled();
    await user.click(saving);
    await waitFor(() => expect(restCalls).toHaveLength(1));
    finish(json({ id: "id-1" }, 201));
    await screen.findByRole("button", { name: "저장됨" });
    expect(restCalls).toHaveLength(1);
  });

  test("이미 저장한 URL이면 기존 글을 새 변환 결과로 갱신한다", async () => {
    rest.POST = duplicate;
    rest.PATCH = () => json({ id: "id-old" }, 200);
    const user = await convert();
    await user.click(screen.getByRole("button", { name: "저장" }));

    expect(await screen.findByRole("link", { name: "저장한 글 보기" })).toHaveAttribute("href", "/saved/id-old");
    expect(toastMock.success).toHaveBeenCalledWith(
      "이미 저장한 글이라 최신 내용으로 바꿨습니다",
      expect.anything(),
    );
    const patch = restCalls[1];
    expect(new URL(patch.url).searchParams.get("url")).toBe("eq.https://example.com/a");
    expect(patch.body).toEqual(RESULT);
  });

  test.each<[string, Handler]>([
    ["서버 오류", () => json({ code: "XX000", message: "boom" }, 500)],
    ["네트워크 오류", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("%s로 실패하면 알리고, 결과를 남긴 채 다시 저장할 수 있다", async (_, handler) => {
    rest.POST = handler;
    const user = await convert();
    await user.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith(
        "저장하지 못했습니다. 다시 시도해 주세요",
        expect.anything(),
      ),
    );
    expect(screen.getByRole("heading", { name: RESULT.title })).toBeInTheDocument();

    rest.POST = () => json({ id: "id-1" }, 201);
    await user.click(screen.getByRole("button", { name: "저장" }));
    await screen.findByRole("button", { name: "저장됨" });
  });

  test("다른 URL을 변환하거나 지우면 저장됨 상태가 사라진다", async () => {
    const user = await convert();
    await user.click(screen.getByRole("button", { name: "저장" }));
    await screen.findByRole("button", { name: "저장됨" });

    await user.type(screen.getByLabelText("웹 페이지 URL"), "b{Enter}");
    expect(await screen.findByRole("button", { name: "저장" })).toBeEnabled();
    expect(screen.queryByRole("link", { name: "저장한 글 보기" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "지우기" }));
    expect(screen.queryByRole("button", { name: /저장/ })).toBeNull();
  });

  test("로그인하지 않았으면 저장하지 않고 로그인 링크가 있는 안내를 보여 준다", async () => {
    signOutForTest();
    const user = await convert();
    await user.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith("로그인하면 저장할 수 있습니다", expect.anything()),
    );
    const { container } = render(toastMock.mock.calls[0][1].action);
    expect(within(container).getByRole("link", { name: "로그인" })).toHaveAttribute("href", "/auth/login");
    expect(restCalls).toEqual([]);
    expect(screen.getByRole("button", { name: "저장" })).toBeEnabled();
  });
});
