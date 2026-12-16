// @vitest-environment node
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import zlib from "node:zlib";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { ConvertError } from "./errors";
import { fetchPage } from "./fetch-page";

const HTML = "<html><body><p>안녕</p></body></html>";
let server: Server;
let base: string;
let hits: string[] = [];

beforeAll(async () => {
  server = createServer((req, res) => {
    hits.push(req.url ?? "");
    const url = req.url ?? "";
    if (url === "/ok") {
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.end(HTML);
    } else if (url === "/gzip") {
      res.setHeader("content-type", "text/html");
      res.setHeader("content-encoding", "gzip");
      res.end(zlib.gzipSync(HTML));
    } else if (url === "/bomb") {
      res.setHeader("content-type", "text/html");
      res.setHeader("content-encoding", "gzip");
      res.end(zlib.gzipSync(Buffer.alloc(200_000, "a")));
    } else if (url === "/big") {
      res.setHeader("content-type", "text/html");
      res.write(Buffer.alloc(100_000, "a"));
      res.end(Buffer.alloc(100_000, "a"));
    } else if (url === "/slow") {
      res.setHeader("content-type", "text/html");
      res.write("<html>");
      // 끝내지 않는다.
    } else if (url === "/403") {
      res.statusCode = 403;
      res.end("no");
    } else if (url === "/pdf") {
      res.setHeader("content-type", "application/pdf");
      res.end("%PDF");
    } else if (url === "/to-ok") {
      res.statusCode = 302;
      res.setHeader("location", "/ok");
      res.end();
    } else if (url === "/to-ipv6-loopback") {
      res.statusCode = 302;
      res.setHeader("location", `http://[::1]:${(server.address() as AddressInfo).port}/ok`);
      res.end();
    } else if (url === "/to-dns-loopback") {
      res.statusCode = 301;
      res.setHeader("location", `http://internal.test:${(server.address() as AddressInfo).port}/ok`);
      res.end();
    } else if (url === "/to-file") {
      res.statusCode = 302;
      res.setHeader("location", "file:///etc/passwd");
      res.end();
    } else if (url === "/loop") {
      res.statusCode = 302;
      res.setHeader("location", "/loop");
      res.end();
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

// 로컬 테스트 서버(127.0.0.1)는 허용하고 ::1만 막는 판정. 리다이렉트 재검사를 시험하는 용도다.
const opts = { isBlockedAddress: (ip: string) => ip === "::1" };

async function code(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(ConvertError);
    return (e as ConvertError).code;
  }
  return "ok";
}

describe("기본 차단 규칙(실제 판정 사용)", () => {
  test.each([
    "http://127.0.0.1/",
    "http://127.0.0.1:3000/x",
    "http://localhost/",
    "http://localhost:8080/",
    "http://10.0.0.5/",
    "http://192.168.1.1/",
    "http://172.16.0.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://[::1]/",
    "http://[fe80::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://0.0.0.0/",
    "http://2130706433/", // 127.0.0.1의 정수 표기
    "http://0x7f000001/",
    "http://127.1/",
  ])("%s 는 연결 전에 막는다", async (url) => {
    hits = [];
    expect(await code(fetchPage(url))).toBe("blocked");
    expect(hits).toEqual([]);
  });

  test("http·https 외 스킴은 형식 오류다", async () => {
    expect(await code(fetchPage("file:///etc/passwd"))).toBe("invalid");
    expect(await code(fetchPage("ftp://example.com/"))).toBe("invalid");
  });
});

describe("리다이렉트 후 주소 재검사", () => {
  test("공개 주소 → 루프백 리터럴로 가는 리다이렉트는 막는다", async () => {
    hits = [];
    expect(await code(fetchPage(`${base}/to-ipv6-loopback`, opts))).toBe("blocked");
    expect(hits).toEqual(["/to-ipv6-loopback"]);
  });

  test("호스트 이름이 내부 주소로 풀리는 리다이렉트는 막는다", async () => {
    const lookup = ((host: string, _o: unknown, cb: (...a: unknown[]) => void) =>
      cb(null, [{ address: host === "internal.test" ? "::1" : "127.0.0.1", family: host === "internal.test" ? 6 : 4 }])) as never;
    hits = [];
    expect(await code(fetchPage(`${base}/to-dns-loopback`, { ...opts, lookup }))).toBe("blocked");
    expect(hits).toEqual(["/to-dns-loopback"]);
  });

  test("DNS가 내부 주소로 풀리는 호스트는 처음부터 막는다(재바인딩 포함)", async () => {
    const lookup = ((_h: string, _o: unknown, cb: (...a: unknown[]) => void) =>
      cb(null, [{ address: "10.0.0.1", family: 4 }])) as never;
    expect(await code(fetchPage("http://rebind.test/", { lookup }))).toBe("blocked");
  });

  test("여러 주소 중 하나라도 내부 주소면 막는다", async () => {
    const lookup = ((_h: string, _o: unknown, cb: (...a: unknown[]) => void) =>
      cb(null, [{ address: "93.184.216.34", family: 4 }, { address: "127.0.0.1", family: 4 }])) as never;
    expect(await code(fetchPage("http://mixed.test/", { lookup }))).toBe("blocked");
  });

  test("file: 로 가는 리다이렉트는 막는다", async () => {
    expect(await code(fetchPage(`${base}/to-file`, { isBlockedAddress: () => false }))).toBe("blocked");
  });

  test("안전한 리다이렉트는 따라간다", async () => {
    const r = await fetchPage(`${base}/to-ok`, { isBlockedAddress: () => false });
    expect(r.html).toContain("안녕");
    expect(r.finalUrl).toBe(`${base}/ok`);
  });

  test("리다이렉트가 끝없이 이어지면 오류다", async () => {
    expect(await code(fetchPage(`${base}/loop`, { isBlockedAddress: () => false }))).toBe("fetch");
  });
});

describe("제한 시간과 크기 상한", () => {
  const open = { isBlockedAddress: () => false };

  test("제한 시간을 넘으면 오류다", async () => {
    const started = Date.now();
    expect(await code(fetchPage(`${base}/slow`, { ...open, timeoutMs: 300 }))).toBe("fetch");
    expect(Date.now() - started).toBeLessThan(3000);
  });

  test("응답이 상한을 넘으면 오류다", async () => {
    expect(await code(fetchPage(`${base}/big`, { ...open, maxBytes: 150_000 }))).toBe("fetch");
  });

  test("압축을 푼 크기가 상한을 넘어도 오류다", async () => {
    expect(await code(fetchPage(`${base}/bomb`, { ...open, maxBytes: 100_000 }))).toBe("fetch");
  });

  test("상한 이하이면 가져온다", async () => {
    const r = await fetchPage(`${base}/big`, { ...open, maxBytes: 300_000 });
    expect(r.html.length).toBe(200_000);
  });
});

describe("가져오기 결과", () => {
  const open = { isBlockedAddress: () => false };

  test("HTML을 가져온다(gzip 포함)", async () => {
    expect((await fetchPage(`${base}/ok`, open)).html).toBe(HTML);
    expect((await fetchPage(`${base}/gzip`, open)).html).toBe(HTML);
  });

  test("4xx 응답은 상태 코드를 이유에 담은 오류다", async () => {
    await expect(fetchPage(`${base}/403`, open)).rejects.toMatchObject({
      code: "fetch",
      reason: expect.stringContaining("403"),
    });
    expect(await code(fetchPage(`${base}/missing`, open))).toBe("fetch");
  });

  test("HTML이 아니면 오류다", async () => {
    expect(await code(fetchPage(`${base}/pdf`, open))).toBe("not-html");
  });

  test("연결할 수 없으면 오류다", async () => {
    expect(await code(fetchPage("http://127.0.0.1:1/", open))).toBe("fetch");
  });
});
