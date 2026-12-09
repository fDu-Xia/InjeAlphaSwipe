import { Fragment, type ReactNode } from "react";

/**
 * Renders the small Markdown subset the AI uses (paragraphs, headings, bullet and
 * numbered lists, **bold**, *italic*, `code`) as React elements. Never injects HTML.
 */
export function ChatMarkdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) blocks.push(<p key={blocks.length}>{inline(paragraph.join(" "))}</p>);
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((item, i) => <li key={i}>{inline(item)}</li>);
    blocks.push(list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
    list = null;
  };

  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    const heading = /^#{1,6}\s+(.*)$/.exec(line);

    if (!line) {
      flushParagraph();
      flushList();
    } else if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flushList();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1]);
    } else if (heading) {
      flushParagraph();
      flushList();
      blocks.push(
        <p key={blocks.length} className="aichat-heading">
          {inline(heading[1])}
        </p>,
      );
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return <>{blocks}</>;
}

/** **bold**, __bold__, *italic*, _italic_, `code`. Unmatched markers stay as text. */
function inline(text: string): ReactNode {
  const parts: ReactNode[] = [];
  const pattern = /(\*\*|__)(.+?)\1|`([^`]+)`|(?<![\w*])[*_](?!\s)(.+?)(?<!\s)[*_](?![\w*])/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    if (match[2] !== undefined) parts.push(<strong key={index}>{inline(match[2])}</strong>);
    else if (match[3] !== undefined) parts.push(<code key={index}>{match[3]}</code>);
    else parts.push(<em key={index}>{inline(match[4])}</em>);
    last = index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.map((part, i) => <Fragment key={i}>{part}</Fragment>);
}
