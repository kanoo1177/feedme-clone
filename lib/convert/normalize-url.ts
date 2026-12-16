/**
 * 입력란 문자열을 변환할 주소로 바꾼다. 스킴이 없으면 https://를 붙인다.
 * 형식이 틀리면 null. 서버와 브라우저가 같은 규칙을 쓴다.
 */
export function normalizeUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text)
    ? text
    : `https://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname;
  const looksLikeHost =
    host.includes(".") || host.includes(":") || host === "localhost";
  return looksLikeHost ? withScheme : null;
}

/** 입력란에 보여 줄 값: 스킴만 보충하고, 고칠 수 없는 입력은 그대로 둔다. */
export function displayUrl(raw: string): string {
  return normalizeUrl(raw) ?? raw;
}
