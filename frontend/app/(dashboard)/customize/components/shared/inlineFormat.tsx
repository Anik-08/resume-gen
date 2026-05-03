import React from "react";

/**
 * Minimal, safe inline formatting:
 * - `**bold**`
 * - `*italic*`
 * No nested markdown, no links, no HTML.
 */
export function renderInlineFormatting(text: string): React.ReactNode {
  if (!text) return text;

  const nodes: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  const pushText = (value: string) => {
    if (!value) return;
    nodes.push(<React.Fragment key={`t:${key++}`}>{value}</React.Fragment>);
  };

  while (i < text.length) {
    // Bold: **...**
    if (text.startsWith("**", i)) {
      const end = text.indexOf("**", i + 2);
      if (end !== -1) {
        const inner = text.slice(i + 2, end);
        nodes.push(<strong key={`b:${key++}`}>{inner}</strong>);
        i = end + 2;
        continue;
      }
    }

    // Italic: *...* (but not **)
    if (text[i] === "*" && !text.startsWith("**", i)) {
      const end = text.indexOf("*", i + 1);
      if (end !== -1) {
        const inner = text.slice(i + 1, end);
        nodes.push(<em key={`i:${key++}`}>{inner}</em>);
        i = end + 1;
        continue;
      }
    }

    // Plain text until next marker
    const nextBold = text.indexOf("**", i);
    const nextItalic = text.indexOf("*", i);
    let next = -1;
    if (nextBold !== -1 && nextItalic !== -1) next = Math.min(nextBold, nextItalic);
    else next = nextBold !== -1 ? nextBold : nextItalic;

    if (next === -1) {
      pushText(text.slice(i));
      break;
    }

    if (next > i) pushText(text.slice(i, next));
    i = next;
  }

  return nodes;
}
