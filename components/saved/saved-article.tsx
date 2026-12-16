"use client";

import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";
import Link from "next/link";

import { ExportPanel, usePrompt } from "@/components/feed-me/export-panel";
import { DeleteButton } from "@/components/saved/delete-button";
import { LocalDate } from "@/components/saved/local-date";
import { buttonVariants } from "@/components/ui/button";

export function SavedArticle({
  article,
}: {
  article: {
    id: string;
    title: string;
    author: string;
    markdown: string;
    url: string;
    saved_at: string;
  };
}) {
  const prompt = usePrompt();

  return (
    <>
      <Link
        href="/saved"
        className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2.5" })}
      >
        <ArrowLeftIcon />
        목록
      </Link>
      <h1 className="mt-3 text-[22px] leading-snug font-bold tracking-tight text-balance wrap-anywhere">
        {article.title}
      </h1>
      <p className="mt-1.5 text-[13px] text-muted-foreground wrap-anywhere">
        {article.author && `${article.author} · `}
        <LocalDate value={article.saved_at} /> 저장 ·{" "}
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-foreground"
        >
          원문 보기
          <ExternalLinkIcon className="size-3" />
        </a>
      </p>
      <ExportPanel
        article={{ ...article, domain: new URL(article.url).hostname }}
        prompt={prompt}
        actions={<DeleteButton id={article.id} />}
      />
    </>
  );
}
