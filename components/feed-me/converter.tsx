"use client";

import { ArrowRightIcon, CircleAlertIcon, Loader2Icon, XIcon } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

import { ExportPanel, usePrompt } from "@/components/feed-me/export-panel";
import { SaveButton } from "@/components/feed-me/save-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { displayUrl } from "@/lib/convert/normalize-url";

type Result = { url: string; title: string; author: string; markdown: string; domain: string };
type Phase =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; title: string; description: string }
  | { kind: "result"; result: Result };

export function Converter() {
  const [url, setUrl] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const prompt = usePrompt();
  const inputRef = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);

  const loading = phase.kind === "loading";

  async function convert() {
    if (loading || !url.trim()) return;
    const shown = displayUrl(url);
    setUrl(shown);
    const id = ++requestId.current;
    setPhase({ kind: "loading" });
    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: shown }),
      });
      const data = await res.json();
      if (id !== requestId.current) return;
      if (!res.ok) {
        setPhase({ kind: "error", title: data.error.title, description: data.error.description });
        return;
      }
      let domain = shown;
      try {
        domain = new URL(shown).hostname;
      } catch {}
      setPhase({ kind: "result", result: { ...data, url: shown, domain } });
    } catch {
      if (id !== requestId.current) return;
      setPhase({
        kind: "error",
        title: "변환 서버에 연결하지 못했습니다",
        description: "네트워크 상태를 확인하고 화살표 버튼으로 다시 시도하세요.",
      });
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void convert();
  }

  function clear() {
    requestId.current++;
    setUrl("");
    setPhase({ kind: "idle" });
    inputRef.current?.focus();
  }

  return (
    <div className="flex flex-col">
      <form onSubmit={onSubmit} autoComplete="off">
        <InputGroup className="h-12">
          <InputGroupInput
            ref={inputRef}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            readOnly={loading}
            placeholder="https://"
            aria-label="웹 페이지 URL"
            inputMode="url"
            className="h-full"
          />
          <InputGroupAddon align="inline-end">
            {url && (
              <InputGroupButton
                type="button"
                size="icon-sm"
                aria-label="지우기"
                onClick={clear}
              >
                <XIcon />
              </InputGroupButton>
            )}
            <Separator orientation="vertical" className="mx-1 h-5" />
            <InputGroupButton
              type="submit"
              variant="default"
              size="icon-sm"
              aria-label={loading ? "변환 중" : "변환"}
              disabled={loading || !url.trim()}
            >
              {loading ? <Loader2Icon className="animate-spin" /> : <ArrowRightIcon />}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>

      {phase.kind !== "idle" && <Separator className="my-8" />}

      {phase.kind === "loading" && (
        <div aria-busy="true" aria-label="변환 중" role="status">
          <Skeleton className="h-[26px] w-[46%]" />
          <Skeleton className="mt-2.5 ml-auto h-[30px] w-[120px]" />
          <Skeleton className="mt-8 h-3.5 w-full" />
          <Skeleton className="mt-3 h-3.5 w-[92%]" />
          <Skeleton className="mt-3 h-3.5 w-[64%]" />
        </div>
      )}

      {phase.kind === "error" && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>{phase.title}</AlertTitle>
          <AlertDescription>{phase.description}</AlertDescription>
        </Alert>
      )}

      {phase.kind === "result" && (
        <div>
          <h2 className="text-[22px] leading-snug font-bold tracking-tight text-balance wrap-anywhere">
            {phase.result.title}
          </h2>
          {phase.result.author && (
            <p className="mt-1.5 text-[13px] text-muted-foreground">{phase.result.author}</p>
          )}

          <ExportPanel
            article={phase.result}
            prompt={prompt}
            actions={<SaveButton article={phase.result} />}
          />
        </div>
      )}
    </div>
  );
}
