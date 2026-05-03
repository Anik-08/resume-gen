import { z } from "zod";

function coerceUrlishToUrlOrEmpty(input: unknown): string {
  if (typeof input !== "string") return "";

  let s = input.trim();
  if (!s) return "";

  const lower = s.toLowerCase();
  if (["n/a", "na", "none", "null", "undefined", "-"] .includes(lower)) return "";

  // Extract the first URL-looking token if the string contains other text.
  const tokenMatch = s.match(
    /(https?:\/\/\S+|mailto:\S+|tel:\S+|www\.\S+|[A-Za-z0-9.-]+\.[A-Za-z]{2,}\S*)/
  );
  if (tokenMatch?.[1]) s = tokenMatch[1];

  // Trim common trailing punctuation.
  s = s.replace(/[\]\)>,.]+$/g, "");

  // Add a scheme if missing.
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s);
  if (!hasScheme) {
    if (s.startsWith("//")) s = `https:${s}`;
    else s = `https://${s}`;
  }

  try {
    const url = new URL(s);
    if ((url.protocol === "http:" || url.protocol === "https:") && !url.hostname) return "";
    return url.toString();
  } catch {
    return "";
  }
}

const UrlOrEmptySchema = z.preprocess(
  (v) => coerceUrlishToUrlOrEmpty(v),
  z.string()
);

export const ResumeLinkSchema = z.object({
  label: z.string().max(40).optional().default(""),
  url: UrlOrEmptySchema,
});

export const ResumeProfileSchema = z.object({
  fullName: z.string().max(80).optional().default(""),
  headline: z.string().max(120).optional().default(""),
  email: z.union([z.string().email(), z.literal("")]).optional().default(""),
  phone: z.string().max(30).optional().default(""),
  location: z.string().max(80).optional().default(""),
  links: z
    .array(ResumeLinkSchema)
    .default([])
    .transform((links) => links.filter((l) => Boolean(String(l.url || "").trim()))),
});

export const ResumeSkillsGroupSchema = z.object({
  name: z.string().min(1).max(40),
  items: z.array(z.string().min(1).max(40)).default([]),
});

export const ResumeSkillsSchema = z.object({
  groups: z.array(ResumeSkillsGroupSchema).default([]),
});

export const ResumeExperienceSchema = z.object({
  company: z.string().min(1).max(120),
  title: z.string().min(1).max(120),
  location: z.string().max(80).optional().default(""),
  startDate: z.string().max(30).optional().default(""),
  endDate: z.string().max(30).optional().default(""),
  isCurrent: z.boolean().optional().default(false),
  bullets: z.array(z.string().min(1).max(220)).default([]),
});

export const ResumeProjectSchema = z.object({
  name: z.string().min(1).max(120),
  link: UrlOrEmptySchema.optional().default(""),
  tech: z.array(z.string().min(1).max(40)).optional().default([]),
  bullets: z.array(z.string().min(1).max(220)).default([]),
});

export const ResumeEducationSchema = z.object({
  school: z.string().min(1).max(140),
  degree: z.string().max(140).optional().default(""),
  field: z.string().max(140).optional().default(""),
  startDate: z.string().max(30).optional().default(""),
  endDate: z.string().max(30).optional().default(""),
  grade: z.string().max(30).optional().default(""),
});

export const ResumeCertificationSchema = z.object({
  name: z.string().min(1).max(140),
  issuer: z.string().max(120).optional().default(""),
  date: z.string().max(30).optional().default(""),
});

export const ResumeJsonSchema = z.object({
  profile: ResumeProfileSchema,
  summary: z.string().max(1200).optional().default(""),
  skills: ResumeSkillsSchema,
  experience: z.array(ResumeExperienceSchema).default([]),
  projects: z.array(ResumeProjectSchema).default([]),
  education: z.array(ResumeEducationSchema).default([]),
  certifications: z.array(ResumeCertificationSchema).optional().default([]),
  achievements: z.array(z.string().min(1).max(200)).optional().default([]),
});

export type ResumeJson = z.infer<typeof ResumeJsonSchema>;

export function makeEmptyResumeJson(): ResumeJson {
  return ResumeJsonSchema.parse({
    profile: {
      fullName: "",
      headline: "",
      email: "",
      phone: "",
      location: "",
      links: [],
    },
    summary: "",
    skills: { groups: [] },
    experience: [],
    projects: [],
    education: [],
    certifications: [],
    achievements: [],
  });
}

export function isResumeJsonEffectivelyEmpty(doc: ResumeJson): boolean {
  const hasProfile = Boolean(
    doc.profile.fullName ||
      doc.profile.headline ||
      doc.profile.email ||
      doc.profile.phone ||
      doc.profile.location ||
      (doc.profile.links && doc.profile.links.length > 0)
  );

  const hasSkills = Boolean(doc.skills?.groups?.some((g) => g.items.length > 0));
  const hasExperience = doc.experience.length > 0;
  const hasEducation = doc.education.length > 0;
  const hasProjects = doc.projects.length > 0;
  const hasSummary = Boolean(doc.summary && doc.summary.trim());
  const hasCerts = Boolean(doc.certifications && doc.certifications.length > 0);
  const hasAchievements = Boolean(doc.achievements && doc.achievements.length > 0);

  return !(
    hasProfile ||
    hasSummary ||
    hasSkills ||
    hasExperience ||
    hasEducation ||
    hasProjects ||
    hasCerts ||
    hasAchievements
  );
}

export function makeDemoResumeJson(): ResumeJson {
  return ResumeJsonSchema.parse({
    profile: {
      fullName: "John Doe",
      headline: "Software Engineer | Full-stack (React, Node, Python)",
      email: "john.doe@example.com",
      phone: "+1 (555) 010-0000",
      location: "City, Country",
      links: [
        { label: "LinkedIn", url: "https://linkedin.com/in/johndoe" },
        { label: "GitHub", url: "https://github.com/johndoe" },
      ],
    },
    summary:
      "Full-stack engineer with experience building ATS-friendly, user-focused web apps. Strong in TypeScript/React, Python/FastAPI, and databases. Known for shipping reliable features end-to-end and writing clean, maintainable code.",
    skills: {
      groups: [
        {
          name: "Frontend",
          items: ["TypeScript", "React", "Next.js", "Tailwind CSS", "Zod"],
        },
        {
          name: "Backend",
          items: ["Python", "FastAPI", "Node.js", "JWT", "REST APIs"],
        },
        {
          name: "Data/Cloud",
          items: ["MongoDB", "PostgreSQL", "Docker", "CI/CD"],
        },
      ],
    },
    experience: [
      {
        company: "Example Company",
        title: "Software Engineer",
        location: "Remote",
        startDate: "2022",
        endDate: "",
        isCurrent: true,
        bullets: [
          "Built an end-to-end resume workflow (upload → parse → edit → export) with Next.js and FastAPI, reducing manual edits by 60%.",
          "Implemented ATS scoring pipeline and input validation to prevent runtime failures and improve result consistency.",
          "Optimized API requests and payload sizes with truncation/normalization, improving median response time by 35%.",
        ],
      },
      {
        company: "Another Company",
        title: "Frontend Developer",
        location: "Remote",
        startDate: "2020",
        endDate: "2022",
        isCurrent: false,
        bullets: [
          "Developed reusable UI components and dashboards in React/TypeScript with accessibility and responsive design best practices.",
          "Partnered with product and design to ship iterative improvements, increasing activation by 18%.",
        ],
      },
    ],
    projects: [
      {
        name: "Resume Builder",
        link: "https://example.com",
        tech: ["Next.js", "FastAPI", "MongoDB"],
        bullets: [
          "Created an ATS-friendly template system with multiple layouts and structured editing.",
          "Added heuristic parsing to auto-fill resume sections without requiring an LLM API key.",
        ],
      },
    ],
    education: [
      {
        school: "University Name",
        degree: "B.S.",
        field: "Computer Science",
        startDate: "2016",
        endDate: "2020",
        grade: "",
      },
    ],
    certifications: [
      { name: "Certification Name", issuer: "Issuer", date: "2024" },
    ],
    achievements: [
      "Led migration to typed API schemas, reducing production validation errors.",
    ],
  });
}