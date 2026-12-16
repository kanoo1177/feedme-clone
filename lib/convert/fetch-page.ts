import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import zlib from "node:zlib";

import { ConvertError } from "./errors";
import { isBlockedAddress } from "./ip";

export const FETCH_TIMEOUT_MS = 10_000;
export const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;

type LookupFn = typeof dnsLookup;

export type FetchOptions = {
  timeoutMs?: number;
  maxBytes?: number;
  /** 테스트에서만 바꾼다. 기본값은 사설망·로컬호스트·링크 로컬을 막는다. */
  isBlockedAddress?: (ip: string) => boolean;
  /** 테스트에서만 바꾼다. 기본값은 시스템 DNS. */
  lookup?: LookupFn;
};

export type FetchedPage = { html: string; finalUrl: string };

const BLOCKED = () =>
  new ConvertError(
    "blocked",
    "로컬호스트나 사설망 주소는 보안상 변환하지 않습니다. 공개된 웹 페이지 주소를 입력하세요.",
  );

function bareHost(hostname: string) {
  return hostname.replace(/^\[|\]$/g, "");
}

/** 접속 직전 DNS 결과를 검사하는 lookup. 검사한 주소로만 연결되므로 DNS 재바인딩도 막는다. */
function guardedLookup(
  blocked: (ip: string) => boolean,
  lookup: LookupFn,
) {
  return (
    hostname: string,
    options: { all?: boolean; family?: number },
    callback: (...args: unknown[]) => void,
  ) => {
    lookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err);
      const list = addresses as LookupAddress[];
      if (list.length === 0 || list.some((a) => blocked(a.address))) {
        return callback(BLOCKED());
      }
      if (options.all) return callback(null, list);
      callback(null, list[0].address, list[0].family);
    });
  };
}

function requestOnce(
  url: URL,
  signal: AbortSignal,
  opts: Required<Pick<FetchOptions, "maxBytes" | "isBlockedAddress" | "lookup">>,
): Promise<{ status: number; location?: string; contentType: string; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const host = bareHost(url.hostname);
    if (isIP(host) && opts.isBlockedAddress(host)) return reject(BLOCKED());

    const client = url.protocol === "https:" ? https : http;
    const req = client.request(
      url,
      {
        method: "GET",
        signal,
        lookup: guardedLookup(opts.isBlockedAddress, opts.lookup) as never,
        headers: {
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-language": "ko,en;q=0.8",
          "accept-encoding": "gzip, deflate, br",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const location = res.headers.location;
        const contentType = String(res.headers["content-type"] ?? "");
        if (status >= 300 && status < 400 && location) {
          res.resume();
          return resolve({ status, location, contentType, body: Buffer.alloc(0) });
        }
        if (status >= 400) {
          res.resume();
          return resolve({ status, contentType, body: Buffer.alloc(0) });
        }
        if (!/html|xhtml/i.test(contentType)) {
          res.resume();
          return reject(new ConvertError("not-html"));
        }
        const declared = Number(res.headers["content-length"]);
        if (declared > opts.maxBytes) {
          res.destroy();
          return reject(tooLarge());
        }

        const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase();
        let stream: NodeJS.ReadableStream = res;
        if (encoding === "gzip" || encoding === "x-gzip") stream = res.pipe(zlib.createGunzip());
        else if (encoding === "deflate") stream = res.pipe(zlib.createInflate());
        else if (encoding === "br") stream = res.pipe(zlib.createBrotliDecompress());

        const chunks: Buffer[] = [];
        let size = 0;
        stream.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > opts.maxBytes) {
            res.destroy();
            reject(tooLarge());
            return;
          }
          chunks.push(chunk);
        });
        stream.on("end", () =>
          resolve({ status, contentType, body: Buffer.concat(chunks) }),
        );
        stream.on("error", (e) => reject(e));
        res.on("error", (e) => reject(e));
      },
    );
    req.on("error", reject);
    req.end();
  });
}

const tooLarge = () =>
  new ConvertError("fetch", "페이지가 너무 큽니다(최대 5MB). 더 작은 페이지 주소로 다시 시도하세요.");

function decode(body: Buffer, contentType: string): string {
  const header = contentType.match(/charset=["']?([\w-]+)/i)?.[1];
  const head = body.subarray(0, 2048).toString("latin1");
  const meta = head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  const label = header ?? meta ?? "utf-8";
  try {
    return new TextDecoder(label).decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}

/**
 * 공개 웹 페이지의 HTML을 가져온다. 리다이렉트마다 주소를 다시 검사하고,
 * 제한 시간과 응답 크기 상한을 넘으면 ConvertError("fetch")로 끝낸다.
 */
export async function fetchPage(
  rawUrl: string,
  options: FetchOptions = {},
): Promise<FetchedPage> {
  const opts = {
    maxBytes: options.maxBytes ?? MAX_BODY_BYTES,
    isBlockedAddress: options.isBlockedAddress ?? isBlockedAddress,
    lookup: options.lookup ?? dnsLookup,
  };
  const timeoutMs = options.timeoutMs ?? FETCH_TIMEOUT_MS;
  const signal = AbortSignal.timeout(timeoutMs);

  let current: URL;
  try {
    current = new URL(rawUrl);
  } catch {
    throw new ConvertError("invalid");
  }

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (current.protocol !== "http:" && current.protocol !== "https:") {
        throw hop === 0 ? new ConvertError("invalid") : BLOCKED();
      }
      const res = await requestOnce(current, signal, opts);
      if (res.location) {
        try {
          current = new URL(res.location, current);
        } catch {
          throw new ConvertError("fetch", "리다이렉트 주소가 올바르지 않습니다.");
        }
        continue;
      }
      if (res.status >= 400) {
        throw new ConvertError(
          "fetch",
          [401, 403, 429].includes(res.status)
            ? `사이트가 ${res.status} 응답을 보냈습니다. 서버에서 오는 요청을 막는 사이트일 수 있습니다. 주소를 확인하고 다시 시도하세요.`
            : `사이트가 ${res.status} 응답을 보냈습니다. 주소를 확인하고 다시 시도하세요.`,
        );
      }
      return { html: decode(res.body, res.contentType), finalUrl: current.href };
    }
    throw new ConvertError("fetch", "리다이렉트가 너무 많습니다.");
  } catch (error) {
    if (error instanceof ConvertError) throw error;
    if (signal.aborted) {
      throw new ConvertError(
        "fetch",
        "10초 안에 응답하지 않아 중단했습니다. 주소를 확인하고 다시 시도하세요.",
      );
    }
    throw new ConvertError(
      "fetch",
      "사이트에 연결하지 못했습니다. 주소를 확인하고 다시 시도하세요.",
    );
  }
}
