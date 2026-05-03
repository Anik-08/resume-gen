import type { ReactNode } from "react";
import DashboardSidebar from "@/components/DashboardSidebar";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
      <div className="min-h-screen bg-slate-100 text-slate-900">
        <div className="flex min-h-screen">
          <DashboardSidebar />
          {/* Offset content to account for fixed sidebar width (w-64) */}
          <div className="flex-1 flex flex-col ml-64">
            {/* Top bar could go here if you want */}
            <main className="p-6">{children}</main>
          </div>
        </div>
      </div>
  );
}