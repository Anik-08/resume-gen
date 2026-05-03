import AtsCheckClient from "./AtsCheckClient";

export default async function AtsCheckPage({
  params,
}: {
  params: Promise<{ resumeId: string }>;
}) {
  const { resumeId } = await params;
  return (
    <div className="p-6">
      <AtsCheckClient resumeId={resumeId} />
    </div>
  );
}