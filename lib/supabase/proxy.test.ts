// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";

import { updateSession } from "./proxy";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable");
});

test.each(["/saved", "/saved/id-1"])(
  "로그인하지 않고 %s에 가면 로그인 화면으로 보내고 돌아올 주소를 남긴다",
  async (path) => {
    const response = await updateSession(new NextRequest(`http://localhost:3000${path}`));
    const location = new URL(response.headers.get("location") ?? "http://localhost:3000/no-redirect");
    expect(location.pathname).toBe("/auth/login");
    expect(location.searchParams.get("next")).toBe(path);
  },
);
