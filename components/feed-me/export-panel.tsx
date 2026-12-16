"use client";

import {
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  PlusIcon,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { MarkdownView } from "@/components/markdown-view";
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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { buildDocument, buildOpenText, downloadFileName } from "@/lib/export";

const PRESETS = ["요약해줘", "한국어로 번역해줘", "쉽게 설명해줘"];

const SERVICES = {
  chatgpt: { name: "ChatGPT", url: "https://chatgpt.com/" },
  claude: { name: "Claude", url: "https://claude.ai/new" },
} as const;

const TOAST_SHORT = 2000;
const TOAST_LONG = 6000;

/** 프롬프트 영역의 상태. 결과를 다시 변환해도 문구가 남도록 상태는 화면이 가진다. */
export function usePrompt() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return { open, setOpen, text, setText };
}

/** 변환 화면과 다시 보기가 함께 쓰는 내보내기, 프롬프트, 본문 영역. `actions`는 복사하기 앞에 놓인다. */
export function ExportPanel({
  article,
  prompt,
  actions,
}: {
  article: { title: string; markdown: string; domain: string };
  prompt: ReturnType<typeof usePrompt>;
  actions?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const text = buildDocument(article.title, article.markdown);

  async function writeClipboard(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  async function copy() {
    if (!(await writeClipboard(text))) {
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

  function download() {
    const name = downloadFileName(article.title, article.domain);
    const href = URL.createObjectURL(
      new Blob([text], { type: "text/markdown;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    toast.success(`${name} 파일을 저장했습니다`, { duration: TOAST_SHORT });
  }

  async function openIn(service: keyof typeof SERVICES) {
    const effectivePrompt = prompt.open ? prompt.text : "";
    const hasPrompt = effectivePrompt.trim() !== "";
    const openText = buildOpenText(effectivePrompt, text);
    if (!(await writeClipboard(openText))) {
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

  const selectedPreset = PRESETS.find((p) => p === prompt.text.trim());

  return (
    <>
      <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2">
        {actions}
        <ButtonGroup>
          <Button variant="outline" onClick={copy}>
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
              <DropdownMenuItem onClick={download}>
                <DownloadIcon />
                .md 다운로드
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>복사하고 새 탭에서 열기</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => openIn("chatgpt")}>
                  ChatGPT로 열기
                  <ExternalLinkIcon className="ml-auto text-muted-foreground" />
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openIn("claude")}>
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
        aria-expanded={prompt.open}
        aria-controls="prompt-panel"
        onClick={() => prompt.setOpen(!prompt.open)}
      >
        <PlusIcon />
        프롬프트 추가하기
        <ChevronDownIcon className={prompt.open ? "rotate-180" : undefined} />
      </Button>
      {prompt.open && (
        <div id="prompt-panel" className="mt-2.5 flex flex-col gap-2.5">
          <Textarea
            autoFocus
            value={prompt.text}
            onChange={(e) => prompt.setText(e.target.value)}
            placeholder="ex) 이 글을 요약해줘"
            aria-label="프롬프트"
            className="min-h-16"
          />
          <ToggleGroup
            aria-label="프롬프트 프리셋"
            value={selectedPreset ? [selectedPreset] : []}
            onValueChange={(value) => prompt.setText(value[0] ?? "")}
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
      <MarkdownView>{article.markdown}</MarkdownView>
    </>
  );
}
