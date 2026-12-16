/** 복사하기·다운로드·열기가 모두 쓰는 문서: `# 제목`, 빈 줄, 본문. */
export function buildDocument(title: string, markdown: string): string {
  return `# ${title}\n\n${markdown}`;
}

/** 열기에만 프롬프트를 붙인다. 프롬프트가 비어 있으면 문서만 돌려준다. */
export function buildOpenText(prompt: string, document: string): string {
  const text = prompt.trim();
  return text ? `${text}\n\n${document}` : document;
}

/** 페이지 제목에서 파일 이름을 만든다. 쓸 수 없는 문자를 빼고, 비면 도메인 이름을 쓴다. */
export function downloadFileName(title: string, domain: string): string {
  const cleaned = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim();
  const base = (cleaned || domain).slice(0, 120).trim();
  return `${base}.md`;
}
