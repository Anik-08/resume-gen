import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";

export const metadata: Metadata = {
  title: "History · Craftura",
  description: "Resume history has moved to My Resumes.",
};

export default function HistoryPage() {
  permanentRedirect("/myresumes");
}
