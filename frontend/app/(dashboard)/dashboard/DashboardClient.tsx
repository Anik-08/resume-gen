"use client";

import Link from "next/link";
import {
  HiUpload,
  HiSparkles,
  HiDocumentText,
  HiArrowRight,
} from "react-icons/hi";
import { IoDocumentTextOutline } from "react-icons/io5";

type DashboardClientProps = {
  userName: string;
};

const stats = [
  { name: "Total Resumes", value: "12", sub: "↑ 5 this month", icon: IoDocumentTextOutline },
  { name: "Average ATS Score", value: "85%", sub: "1 improving", icon: HiSparkles },
  { name: "Interview Invites", value: "3", sub: "1 upcoming", icon: HiArrowRight },
];

const quickActions = [
  {
    name: "Upload Resume",
    href: "/upload",
    icon: HiUpload,
  },
  {
    name: "Customize Resume",
    href: "/customize",
    icon: HiSparkles,
  },
  {
    name: "My Resumes",
    href: "/myresumes",
    icon: HiDocumentText,
  },
];

const recentActivity = [
  "Created “Project Lead v2” – 2h ago",
  "Customized “Dev_Resume Final” – 2d ago",
  "Downloaded “Biz_Resume v1” – 3d ago",
  "Uploaded “Master_CV.pdf” – 4d ago",
];

export default function DashboardClient({ userName }: DashboardClientProps) {
  const firstName = userName ? userName.split(" ")[0] : "there";

  return (
    <div className="space-y-8">
      {/* Welcome banner */}
      <div className="rounded-xl bg-white px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-sm">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-black mt-1">
            Hello, {firstName}! It&apos;s{" "}
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </h1>
          <p className="mt-1 text-sm text-emerald-950/80 italic">
            &quot;Every interview is a chance to tell your story.&quot;
          </p>
        </div>
        <Link
          href="/upload"
          className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#C5FF41] text-black text-sm font-medium shadow hover:bg-[#A8D22F] transition-colors"
        >
          Upload Now
          <HiUpload className="ml-2 h-4 w-4" />
        </Link>
      </div>

      {/* Statistics cards */}
      <section>
        <h2 className="text-sm font-semibold text-slate-700 mb-3">
          Statistics Cards
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {stats.map((stat) => (
            <div
              key={stat.name}
              className="rounded-xl bg-white border border-slate-200 px-5 py-4 shadow-sm flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {stat.name}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs text-black">{stat.sub}</p>
                </div>
                <div className="h-16 w-16 rounded-lg bg-transparent flex items-center justify-center">
                  <stat.icon className="h-12 w-12 text-[#C5FF41]" />
                </div>
              </div>
              <button className="mt-3 text-xs font-medium text-black hover:text-[#A8D22F] inline-flex items-center gap-1">
                {stat.name === "Total Resumes" && "View All"}
                {stat.name === "Average ATS Score" && "Track Jobs"}
                {stat.name === "Interview Invites" && "View Invites"}
                <HiArrowRight className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Activity + Quick Actions */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Activity */}
        <div className="lg:col-span-2 rounded-xl bg-white border border-slate-200 p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-800">
              Recent Activity
            </h2>
            <button className="text-xs text-emerald-700 hover:text-emerald-800 font-medium">
              View All Activity
            </button>
          </div>
          <ul className="space-y-2 text-xs text-slate-700">
            {recentActivity.map((item, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-slate-100 px-3 py-2 bg-slate-50/60"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Quick Actions */}
        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-800 mb-3">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {quickActions.map((action) => (
              <Link
                key={action.name}
                href={action.href}
                className="flex flex-col items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 py-3 text-xs text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 transition-colors"
              >
                <div className="h-8 w-8 rounded-full bg-emerald-100 flex items-center justify-center">
                  <action.icon className="h-4 w-4 text-emerald-600" />
                </div>
                <span className="text-center">{action.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Progress + Tips */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Progress */}
        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-800 mb-3">
            Progress
          </h2>
          <div className="flex gap-4 items-center">
            <div className="h-20 w-20 rounded-full border-[6px] border-emerald-400 flex items-center justify-center text-sm font-bold text-emerald-700">
              60%
            </div>
            <div className="flex-1 space-y-1 text-xs text-slate-700">
              <p className="font-semibold">Profile Completion: 60%</p>
              <ul className="space-y-1">
                <li>✅ Upload master resume</li>
                <li>✅ Create first customized resume</li>
                <li>⬜ Track first job application</li>
                <li>⬜ Complete profile info</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Tips & Recommendations */}
        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-800 mb-3">
            Tips & Recommendations
          </h2>
          <p className="text-xs text-slate-700 mb-2">
            Based on your resumes, we recommend focusing on keywords related to{" "}
            <span className="font-semibold">cloud computing</span> and{" "}
            <span className="font-semibold">leadership impact</span>. Try to
            quantify achievements with numbers wherever possible.
          </p>
          <p className="text-xs text-slate-500">
            Industry Focus: <span className="font-medium">Tech</span>
          </p>
        </div>
      </section>

      {/* Bottom banner */}
      {/* <div className="rounded-xl bg-emerald-500 text-emerald-950 px-6 py-4 text-sm font-medium flex items-center justify-between shadow-sm">
        <span>
          🔔 Upcoming Features: AI-Powered Cover Letters & Interview Prep!
          Join the beta soon.
        </span>
        <button className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-full bg-emerald-950 text-emerald-100 text-xs hover:bg-emerald-900 transition-colors">
          Join Beta
          <HiArrowRight className="ml-1 h-3 w-3" />
        </button>
      </div> */}
    </div>
  );
}