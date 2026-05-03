"use client";

import { FcGoogle } from "react-icons/fc";
import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";

export default function LoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "/dashboard";

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const form = e.currentTarget;
    const email = (form.elements.namedItem("email") as HTMLInputElement).value;
    const password = (form.elements.namedItem("password") as HTMLInputElement).value;

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    setLoading(false);

    if (!res.ok) {
      const data: unknown = await res.json().catch(() => ({}));
      const msg =
        typeof data === "object" && data !== null && "message" in data
          ? String((data as { message?: unknown }).message || "")
          : "";
      setError(msg || "Invalid email or password");
      return;
    }

    router.replace(from);
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-white flex items-center justify-center p-4">
      {/* Decorative Corner Shapes */}
      <div className="absolute top-0 left-0 w-40 h-40 bg-[#C5FF41] rounded-br-3xl"></div>
      <div className="absolute bottom-0 right-0 w-40 h-40 bg-[#C5FF41] rounded-tl-3xl"></div>

      {/* Main Container - Floating Box */}
      <div className="relative z-10 w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden grid md:grid-cols-2">
        {/* Left Side - Image */}
        <div className="hidden md:flex items-center justify-center bg-white p-8">
          <div className="w-full h-64 relative">
            <Image
              src="/images/Sign in-pana.svg"
              alt="Login Hero"
              fill
              className="object-contain"
              priority
            />
          </div>
        </div>

        {/* Right Side - Form */}
        <div className="flex flex-col justify-center p-8 md:p-10">
          {/* Header */}
          <div className="space-y-1 mb-8">
            <h1 className="text-2xl md:text-3xl font-bold text-black">Welcome Back</h1>
            <p className="text-xs text-gray-600">Sign in to your account</p>
          </div>

          {/* Google Button */}
          <div className="flex flex-col gap-3 w-full mb-4">
            <button
              type="button"
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-black font-medium border border-gray-300 bg-white hover:cursor-pointer hover:bg-gray-100 transition-all duration-300 ease-out"
            >
              <FcGoogle size={20} />
              Continue with Google
            </button>

            <div className="flex items-center gap-3 text-gray-400">
              <div className="h-px bg-gray-300 flex-grow" />
              <span className="text-xs font-medium">OR</span>
              <div className="h-px bg-gray-300 flex-grow" />
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Field */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-black" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                name="email"
                required
                type="email"
                className="w-full bg-gray-100 border-2 focus:bg-white border-gray-300 rounded-xl px-4 py-2.5 text-sm text-black placeholder:text-gray-700 outline-none focus:ring-2 focus:ring-black focus:ring-offset-1 transition-all font-medium"
                placeholder="you@example.com"
              />
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-black" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                name="password"
                required
                type="password"
                className="w-full bg-gray-100 focus:bg-white text-black border border-gray-800 rounded-xl px-4 py-2.5 text-sm placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-black focus:ring-offset-2 focus:ring-offset-white transition-all"
                placeholder="••••••••"
              />
            </div>

            {/* Remember & Forgot */}
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 border border-gray-300 rounded cursor-pointer accent-black"
                />
                <span className="text-gray-600">Remember me</span>
              </label>
              <a href="#" className="font-medium text-black hover:underline">
                Forgot password?
              </a>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {error}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#C5FF41] text-black font-semibold text-sm py-3 rounded-xl mt-6 hover:cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-300 ease-[cubic-bezier(.25,.8,.25,1)] hover:scale-[1.05] hover:bg-black hover:text-white"
            >
              {loading ? "Signing in..." : "SIGN IN"}
            </button>
          </form>

          {/* Sign Up Link */}
          <p className="text-center text-xs text-gray-600 mt-6">
            Don&apos;t have an account?{" "}
            <a href="/signup" className="font-bold text-black hover:underline">
              Sign up
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
