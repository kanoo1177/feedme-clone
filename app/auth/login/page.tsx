import { Suspense } from "react";

import { LoginForm } from "@/components/auth/login-form";

export default function Page() {
  return (
    <main className="flex w-full flex-1 items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
