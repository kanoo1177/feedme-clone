import { BookmarkIcon, CircleAlertIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { LocalDate } from "@/components/saved/local-date";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { createClient } from "@/lib/supabase/server";

export default async function SavedPage() {
  const supabase = await createClient();

  // proxy.ts에서 한 번 막지만, 페이지에서도 서버가 검증한 신원으로 다시 확인합니다.
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/auth/login?next=%2Fsaved");

  // 본문은 다시 보기에서만 불러옵니다. 누구의 글인지는 RLS가 가릅니다.
  const { data: articles, error } = await supabase
    .from("saved_articles")
    .select("id, title, author, url, saved_at")
    .order("saved_at", { ascending: false });
  if (error) console.error("saved articles list failed", error);

  return (
    <>
      <h1 className="mb-6 font-heading text-2xl font-bold tracking-tight">저장한 글</h1>
      {error ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>저장한 글을 불러오지 못했습니다</AlertTitle>
          <AlertDescription>저장소에 연결하는 데 문제가 있습니다. 잠시 후 새로고침해 주세요.</AlertDescription>
        </Alert>
      ) : articles.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookmarkIcon />
            </EmptyMedia>
            <EmptyTitle>아직 저장한 글이 없습니다</EmptyTitle>
            <EmptyDescription>URL을 변환한 뒤 저장을 누르면 여기에 모입니다.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/" className={buttonVariants()}>
              변환하러 가기
            </Link>
          </EmptyContent>
        </Empty>
      ) : (
        <ItemGroup>
          {articles.map((article) => (
            <div key={article.id} role="listitem">
              <Item variant="outline" render={<Link href={`/saved/${article.id}`} />}>
                <ItemContent>
                  <ItemTitle className="line-clamp-2 wrap-anywhere">{article.title}</ItemTitle>
                  <ItemDescription className="line-clamp-none wrap-anywhere">
                    {article.author && `${article.author} · `}
                    {new URL(article.url).hostname} · <LocalDate value={article.saved_at} />
                  </ItemDescription>
                </ItemContent>
              </Item>
            </div>
          ))}
        </ItemGroup>
      )}
    </>
  );
}
