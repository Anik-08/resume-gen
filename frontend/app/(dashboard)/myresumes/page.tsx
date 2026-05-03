import MyResumesClient from "./MyResumesClient";

export default function MyResumesPage() {
  return (
    <main className="space-y-6 p-6">
      <div className="rounded-xl bg-white px-6 py-5 shadow-sm">
        <h1 className="text-2xl md:text-3xl font-bold text-black">My Resumes</h1>
        <p className="mt-1 text-sm text-slate-700">
          Manage uploads, run ATS checks, and customize templates.
        </p>
      </div>

      <MyResumesClient />
    </main>
  );
}
