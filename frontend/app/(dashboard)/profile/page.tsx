import ProfileClient from "./ProfileClient";

export const metadata = {
  title: "Profile | Craftura",
};

export default function ProfilePage() {
  return (
    <div className="p-6">
      <ProfileClient />
    </div>
  );
}
