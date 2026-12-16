import { parseHTML } from "linkedom";
import { Defuddle } from "defuddle/node";

export type Extracted = {
  title: string;
  author: string;
  markdown: string;
};

/** HTML 문자열에서 제목·저자·본문 Markdown을 뽑는다. 본문이 없으면 markdown이 빈 문자열이다. */
export async function extract(html: string, url: string): Promise<Extracted> {
  const { document } = parseHTML(html);
  const result = await Defuddle(document as unknown as Document, url, {
    markdown: true,
  });
  return {
    title: (result.title ?? "").trim(),
    author: (result.author ?? "").trim(),
    markdown: (result.content ?? "").trim(),
  };
}
