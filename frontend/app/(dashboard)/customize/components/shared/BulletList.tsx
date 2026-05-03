import React from "react";
import { renderInlineFormatting } from "./inlineFormat";

export const BulletList = ({ items }: { items: string[] }) => (
  <ul style={{ margin: "4px 0 0", paddingLeft: 16, listStyleType: "disc", listStylePosition: "outside" }}>
    {items.map((b, i) => (
      <li key={i} style={{ fontSize: 12, lineHeight: 1.55, marginBottom: 2 }}>
        {renderInlineFormatting(b)}
      </li>
    ))}
  </ul>
);
