import SettingsClient from "./SettingsClient";

export const metadata = {
  title: "Settings | Craftura",
};

export default function SettingsPage() {
  return (
    <div className="p-6">
      <SettingsClient />
    </div>
  );
}
