"use client";
import { FcGoogle } from "react-icons/fc";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

export default function SignupPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    const form = e.currentTarget;
    const name = (form.elements.namedItem("name") as HTMLInputElement).value;
    const email = (form.elements.namedItem("email") as HTMLInputElement).value;
    const password = (form.elements.namedItem("password") as HTMLInputElement).value;

    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.message || "Something went wrong");
      return;
    }

    setSuccess("Account created successfully! Redirecting to login...");
    
    setTimeout(() => router.push("/login"), 3000);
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
              src="/images/Sign up-amico.svg"
              alt="Signup Hero"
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
            <h1 className="text-2xl md:text-3xl font-bold text-black">Create Account</h1>
            <p className="text-xs text-gray-600">Sign up to get started</p>
          </div>  
          <div className="flex flex-col gap-3 w-full">
            <button
              type="button"
              className="
                flex items-center justify-center gap-2
                w-full py-2.5 rounded-xl text-black font-medium
                border border-gray-300 bg-white hover:cursor-pointer
                hover:bg-gray-100 transition-all duration-300 ease-out
              "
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
            {/* Name Field */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-black" htmlFor="name">
                Full Name
              </label>
              <input
                id="name"
                name="name"
                required
                type="text"
                className="w-full bg-gray-100 border focus:bg-white border-gray-300 rounded-xl px-4 py-2.5 text-sm text-black placeholder:text-gray-500 outline-none focus:ring-2 focus:ring-black focus:border-transparent transition-all"
                placeholder="John Doe"
              />
            </div>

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
                minLength={6}
                type="password"
                className="w-full bg-gray-100 focus:bg-white text-black border border-gray-800 rounded-xl px-4 py-2.5 text-sm placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-black focus:ring-offset-2 focus:ring-offset-white transition-all"
                placeholder="••••••••"
              />
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {error}
              </div>
            )}
            {success && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-xs text-green-700">
                {success}
              </div>
            )}


            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full  bg-[#C5FF41]  text-black  font-semibold  ext-sm  py-3  rounded-xl  mt-6  hover:cursor-pointer  isabled:opacity-60  disabled:cursor-not-allowed  transition-all  duration-300  ease-[cubic-bezier(.25,.8,.25,1)]  hover:scale-[1.05]  hover:bg-black  hover:text-white"
            >
              {loading ? "Creating..." : "SIGN UP"}
            </button>
          </form>

          {/* Sign In Link */}
          <p className="text-center text-xs text-gray-600 mt-6">
            Already have an account?{" "}
            <a href="/login" className="font-bold text-black hover:underline">
              Sign in
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}