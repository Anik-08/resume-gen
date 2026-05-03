import { FC } from "react";
import { TemplateProps } from "../../types";
import Template1 from "./Template1";
import Template2 from "./Template2";
import Template3 from "./Template3";
import Template4 from "./Template4";

export interface TemplateObj {
  id: number;
  name: string;
  description: string;
  atsScore: number;
  component: FC<TemplateProps>;
}

export const TEMPLATES: TemplateObj[] = [
  {
    id: 1,
    name: "Classic Blue",
    description: "Jake + Harvard merged, single-column ATS",
    atsScore: 99,
    component: Template1,
  },
  {
    id: 2,
    name: "Steel Rule",
    description: "Minimal grey with steel divider lines",
    atsScore: 97,
    component: Template2,
  },
  {
    id: 3,
    name: "Clean Slate",
    description: "Modern single-column with divider headings",
    atsScore: 98,
    component: Template3,
  },
  {
    id: 4,
    name: "Blueprint",
    description: "Single-column with subtle section bands",
    atsScore: 97,
    component: Template4,
  },
];
