"use client";
import { useEffect } from "react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex items-center justify-center h-[70vh]">
      <div className="p-8 w-full max-w-lg text-center bg-red-50 text-red-900 border border-red-200 rounded-2xl shadow-sm">
        <h2 className="text-2xl font-bold mb-4">Something went wrong!</h2>
        <p className="text-sm mb-8 opacity-80">{error.message || "An unexpected error occurred in Craftura. Don't worry, your data is safe. Please try refreshing."}</p>
        <button
          onClick={() => reset()}
          className="px-8 py-3 bg-red-600 text-white rounded-xl text-sm font-bold shadow hover:bg-red-700 transition"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}
