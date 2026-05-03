import AtsClassicTemplate from "./AtsClassicTemplate";
import AtsModernTemplate from "./AtsModernTemplate";
import AtsCompactTemplate from "./AtsCompactTemplate";

export type TemplateId = "ats_classic" | "ats_modern" | "ats_compact";

export const templateRegistry: Record<TemplateId, any> = {
  ats_classic: AtsClassicTemplate,
  ats_modern: AtsModernTemplate,
  ats_compact: AtsCompactTemplate,
};