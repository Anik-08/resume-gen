"use client";
import { useRouter } from "next/navigation";
import Image from "next/image";

export default function Hero() {
  const router = useRouter();
  return (
    <section className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
      <div className="space-y-6">
        <h1 className="text-3xl md:text-5xl font-semibold leading-tight">
          Navigating the digital landscape for success
        </h1>
        <p className="text-sm md:text-base text-gray-700 max-w-md">
          Our digital marketing agency helps businesses grow by creating
          impactful online experiences, from SEO to content, social media, and
          more.
        </p>
        <button className="bg-black text-white rounded-full px-6 py-3 text-sm hover:bg-gray-900 transition-colors hover:cursor-pointer" onClick={() => router.push('/signup')}>
          Get Started
        </button>
      </div>
      <div className="flex justify-center md:justify-end">
        {/* Placeholder hero illustration */}
        <div className="relative h-80 w-80 md:h-100 md:w-100 bg-transparent rounded-3xl flex items-center justify-center">
          <Image
            src="/images/Profiling-amico.svg"
            alt="Hero placeholder"
            fill
            className="object-contain p-6"
          />
        </div>
      </div>
    </section>
  );
}