import type { ReactNode } from "react";

// ponytail: only the inline Markdown models actually write (bold, italic, code, heading lines). Lists stay as
// text under whitespace-pre-wrap. Builds React nodes, never HTML, so model text can't inject markup.
const INLINE = /\*\*([^*\n]+)\*\*|\*([^*\s][^*\n]*?)\*|`([^`\n]+)`/g;

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${m.index}`;
    if (m[1] !== undefined) out.push(<strong key={k}>{m[1]}</strong>);
    else if (m[2] !== undefined) out.push(<em key={k}>{m[2]}</em>);
    else out.push(<code key={k}>{m[3]}</code>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Model text with its light Markdown rendered. Keep the container on whitespace-pre-wrap for line breaks. */
export function md(text: string): ReactNode[] {
  return text.split("\n").flatMap((line, i) => {
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const nodes = heading ? [<strong key={`h${i}`}>{inline(heading[1], `h${i}`)}</strong>] : inline(line, `l${i}`);
    return i === 0 ? nodes : ["\n", ...nodes];
  });
}
