import CustomizeLandingClient from "./CustomizeLandingClient";
import CustomizeClient from "./CustomizeClient";

type CustomizeSearchParams = { id?: string | string[] };

export default async function CustomizePage({
  searchParams,
}: {
  searchParams?: CustomizeSearchParams | Promise<CustomizeSearchParams>;
}) {
  const resolvedSearchParams = searchParams ? await Promise.resolve(searchParams) : undefined;
  const resumeId =
    typeof resolvedSearchParams?.id === "string" ? resolvedSearchParams.id : undefined;

  // If an id is present, open the legacy editor (it contains the left rail with Templates/Design/Sections + ATS Audit + Auto Tailor).
  if (resumeId) {
    return <CustomizeClient />;
  }

  return (
    <div className="p-6">
      <CustomizeLandingClient />
    </div>
  );
}