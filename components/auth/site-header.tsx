import Link from "next/link";

import { LogoutButton } from "@/components/auth/logout-button";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export async function SiteHeader() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims);

  return (
    <div className="mx-auto flex w-full max-w-2xl items-center justify-end gap-1 px-4 pt-2 sm:px-6">
      {isSignedIn ? (
        <>
          <Link href="/saved" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            저장한 글
          </Link>
          <Link href="/settings" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            설정
          </Link>
          <LogoutButton />
        </>
      ) : (
        <Link href="/auth/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          로그인
        </Link>
      )}
    </div>
  );
}
