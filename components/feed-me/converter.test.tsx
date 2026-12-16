import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { Converter } from "./converter";

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: toastMock }));

const RESULT = { title: "글 제목", author: "박지민", markdown: "본문 **굵게**" };

let fetchMock: ReturnType<typeof vi.fn>;
let writeText: ReturnType<typeof vi.fn>;
let openMock: ReturnType<typeof vi.fn>;

function ok(body: unknown = RESULT) {
  return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
}

beforeEach(() => {
  fetchMock = vi.fn(() => ok());
  vi.stubGlobal("fetch", fetchMock);
  writeText = vi.fn(() => Promise.resolve());
  openMock = vi.fn();
  vi.stubGlobal("open", openMock);
  toastMock.success.mockClear();
  toastMock.error.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

// userEvent.setup()이 navigator.clipboard를 자기 것으로 바꾸므로, 그 뒤에 우리 스텁을 건다.
function setupUser() {
  const user = userEvent.setup();
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  return user;
}

async function convertWith(user: ReturnType<typeof setupUser>, text = "example.com/a") {
  await user.type(screen.getByLabelText("웹 페이지 URL"), text);
  await user.keyboard("{Enter}");
  await screen.findByRole("heading", { name: RESULT.title });
}

describe("입력과 지우기", () => {
  test("변환 전에는 입력란만 있고 구분선·결과가 없다. 비어 있으면 변환 버튼은 비활성이다", () => {
    const { container } = render(<Converter />);
    expect(screen.getByRole("button", { name: "변환" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "지우기" })).toBeNull();
    expect(container.querySelector("[data-slot=separator]:not([data-orientation=vertical])")).toBeNull();
  });

  test("스킴 없는 주소는 https://를 붙여 보내고 입력란에도 보여 준다", async () => {
    const user = setupUser();
    render(<Converter />);
    await convertWith(user);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ url: "https://example.com/a" });
    expect(screen.getByLabelText("웹 페이지 URL")).toHaveValue("https://example.com/a");
  });

  test("형식이 틀린 입력은 고치지 않고 서버 오류를 경고로 보여 준다", async () => {
    fetchMock.mockImplementationOnce(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ error: { code: "invalid", title: "URL 형식이 올바르지 않습니다", description: "다시 확인하세요" } }),
          { status: 400 },
        ),
      ),
    );
    const user = setupUser();
    render(<Converter />);
    await user.type(screen.getByLabelText("웹 페이지 URL"), "abc{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("URL 형식이 올바르지 않습니다");
    expect(screen.getByLabelText("웹 페이지 URL")).toHaveValue("abc");
    expect(screen.queryByRole("button", { name: /다시 시도/ })).toBeNull();
  });

  test("지우기는 입력·결과·오류를 모두 지우고 입력란에 포커스를 돌려준다", async () => {
    const user = setupUser();
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: "지우기" }));
    expect(screen.getByLabelText("웹 페이지 URL")).toHaveValue("");
    expect(screen.getByLabelText("웹 페이지 URL")).toHaveFocus();
    expect(screen.queryByRole("heading", { name: RESULT.title })).toBeNull();
  });

  test("변환 중에는 진행 표시가 돌고 같은 요청을 다시 보낼 수 없다", async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (resolve = r)));
    const user = setupUser();
    render(<Converter />);
    await user.type(screen.getByLabelText("웹 페이지 URL"), "example.com{Enter}");
    expect(screen.getByRole("status", { name: "변환 중" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "변환 중" })).toBeDisabled();
    await user.keyboard("{Enter}");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolve(new Response(JSON.stringify(RESULT), { status: 200 }));
    await screen.findByRole("heading", { name: RESULT.title });
  });

  test("로딩 중 지우기를 누르면 늦게 온 응답을 무시한다", async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (resolve = r)));
    const user = setupUser();
    render(<Converter />);
    await user.type(screen.getByLabelText("웹 페이지 URL"), "example.com{Enter}");
    await user.click(screen.getByRole("button", { name: "지우기" }));
    resolve(new Response(JSON.stringify(RESULT), { status: 200 }));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("heading", { name: RESULT.title })).toBeNull();
  });
});

describe("결과 화면", () => {
  test("제목과 저자를 보이고, 저자를 모르면 저자 줄이 없다", async () => {
    const user = setupUser();
    const { unmount } = render(<Converter />);
    await convertWith(user);
    expect(screen.getByText("박지민")).toBeInTheDocument();
    unmount();

    fetchMock.mockImplementationOnce(() => ok({ ...RESULT, author: "" }));
    render(<Converter />);
    await convertWith(setupUser());
    expect(screen.queryByText("박지민")).toBeNull();
  });
});

describe("내보내기", () => {
  test("복사하기는 `# 제목`+본문만 복사하고, 프롬프트가 있어도 붙이지 않는다", async () => {
    const user = setupUser();
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: /프롬프트 추가하기/ }));
    await user.type(screen.getByLabelText("프롬프트"), "요약해줘");
    await user.click(screen.getByRole("button", { name: "복사하기" }));
    expect(writeText).toHaveBeenCalledWith("# 글 제목\n\n본문 **굵게**");
    expect(await screen.findByRole("button", { name: "복사됨" })).toBeInTheDocument();
    expect(toastMock.success).toHaveBeenCalledWith("본문을 복사했습니다", expect.anything());
  });

  test("메뉴에서 열기: 프롬프트가 펼쳐져 있고 비어 있지 않으면 프롬프트+빈 줄+문서를 복사한 뒤 새 탭을 연다", async () => {
    const user = setupUser();
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: /프롬프트 추가하기/ }));
    await user.click(screen.getByRole("button", { name: "한국어로 번역해줘" }));
    expect(screen.getByLabelText("프롬프트")).toHaveValue("한국어로 번역해줘");

    await user.click(screen.getByRole("button", { name: "다른 내보내기" }));
    await user.click(await screen.findByRole("menuitem", { name: /Claude로 열기/ }));

    await waitFor(() => expect(openMock).toHaveBeenCalled());
    expect(writeText).toHaveBeenCalledWith("한국어로 번역해줘\n\n# 글 제목\n\n본문 **굵게**");
    expect(openMock.mock.calls[0][0]).toBe("https://claude.ai/new");
    expect(openMock.mock.calls[0][1]).toBe("_blank");
    expect(toastMock.success).toHaveBeenCalledWith(
      "프롬프트와 본문을 복사했습니다",
      expect.objectContaining({ description: expect.stringContaining("Claude 대화 창에 붙여넣고(Ctrl+V)") }),
    );
  });

  test("ChatGPT로 열기는 chatgpt.com을 연다. 프롬프트 영역을 접으면 문구가 남아도 붙지 않는다", async () => {
    const user = setupUser();
    render(<Converter />);
    await convertWith(user);
    const toggle = screen.getByRole("button", { name: /프롬프트 추가하기/ });
    await user.click(toggle);
    await user.type(screen.getByLabelText("프롬프트"), "요약해줘");
    await user.click(toggle); // 접기

    await user.click(screen.getByRole("button", { name: "다른 내보내기" }));
    await user.click(await screen.findByRole("menuitem", { name: /ChatGPT로 열기/ }));

    await waitFor(() => expect(openMock).toHaveBeenCalled());
    expect(openMock.mock.calls[0][0]).toBe("https://chatgpt.com/");
    expect(writeText).toHaveBeenCalledWith("# 글 제목\n\n본문 **굵게**");
    expect(toastMock.success).toHaveBeenCalledWith("본문을 복사했습니다", expect.anything());

    await user.click(toggle); // 다시 펼치면 문구가 남아 있다
    expect(screen.getByLabelText("프롬프트")).toHaveValue("요약해줘");
  });

  test("클립보드 복사에 실패하면 새 탭을 열지 않고 안내한다", async () => {
    writeText.mockRejectedValueOnce(new Error("denied"));
    const user = setupUser();
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: "다른 내보내기" }));
    await user.click(await screen.findByRole("menuitem", { name: /ChatGPT로 열기/ }));
    await waitFor(() => expect(toastMock.error).toHaveBeenCalled());
    expect(openMock).not.toHaveBeenCalled();
    expect(toastMock.error.mock.calls[0][1].description).toContain("복사하기");
  });

  test(".md 다운로드는 `# 제목`+본문 파일을 페이지 제목 이름으로 저장하고 토스트를 띄운다", async () => {
    const created: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => (created.push(b), "blob:x"));
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe("글 제목.md");
    });
    const user = setupUser();
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: "다른 내보내기" }));
    await user.click(await screen.findByRole("menuitem", { name: /\.md 다운로드/ }));
    expect(click).toHaveBeenCalled();
    expect(await created[0].text()).toBe("# 글 제목\n\n본문 **굵게**");
    expect(toastMock.success).toHaveBeenCalledWith("글 제목.md 파일을 저장했습니다", expect.anything());
    click.mockRestore();
  });
});

describe("프롬프트", () => {
  test("처음에는 접혀 있고, 펼치면 입력란과 프리셋 칩 세 개가 보인다", async () => {
    const user = setupUser();
    render(<Converter />);
    await convertWith(user);
    expect(screen.queryByLabelText("프롬프트")).toBeNull();
    await user.click(screen.getByRole("button", { name: /프롬프트 추가하기/ }));
    expect(screen.getByPlaceholderText("ex) 이 글을 요약해줘")).toBeInTheDocument();
    for (const name of ["요약해줘", "한국어로 번역해줘", "쉽게 설명해줘"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  test("칩은 입력란 내용이 프리셋 문구와 같을 때만 선택된 모습이고, 다시 누르면 비운다", async () => {
    const user = setupUser();
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: /프롬프트 추가하기/ }));
    const chip = screen.getByRole("button", { name: "요약해줘" });
    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    await user.type(screen.getByLabelText("프롬프트"), " 짧게");
    expect(chip).toHaveAttribute("aria-pressed", "false");
    await user.clear(screen.getByLabelText("프롬프트"));
    await user.click(chip);
    await user.click(chip);
    expect(screen.getByLabelText("프롬프트")).toHaveValue("");
  });

  test("프롬프트 문구를 브라우저 저장소에 남기지 않는다", async () => {
    const user = setupUser();
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: /프롬프트 추가하기/ }));
    await user.type(screen.getByLabelText("프롬프트"), "비밀 지시");
    expect(JSON.stringify({ ...localStorage })).not.toContain("비밀 지시");
    expect(JSON.stringify({ ...sessionStorage })).not.toContain("비밀 지시");
  });
});
