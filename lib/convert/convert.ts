import { ConvertError } from "./errors";
import { extract } from "./extract";
import { fetchPage, type FetchOptions } from "./fetch-page";
import { normalizeUrl } from "./normalize-url";

export type ConversionResult = {
  title: string;
  author: string;
  markdown: string;
};

/** URL 한 건을 변환한다. 실패하면 ConvertError를 던진다. */
export async function convertUrl(
  rawUrl: string,
  options?: FetchOptions,
): Promise<ConversionResult> {
  const url = normalizeUrl(rawUrl);
  if (!url) throw new ConvertError("invalid");

  const page = await fetchPage(url, options);
  const extracted = await extract(page.html, page.finalUrl);
  if (!extracted.markdown) throw new ConvertError("no-body");

  return {
    title: extracted.title || new URL(page.finalUrl).hostname,
    author: extracted.author,
    markdown: extracted.markdown,
  };
}
