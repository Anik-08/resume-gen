import CoverLetterClient from "./CoverLetterClient";

export const metadata = {
  title: "Cover Letter Generator | Craftura",
  description: "Generate a personalized cover letter from your resume in seconds.",
};

export default function CoverLetterPage() {
  return (
    <main className="p-6">
      <CoverLetterClient />
    </main>
  );
}
