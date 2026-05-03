import AtsAuditClient from "./AtsAuditClient";

export default async function AtsAuditPage({
  params,
}: {
  params: Promise<{ resumeId: string }>;
}) {
  const { resumeId } = await params;
  return <AtsAuditClient resumeId={resumeId} />;
}
