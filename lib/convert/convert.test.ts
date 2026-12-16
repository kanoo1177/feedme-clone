// @vitest-environment node
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, test } from "vitest";

import { convertUrl } from "./convert";

let server: Server;
let base: string;
const open = { isBlockedAddress: () => false };

beforeAll(async () => {
  server = createServer((req, res) => {
    res.setHeader("content-type", "text/html; charset=utf-8");
    if (req.url === "/untitled") {
      res.end(
        "<html><body><article><p>제목이 없는 페이지의 본문입니다. 충분히 긴 문장을 넣어 둡니다.</p><p>둘째 문단도 있어야 본문으로 읽힙니다. 한 줄 더.</p></article></body></html>",
      );
    } else if (req.url === "/empty") {
      res.end("<html><head><title>앱</title></head><body><div id='root'></div></body></html>");
    } else {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});

test("제목이 없으면 도메인 이름을 제목으로 쓴다", async () => {
  const r = await convertUrl(`${base}/untitled`, open);
  expect(r.title).toBe("127.0.0.1");
  expect(r.author).toBe("");
  expect(r.markdown).toContain("제목이 없는 페이지의 본문");
});

test("본문을 하나도 못 뽑으면 no-body 오류다", async () => {
  await expect(convertUrl(`${base}/empty`, open)).rejects.toMatchObject({ code: "no-body" });
});

test("형식이 틀린 주소는 invalid 오류다", async () => {
  await expect(convertUrl("abc")).rejects.toMatchObject({ code: "invalid" });
});

test("스킴 없는 로컬 주소도 기본 규칙으로 막는다", async () => {
  await expect(convertUrl("localhost:3000/x")).rejects.toMatchObject({ code: "blocked" });
});
