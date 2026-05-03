export interface ResumeData {
  profile: {
    name: string;
    title: string;
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    github: string;
    summary: string;
  };
  experience: Array<{
    role: string;
    company: string;
    location: string;
    start: string;
    end: string;
    bullets: string[];
  }>;
  education: Array<{
    degree: string;
    institution: string;
    location: string;
    start: string;
    end: string;
    gpa: string;
    highlights: string[];
  }>;
  skills: Record<string, string[]>;
  projects: Array<{
    name: string;
    tech: string;
    githubUrl: string;
    liveUrl: string;
    bullets: string[];
  }>;
  certifications: Array<{
    name: string;
    issuer: string;
    date: string;
    link: string;
  }>;
}

export type StyleConfig = {
  primaryColor: string;
  fontFamily: string;
  spacing: "compact" | "normal" | "relaxed";
  typography: {
    nameSize: number;
    headingSize: number;
    subHeadingSize: number;
    bodySize: number;
  };
};

export interface TemplateProps {
  data: ResumeData;
  styleConfig?: StyleConfig;
}

export type SectionType = "profile" | "experience" | "education" | "skills" | "projects" | "certifications";
