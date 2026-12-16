import { isIP } from "node:net";

function parseIPv4(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const bytes = parts.map(Number);
  return bytes.every((b) => Number.isInteger(b) && b >= 0 && b <= 255)
    ? bytes
    : null;
}

/** IPv6 문자열을 16바이트로 푼다. 끝이 IPv4 표기(::ffff:1.2.3.4)여도 처리한다. */
function parseIPv6(ip: string): number[] | null {
  let text = ip.split("%")[0];
  const tail = text.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (tail) {
    const v4 = parseIPv4(tail[1]);
    if (!v4) return null;
    const hi = ((v4[0] << 8) | v4[1]).toString(16);
    const lo = ((v4[2] << 8) | v4[3]).toString(16);
    text = text.slice(0, -tail[1].length) + `${hi}:${lo}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...rest];
  const bytes: number[] = [];
  for (const g of groups) {
    const n = parseInt(g, 16);
    if (!/^[0-9a-f]{1,4}$/i.test(g) || Number.isNaN(n)) return null;
    bytes.push(n >> 8, n & 0xff);
  }
  return bytes.length === 16 ? bytes : null;
}

function isBlockedIPv4([a, b, c]: number[]): boolean {
  return (
    a === 0 || // 0.0.0.0/8
    a === 10 || // 사설망
    a === 127 || // 루프백
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // 링크 로컬(클라우드 메타데이터 포함)
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 198 && (b === 18 || b === 19)) || // 벤치마크 대역
    a >= 224 // 멀티캐스트·예약·브로드캐스트
  );
}

/** 공개 인터넷이 아닌 주소(로컬호스트, 사설망, 링크 로컬 등)이면 true. 해석할 수 없는 값도 막는다. */
export function isBlockedAddress(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) {
    const v4 = parseIPv4(ip);
    return !v4 || isBlockedIPv4(v4);
  }
  if (kind === 6) {
    const b = parseIPv6(ip);
    if (!b) return true;
    const allZeroUntil = (n: number) => b.slice(0, n).every((x) => x === 0);
    if (allZeroUntil(15) && (b[15] === 0 || b[15] === 1)) return true; // :: , ::1
    if (b[0] === 0xfe && (b[1] & 0xc0) === 0x80) return true; // fe80::/10
    if ((b[0] & 0xfe) === 0xfc) return true; // fc00::/7
    if (b[0] === 0xff) return true; // 멀티캐스트
    // IPv4를 품은 주소는 그 IPv4로 판단한다.
    if (allZeroUntil(10) && b[10] === 0xff && b[11] === 0xff)
      return isBlockedIPv4(b.slice(12)); // ::ffff:a.b.c.d
    if (allZeroUntil(12)) return isBlockedIPv4(b.slice(12)); // ::a.b.c.d
    if (b[0] === 0x00 && b[1] === 0x64 && b[2] === 0xff && b[3] === 0x9b && b.slice(4, 12).every((x) => x === 0))
      return isBlockedIPv4(b.slice(12)); // 64:ff9b::/96
    if (b[0] === 0x20 && b[1] === 0x02) return isBlockedIPv4(b.slice(2, 6)); // 6to4
    return false;
  }
  return true;
}
