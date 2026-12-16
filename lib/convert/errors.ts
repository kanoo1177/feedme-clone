export type ConvertErrorCode =
  | "invalid"
  | "blocked"
  | "fetch"
  | "not-html"
  | "no-body";

export class ConvertError extends Error {
  constructor(
    readonly code: ConvertErrorCode,
    /** 화면의 경고 설명 줄에 그대로 쓰는 이유 */
    readonly reason?: string,
  ) {
    super(reason ?? code);
  }
}

/** 화면에 보여 줄 오류 제목과 기본 설명. 문구는 prototype.html을 따른다. */
export const ERROR_COPY: Record<ConvertErrorCode, { title: string; description: string }> = {
  invalid: {
    title: "URL 형식이 올바르지 않습니다",
    description: "주소를 다시 확인하세요. 예: https://example.com/article",
  },
  blocked: {
    title: "이 주소는 가져올 수 없습니다",
    description:
      "로컬호스트나 사설망 주소는 보안상 변환하지 않습니다. 공개된 웹 페이지 주소를 입력하세요.",
  },
  fetch: {
    title: "페이지를 가져오지 못했습니다",
    description: "주소를 확인하고 다시 시도하세요.",
  },
  "not-html": {
    title: "HTML 페이지가 아닙니다",
    description: "웹 페이지(HTML) 주소만 변환할 수 있습니다. PDF나 이미지, 파일 주소는 지원하지 않습니다.",
  },
  "no-body": {
    title: "본문을 찾지 못했습니다",
    description:
      "자바스크립트로만 그려지거나 로그인이 필요한 페이지일 수 있습니다. 기사나 블로그 글 주소로 다시 시도하세요.",
  },
};
