"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

export type UpdateProfileState = { ok: boolean; message: string | null };

export async function updateProfile(
  _prev: UpdateProfileState,
  formData: FormData,
): Promise<UpdateProfileState> {
  const supabase = await createClient();

  // 서버에서 검증된 신원만 사용합니다.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { ok: false, message: "로그인이 필요합니다." };

  const displayName = String(formData.get("display_name") ?? "").trim();
  if (displayName.length > 50) {
    return { ok: false, message: "이름은 50자 이하로 입력하세요." };
  }

  const { data: updated, error } = await supabase
    .from("profiles")
    .update({ display_name: displayName || null })
    .eq("id", userId)
    .select("id");

  if (error) return { ok: false, message: error.message };
  if (!updated?.length) return { ok: false, message: "프로필을 찾을 수 없습니다." };

  revalidatePath("/settings");
  return { ok: true, message: "저장했습니다." };
}
