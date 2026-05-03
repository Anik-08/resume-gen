import AtsToolsClient from "./AtsToolsClient";

export const metadata = {
  title: "ATS Tools | Craftura",
};

export default function AtsToolsPage() {
  return (
    <div className="p-6">
      <AtsToolsClient />
    </div>
  );
}
