"use client";

import Link from "next/link";
import { SiMaterialformkdocs } from "react-icons/si";

const navItems: { label: string; href: string }[] = [
  { label: "Services", href: "/#services" },
  { label: "Contact us", href: "#" },
  { label: "Sign In", href: "/login" },
];

export default function Navbar() {
  return (
    <header className="flex items-center justify-between py-6">
      <div className="flex items-center gap-2">
        <SiMaterialformkdocs size={28} />
        <span className="font-semibold text-xl">Craftura</span>
      </div>
      <nav className="hidden md:flex items-center gap-8 text-sm">
        {navItems.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="hover:text-gray-700 transition-colors"
          >
            {item.label}
          </Link>
        ))}
        <Link
          href="/signup"
          className="border border-black rounded-full px-4 py-2 text-sm hover:bg-black hover:text-white transition-colors"
        >
          Get Started
        </Link>
      </nav>
      {/* Mobile placeholder */}
      <button className="md:hidden border border-black rounded-full px-3 py-1 text-xs">
        Menu
      </button>
    </header>
  );
}