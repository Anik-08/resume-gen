"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HiHome,
  HiUpload,
  HiSparkles,
  HiFolderOpen,
  HiDocumentSearch,
  HiCog,
  HiLogout,
  HiMail,
} from "react-icons/hi";

const mainNav = [
  { name: "Dashboard", href: "/dashboard", icon: HiHome },
  { name: "Upload Resume", href: "/upload", icon: HiUpload },
  { name: "Customize Resume", href: "/customize", icon: HiSparkles },
  { name: "My Resumes", href: "/myresumes", icon: HiFolderOpen },
  { name: "ATS Tools", href: "/ats-tools", icon: HiDocumentSearch },
  { name: "Cover Letter", href: "/cover-letter", icon: HiMail },
  { name: "Settings", href: "/settings", icon: HiCog },
];

const bottomNav = [
  { name: "Logout", href: "/api/auth/logout", icon: HiLogout, isLogout: true },
];

export default function DashboardSidebar() {
  const pathname = usePathname();

  async function handleLogout(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <aside className="fixed flex h-screen w-64 flex-col bg-[#050506] text-slate-100">
      {/* Logo / Brand */}
      <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-800">
        <div className="h-8 w-8 rounded-lg bg-[#C5FF41] flex items-center justify-center text-black font-bold">
          R
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-semibold">Craftura</span>
          <span className="text-[11px] text-slate-400">
            Smart resume assistant
          </span>
        </div>
      </div>

      {/* Main navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {mainNav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                active
                  ? "bg-emerald-500/15 text-[#C5FF41] border-l-2 border-[#C5FF41]"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon
                className={`h-5 w-5 ${
                  active ? "text-[#C5FF41]" : "text-slate-400"
                }`}
              />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom navigation */}
      <div className="px-3 pb-4 pt-2 border-t border-slate-800 space-y-1">
        {bottomNav.map((item) => {
          const Icon = item.icon;

          if (item.isLogout) {
            return (
              <a
                key={item.name}
                href={item.href}
                onClick={handleLogout}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-red-300 hover:bg-red-500/10 hover:text-red-200 transition-colors cursor-pointer"
              >
                <Icon className="h-5 w-5 text-red-300" />
                <span>{item.name}</span>
              </a>
            );
          }

          const active = pathname.startsWith(item.href);

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                active
                  ? "bg-slate-800 text-slate-100"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon
                className={`h-5 w-5 ${
                  active ? "text-slate-100" : "text-slate-400"
                }`}
              />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </div>
    </aside>
  );
}