import { Suspense } from "react";

import { SignUpForm } from "@/components/auth/sign-up-form";

export default function Page() {
  return (
    <main className="flex w-full flex-1 items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <Suspense>
          <SignUpForm />
        </Suspense>
      </div>
    </main>
  );
}
