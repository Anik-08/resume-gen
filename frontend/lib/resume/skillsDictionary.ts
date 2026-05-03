type SkillGroup = { name: string; items: string[] };

type RoleSkillProfile = {
  role: string;
  matchKeywords: string[];
  groups: SkillGroup[];
};

function normalize(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9+.#\s-]/g, " ");
}

function hasAnyKeyword(haystack: string, keywords: string[]) {
  for (const k of keywords) {
    if (!k) continue;
    if (haystack.includes(k)) return true;
  }
  return false;
}

// Canonical skill extraction by keyword (direct JD match)
const SKILL_KEYWORDS: Array<{ keywords: string[]; skill: string; group: string }> = [
  { keywords: ["kubernetes", "k8s"], skill: "Kubernetes", group: "Cloud/DevOps" },
  { keywords: ["docker", "containers", "containerization"], skill: "Docker", group: "Cloud/DevOps" },
  { keywords: ["terraform"], skill: "Terraform", group: "Cloud/DevOps" },
  { keywords: ["helm"], skill: "Helm", group: "Cloud/DevOps" },
  { keywords: ["argo cd", "argocd"], skill: "Argo CD", group: "Cloud/DevOps" },
  { keywords: ["jenkins"], skill: "Jenkins", group: "CI/CD" },
  { keywords: ["github actions"], skill: "GitHub Actions", group: "CI/CD" },
  { keywords: ["gitlab ci"], skill: "GitLab CI", group: "CI/CD" },
  { keywords: ["prometheus"], skill: "Prometheus", group: "Observability" },
  { keywords: ["grafana"], skill: "Grafana", group: "Observability" },
  { keywords: ["datadog"], skill: "Datadog", group: "Observability" },
  { keywords: ["aws", "ec2", "ecs", "eks", "s3", "cloudformation"], skill: "AWS", group: "Cloud/DevOps" },
  { keywords: ["azure", "aks", "app service", "functions"], skill: "Azure", group: "Cloud/DevOps" },
  { keywords: ["gcp", "gke", "cloud run"], skill: "GCP", group: "Cloud/DevOps" },
  { keywords: ["python"], skill: "Python", group: "Languages" },
  { keywords: ["typescript", "type script"], skill: "TypeScript", group: "Languages" },
  { keywords: ["javascript", "java script"], skill: "JavaScript", group: "Languages" },
  { keywords: ["java"], skill: "Java", group: "Languages" },
  { keywords: ["react"], skill: "React", group: "Frontend" },
  { keywords: ["next.js", "nextjs"], skill: "Next.js", group: "Frontend" },
  { keywords: ["node.js", "nodejs"], skill: "Node.js", group: "Backend" },
  { keywords: ["fastapi", "fast api"], skill: "FastAPI", group: "Backend" },
  { keywords: ["postgres", "postgresql"], skill: "PostgreSQL", group: "Databases" },
  { keywords: ["mongodb", "mongo db"], skill: "MongoDB", group: "Databases" },
  { keywords: ["redis"], skill: "Redis", group: "Databases" },
];

// Role-based profiles (predefined dictionary)
const ROLE_SKILLS: RoleSkillProfile[] = [
  {
    role: "devops",
    matchKeywords: ["devops", "site reliability", "sre", "platform engineer", "infrastructure", "cloud engineer"],
    groups: [
      {
        name: "Cloud/DevOps",
        items: ["Kubernetes", "Docker", "Terraform", "Helm", "AWS", "Azure", "GCP"],
      },
      {
        name: "CI/CD",
        items: ["GitHub Actions", "Jenkins", "GitLab CI", "Argo CD"],
      },
      {
        name: "Observability",
        items: ["Prometheus", "Grafana", "Datadog"],
      },
    ],
  },
  {
    role: "backend",
    matchKeywords: ["backend", "back end", "api", "microservices", "distributed systems", "server-side"],
    groups: [
      { name: "Backend", items: ["Node.js", "FastAPI", "REST APIs", "JWT"] },
      { name: "Databases", items: ["PostgreSQL", "MongoDB", "Redis"] },
    ],
  },
  {
    role: "frontend",
    matchKeywords: ["frontend", "front end", "ui", "web", "react", "next.js"],
    groups: [
      { name: "Frontend", items: ["React", "Next.js", "Tailwind CSS"] },
      { name: "Languages", items: ["TypeScript", "JavaScript"] },
    ],
  },
  {
    role: "data",
    matchKeywords: ["data engineer", "analytics", "etl", "pipeline", "warehouse", "machine learning"],
    groups: [
      { name: "Data", items: ["SQL", "Python", "Airflow", "Spark"] },
      { name: "Cloud/DevOps", items: ["Docker", "Kubernetes", "AWS"] },
    ],
  },
];

function dedupe(items: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of items) {
    const v = String(s || "").trim();
    if (!v) continue;
    const k = v.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}

export function suggestSkillGroupsFromJD(jobDescription: string): SkillGroup[] {
  const jd = normalize(jobDescription);
  if (!jd.trim()) return [];

  const groups = new Map<string, string[]>();

  // Role-based suggestions
  for (const prof of ROLE_SKILLS) {
    const keys = prof.matchKeywords.map(normalize);
    if (!hasAnyKeyword(jd, keys)) continue;
    for (const g of prof.groups) {
      const prev = groups.get(g.name) || [];
      groups.set(g.name, prev.concat(g.items));
    }
  }

  // Direct skill keyword matches
  for (const entry of SKILL_KEYWORDS) {
    const keys = entry.keywords.map(normalize);
    if (!hasAnyKeyword(jd, keys)) continue;
    const prev = groups.get(entry.group) || [];
    groups.set(entry.group, prev.concat([entry.skill]));
  }

  return Array.from(groups.entries()).map(([name, items]) => ({ name, items: dedupe(items) }));
}
