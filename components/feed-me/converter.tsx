"use client";

import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  Loader2Icon,
  PlusIcon,
  XIcon,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { MarkdownView } from "@/components/markdown-view";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { displayUrl } from "@/lib/convert/normalize-url";
import { buildDocument, buildOpenText, downloadFileName } from "@/lib/export";

type Result = { title: string; author: string; markdown: string; domain: string };
type Phase =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; title: string; description: string }
  | { kind: "result"; result: Result };

const PRESETS = ["요약해줘", "한국어로 번역해줘", "쉽게 설명해줘"];

const SERVICES = {
  chatgpt: { name: "ChatGPT", url: "https://chatgpt.com/" },
  claude: { name: "Claude", url: "https://claude.ai/new" },
} as const;

const TOAST_SHORT = 2000;
const TOAST_LONG = 6000;

export function Converter() {
  const [url, setUrl] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [promptOpen, setPromptOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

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
      setPhase({ kind: "result", result: { ...data, domain } });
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

  function documentOf(r: Result) {
    return buildDocument(r.title, r.markdown);
  }

  async function writeClipboard(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  async function copy(r: Result) {
    if (!(await writeClipboard(documentOf(r)))) {
      toast.error("복사하지 못했습니다", {
        description: "브라우저가 클립보드 접근을 막았습니다. 본문을 직접 선택해 복사하세요.",
        duration: TOAST_LONG,
      });
      return;
    }
    setCopied(true);
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 1800);
    toast.success("본문을 복사했습니다", { duration: TOAST_SHORT });
  }

  function download(r: Result) {
    const name = downloadFileName(r.title, r.domain);
    const href = URL.createObjectURL(
      new Blob([documentOf(r)], { type: "text/markdown;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    toast.success(`${name} 파일을 저장했습니다`, { duration: TOAST_SHORT });
  }

  async function openIn(service: keyof typeof SERVICES, r: Result) {
    const effectivePrompt = promptOpen ? prompt : "";
    const hasPrompt = effectivePrompt.trim() !== "";
    const text = buildOpenText(effectivePrompt, documentOf(r));
    if (!(await writeClipboard(text))) {
      toast.error("복사하지 못해 새 탭을 열지 않았습니다", {
        description: "‘복사하기’ 버튼으로 직접 복사한 뒤 대화 창에 붙여넣으세요.",
        duration: TOAST_LONG,
      });
      return;
    }
    window.open(SERVICES[service].url, "_blank", "noopener,noreferrer");
    toast.success(hasPrompt ? "프롬프트와 본문을 복사했습니다" : "본문을 복사했습니다", {
      description: `새 탭의 ${SERVICES[service].name} 대화 창에 붙여넣고(Ctrl+V) 전송하세요.`,
      duration: TOAST_LONG,
    });
  }

  const selectedPreset = PRESETS.find((p) => p === prompt.trim());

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

          <div className="mt-1.5 flex justify-end">
            <ButtonGroup>
              <Button variant="outline" onClick={() => copy(phase.result)}>
                {copied ? <CheckIcon /> : <CopyIcon />}
                {copied ? "복사됨" : "복사하기"}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button variant="outline" size="icon" aria-label="다른 내보내기" />}
                >
                  <ChevronDownIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onClick={() => download(phase.result)}>
                    <DownloadIcon />
                    .md 다운로드
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>복사하고 새 탭에서 열기</DropdownMenuLabel>
                    <DropdownMenuItem onClick={() => openIn("chatgpt", phase.result)}>
                      ChatGPT로 열기
                      <ExternalLinkIcon className="ml-auto text-muted-foreground" />
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openIn("claude", phase.result)}>
                      Claude로 열기
                      <ExternalLinkIcon className="ml-auto text-muted-foreground" />
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </ButtonGroup>
          </div>

          <Button
            variant="secondary"
            size="sm"
            className="mt-0.5"
            aria-expanded={promptOpen}
            aria-controls="prompt-panel"
            onClick={() => setPromptOpen((open) => !open)}
          >
            <PlusIcon />
            프롬프트 추가하기
            <ChevronDownIcon className={promptOpen ? "rotate-180" : undefined} />
          </Button>
          {promptOpen && (
            <div id="prompt-panel" className="mt-2.5 flex flex-col gap-2.5">
              <Textarea
                autoFocus
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="ex) 이 글을 요약해줘"
                aria-label="프롬프트"
                className="min-h-16"
              />
              <ToggleGroup
                aria-label="프롬프트 프리셋"
                value={selectedPreset ? [selectedPreset] : []}
                onValueChange={(value) => setPrompt(value[0] ?? "")}
                className="flex-wrap"
              >
                {PRESETS.map((preset) => (
                  <ToggleGroupItem
                    key={preset}
                    value={preset}
                    variant="outline"
                    size="sm"
                    className="rounded-full data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground"
                  >
                    {preset}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          )}

          <Separator className="my-5" />
          <MarkdownView>{phase.result.markdown}</MarkdownView>
        </div>
      )}
    </div>
  );
}
