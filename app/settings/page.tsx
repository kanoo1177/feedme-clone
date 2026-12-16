import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { ProfileForm } from "./profile-form";

export default async function SettingsPage() {
  const supabase = await createClient();

  // proxy.ts에서 한 번 막지만, 페이지에서도 서버가 검증한 신원으로 다시 확인합니다.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/auth/login?next=/settings");

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, display_name")
    .eq("id", userId)
    .maybeSingle();

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-6 pb-12 sm:px-6">
      <h1 className="font-heading text-2xl font-bold tracking-tight">설정</h1>
      <p className="mt-2 mb-6 text-sm text-muted-foreground">프로필 정보를 확인하고 이름을 바꿉니다.</p>
      <ProfileForm
        email={profile?.email ?? String(data?.claims?.email ?? "")}
        displayName={profile?.display_name ?? ""}
      />
    </main>
  );
}
