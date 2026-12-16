import { CircleAlertIcon } from "lucide-react";
import { notFound, redirect } from "next/navigation";

import { SavedArticle } from "@/components/saved/saved-article";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { createClient } from "@/lib/supabase/server";

const INVALID_UUID = "22P02";

export default async function SavedArticlePage({ params }: PageProps<"/saved/[id]">) {
  const { id } = await params;
  const supabase = await createClient();

  // proxy.ts에서 한 번 막지만, 페이지에서도 서버가 검증한 신원으로 다시 확인합니다.
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect(`/auth/login?next=${encodeURIComponent(`/saved/${id}`)}`);

  const { data: article, error } = await supabase
    .from("saved_articles")
    .select("id, title, author, markdown, url, saved_at")
    .eq("id", id)
    .maybeSingle();

  if (error && error.code !== INVALID_UUID) {
    console.error("saved article load failed", error);
    return (
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertTitle>글을 불러오지 못했습니다</AlertTitle>
        <AlertDescription>저장소에 연결하는 데 문제가 있습니다. 잠시 후 새로고침해 주세요.</AlertDescription>
      </Alert>
    );
  }

  // RLS가 다른 사용자의 글을 없는 글과 똑같이 만들어 줍니다.
  if (!article) notFound();

  return <SavedArticle article={article} />;
}
