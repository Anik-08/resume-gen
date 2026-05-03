import AutoTailorClient from "./AutoTailorClient";

export default async function AutoTailorPage({
  params,
}: {
  params: Promise<{ resumeId: string }>;
}) {
  const { resumeId } = await params;
  return <AutoTailorClient resumeId={resumeId} />;
}
