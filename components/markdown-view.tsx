import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

/**
 * 변환한 Markdown을 렌더링한다. 원시 HTML은 렌더링하지 않고(rehype-raw 없음),
 * javascript: 같은 위험한 링크 주소는 react-markdown 기본 변환이 제거한다.
 */
export function MarkdownView({ children, className }: { children: string; className?: string }) {
  return (
    <div
      className={cn(
        "text-[15px] leading-7 wrap-anywhere [&>:first-child]:mt-0",
        className,
      )}
    >
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: (p) => <h2 className="mt-7 mb-2 text-xl leading-snug font-semibold" {...strip(p)} />,
          h2: (p) => <h2 className="mt-7 mb-2 text-lg leading-snug font-semibold" {...strip(p)} />,
          h3: (p) => <h3 className="mt-6 mb-2 text-base font-semibold" {...strip(p)} />,
          h4: (p) => <h4 className="mt-5 mb-2 text-base font-semibold" {...strip(p)} />,
          h5: (p) => <h5 className="mt-5 mb-2 text-sm font-semibold" {...strip(p)} />,
          h6: (p) => <h6 className="mt-5 mb-2 text-sm font-semibold" {...strip(p)} />,
          p: (p) => <p className="mb-3.5" {...strip(p)} />,
          ul: (p) => <ul className="mb-3.5 list-disc pl-5" {...strip(p)} />,
          ol: (p) => <ol className="mb-3.5 list-decimal pl-5" {...strip(p)} />,
          li: (p) => <li className="my-0.5" {...strip(p)} />,
          hr: () => <hr className="my-6 border-border" />,
          a: ({ href, children }) => (
            <a
              href={href}
              {...(href?.startsWith("#") ? {} : { target: "_blank" })}
              rel="noopener noreferrer nofollow"
              className="underline underline-offset-4 hover:decoration-muted-foreground"
            >
              {children}
            </a>
          ),
          blockquote: (p) => (
            <blockquote
              className="mb-3.5 border-l-[3px] border-border py-0.5 pl-3.5 text-muted-foreground"
              {...strip(p)}
            />
          ),
          pre: (p) => (
            <pre
              className="mb-4 overflow-x-auto rounded-md bg-muted px-3.5 py-3 text-[12.5px] leading-relaxed [&_code]:bg-transparent [&_code]:p-0 [&_code]:whitespace-pre"
              {...strip(p)}
            />
          ),
          code: (p) => (
            <code className="rounded bg-muted px-1.5 py-px font-mono text-[13px]" {...strip(p)} />
          ),
          table: (p) => (
            <div className="mb-4 overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-[13.5px]" {...strip(p)} />
            </div>
          ),
          th: (p) => (
            <th className="border-b border-border px-2.5 py-2 text-left font-semibold" {...strip(p)} />
          ),
          td: (p) => <td className="border-b border-border px-2.5 py-2 text-left" {...strip(p)} />,
          img: ({ src, alt }) => (
            // 임의 사이트의 이미지라 next/image 최적화를 쓸 수 없다.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={typeof src === "string" ? src : undefined}
              alt={alt ?? ""}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="mb-4 h-auto max-w-full rounded-md"
            />
          ),
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}

// react-markdown이 넘기는 node 속성을 DOM에 흘리지 않는다.
function strip<T extends { node?: unknown }>(props: T): Omit<T, "node"> {
  const rest = { ...props };
  delete rest.node;
  return rest;
}
