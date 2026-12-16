import { vi } from "vitest";

const COOKIE = "sb-test-auth-token";

/** 테스트 전용: @supabase/ssr 브라우저 클라이언트가 읽는 세션 쿠키를 심는다. */
export function signInForTest() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable");
  const session = {
    access_token: "header.payload.signature",
    refresh_token: "refresh",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: "00000000-0000-4000-8000-00000000000a" },
  };
  document.cookie = `${COOKIE}=base64-${btoa(JSON.stringify(session)).replace(/=+$/, "")}; path=/`;
}

export function signOutForTest() {
  document.cookie = `${COOKIE}=; path=/; max-age=0`;
}
