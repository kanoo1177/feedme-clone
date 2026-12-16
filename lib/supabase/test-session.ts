import { vi } from "vitest";

const b64url = (value: object) =>
  btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

export const TEST_USER = { id: "00000000-0000-4000-8000-00000000000a" };
const COOKIE = "sb-test-auth-token";

/** 테스트 전용: @supabase/ssr 클라이언트가 읽는 세션 쿠키를 심는다. */
export function signInForTest() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable");
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const session = {
    access_token: `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ sub: TEST_USER.id, exp: expires_at })}.c2ln`,
    refresh_token: "refresh",
    token_type: "bearer",
    expires_in: 3600,
    expires_at,
    user: TEST_USER,
  };
  document.cookie = `${COOKIE}=base64-${b64url(session)}; path=/`;
}

export function signOutForTest() {
  document.cookie = `${COOKIE}=; path=/; max-age=0`;
}

/** `next/headers`의 cookies()를 대신한다. 서버 클라이언트도 같은 세션 쿠키를 읽는다. */
export function cookiesForTest() {
  return Promise.resolve({
    getAll: () =>
      document.cookie
        .split("; ")
        .filter(Boolean)
        .map((pair) => {
          const at = pair.indexOf("=");
          return { name: pair.slice(0, at), value: pair.slice(at + 1) };
        }),
    set: () => {},
  });
}
