import { isAuthRetryableFetchError } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/client";

type ArticleToSave = { url: string; title: string; author: string; markdown: string };
type SaveOutcome =
  | { status: "created" | "updated"; id: string }
  | { status: "signed-out" | "failed" };

/**
 * 변환 결과를 저장한다. 같은 URL이 이미 있으면 그 글을 새 내용으로 바꾼다.
 * 본문이 5MB까지 커질 수 있어 Server Action(기본 1MB)을 거치지 않고 Data API로 바로 보낸다.
 * 누구의 글인지, 언제 저장했는지는 데이터베이스가 정한다.
 */
export async function saveArticle({ url, title, author, markdown }: ArticleToSave): Promise<SaveOutcome> {
  const supabase = createClient();
  const { data: auth, error: authError } = await supabase.auth.getSession();
  if (!auth.session) {
    return { status: isAuthRetryableFetchError(authError) ? "failed" : "signed-out" };
  }

  const articles = supabase.from("saved_articles");
  const inserted = await articles.insert({ url, title, author, markdown }).select("id").single();
  if (!inserted.error) return { status: "created", id: inserted.data.id };
  if (inserted.error.code !== "23505") return { status: "failed" };

  const updated = await articles.update({ title, author, markdown }).eq("url", url).select("id").single();
  return updated.error ? { status: "failed" } : { status: "updated", id: updated.data.id };
}

/** 저장한 글을 지운다. 이미 없는 글이면 지운 것으로 본다. */
export async function deleteArticle(id: string): Promise<boolean> {
  const { error } = await createClient().from("saved_articles").delete().eq("id", id);
  return !error;
}
