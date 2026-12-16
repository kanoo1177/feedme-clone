// @vitest-environment node
import { expect, test } from "vitest";

import { POST } from "./route";

function post(body: unknown) {
  return POST(
    new Request("http://app.test/api/convert", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

test("사설망·로컬호스트 주소는 403과 차단 안내를 돌려준다", async () => {
  for (const url of ["http://127.0.0.1:3000/", "localhost:3000", "http://169.254.169.254/", "http://[::1]/", "http://192.168.0.1/"]) {
    const res = await post({ url });
    expect(res.status, url).toBe(403);
    expect((await res.json()).error.code).toBe("blocked");
  }
});

test("형식이 틀린 요청은 400이다", async () => {
  for (const body of [{ url: "abc" }, { url: 3 }, {}, "not json"]) {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect((await res.json()).error.title).toBe("URL 형식이 올바르지 않습니다");
  }
});
