"use client";

import { BookmarkCheckIcon, BookmarkIcon, Loader2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { saveArticle } from "@/lib/saved-articles";

const TOAST_SHORT = 2000;
const TOAST_LONG = 6000;

type State = { kind: "unsaved" } | { kind: "saving" } | { kind: "saved"; id: string };

/** 저장 상태는 변환 결과 한 건에 묶인다. 결과가 사라지면 이 컴포넌트와 함께 사라진다. */
export function SaveButton({
  article,
}: {
  article: { url: string; title: string; author: string; markdown: string };
}) {
  const [state, setState] = useState<State>({ kind: "unsaved" });

  async function save() {
    setState({ kind: "saving" });
    const outcome = await saveArticle(article);
    if (outcome.status === "created" || outcome.status === "updated") {
      setState({ kind: "saved", id: outcome.id });
      toast.success(
        outcome.status === "created" ? "저장했습니다" : "이미 저장한 글이라 최신 내용으로 바꿨습니다",
        { duration: TOAST_SHORT },
      );
      return;
    }
    setState({ kind: "unsaved" });
    if (outcome.status === "signed-out") {
      toast("로그인하면 저장할 수 있습니다", {
        duration: TOAST_LONG,
        action: (
          <Link href="/auth/login" className={buttonVariants({ size: "sm", className: "ml-auto" })}>
            로그인
          </Link>
        ),
      });
      return;
    }
    toast.error("저장하지 못했습니다. 다시 시도해 주세요", { duration: TOAST_LONG });
  }

  if (state.kind === "saved") {
    return (
      <>
        <Link href={`/saved/${state.id}`} className={buttonVariants({ variant: "link" })}>
          저장한 글 보기
        </Link>
        <Button variant="outline" disabled>
          <BookmarkCheckIcon />
          저장됨
        </Button>
      </>
    );
  }

  const saving = state.kind === "saving";
  return (
    <Button variant="outline" disabled={saving} onClick={save}>
      {saving ? <Loader2Icon className="animate-spin" /> : <BookmarkIcon />}
      {saving ? "저장 중" : "저장"}
    </Button>
  );
}
