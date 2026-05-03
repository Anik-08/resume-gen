"use client";

export default function Footer() {
  return (
    <footer className="bg-black text-white mt-20">
      <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-white" />
            <span className="font-semibold text-xl">Positivus</span>
          </div>
          <nav className="flex flex-wrap gap-4 text-xs md:text-sm">
            <a href="#" className="hover:underline">
              About us
            </a>
            <a href="#" className="hover:underline">
              Services
            </a>
            <a href="#" className="hover:underline">
              Cases
            </a>
            <a href="#" className="hover:underline">
              Contact
            </a>
          </nav>
        </div>

        <div className="bg-[#1A1A1A] rounded-3xl p-6 md:p-8 grid grid-cols-1 md:grid-cols-[1.4fr_1fr] gap-6">
          <div className="space-y-2 text-xs md:text-sm">
            <p className="font-semibold text-[#C5FF41]">Contact us:</p>
            <p>contact@positivus.com</p>
            <p>+1 (555) 000-0000</p>
            <p>123 Digital Ave, Suite 456, New York, NY</p>
          </div>
          <form className="flex flex-col md:flex-row gap-3 text-xs">
            <input
              className="flex-1 rounded-full px-4 py-2 bg-black border border-gray-700 placeholder:text-gray-400"
              placeholder="Email"
            />
            <button className="bg-[#C5FF41] text-black rounded-full px-6 py-2 font-medium">
              Subscribe
            </button>
          </form>
        </div>

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 text-[10px] md:text-xs text-gray-400">
          <p>© {new Date().getFullYear()} Positivus. All rights reserved.</p>
          <div className="flex gap-4">
            <a href="#" className="hover:underline">
              Privacy Policy
            </a>
            <a href="#" className="hover:underline">
              Terms of Service
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}