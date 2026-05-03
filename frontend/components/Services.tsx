"use client";

import Image from "next/image";

const services = [
  {
    title: "Resume Parser",
    category: "Extract",
    description: "Upload and extract resume data into structured format",
    highlight: true,
    img: "Data extraction-amico.svg",
  },
  {
    title: "Job Description Analyzer",
    category: "Analyze",
    description: "Extract keywords and requirements from job postings",
    highlight: false,
    img: "Analyze-bro.svg",
  },
  {
    title: "AI Resume Customizer",
    category: "Customize",
    description: "Automatically tailor resume to match job requirements",
    highlight: false,
    img: "Advanced customization-amico.svg",
  },
  {
    title: "ATS Optimizer",
    category: "Optimize",
    description: "Ensure resume passes ATS systems successfully",
    highlight: true,
    img: "Editing body text-amico.svg",
  },
  {
    title: "Resume Style Generator",
    category: "Design",
    description: "Generate multiple professional resume styles",
    highlight: true,
    img: "Create-bro.svg",
  },
  {
    title: "Multi-Format Exporter",
    category: "Export",
    description: "Download resume as PDF, DOCX, HTML, or JSON",
    highlight: false,
    img: "Container ship-pana.svg",
  },
];


export default function Services() {
  return (
    <section className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <span className="bg-[#C5FF41] px-6 py-3 rounded-full text-xs font-semibold uppercase">
          Services
        </span>
        <p className="text-sm max-w-xl text-gray-700">
          At Positivus, we offer a comprehensive suite of marketing services
          designed to help your business thrive online.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {services.map((service) => (
          <div
            key={service.title}
            className={`rounded-3xl p-4 md:p-6 flex flex-col justify-between gap-4
            ${
              service.highlight
                ? "bg-[#C5FF41]"
                : "bg-white border border-gray-200"
            }`}
          >
            <div className="flex justify-between items-start gap-4">
              <div>
                <span className="uppercase text-xs tracking-wide font-semibold">
                  {service.category}
                </span>
                <h3 className="mt-2 font-semibold text-base md:text-lg">
                  {service.title}
                </h3>
              </div>
              <div className="relative h-24 w-24 bg-transparent rounded-xl overflow-hidden">
                <Image
                  src={`/images/${service.img}`}
                  alt={`${service.title} placeholder`}
                  fill
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}