export default function DashboardLoading() {
  return (
    <div className="flex items-center justify-center h-[70vh]">
      <div className="flex flex-col items-center gap-4 text-slate-400">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#c5ff41]" />
        <p className="text-sm font-medium animate-pulse">Loading Craftura...</p>
      </div>
    </div>
  );
}
