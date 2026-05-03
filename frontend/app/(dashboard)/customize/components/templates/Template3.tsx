import React from "react";
import { TemplateProps } from "../../types";
import { renderInlineFormatting } from "../shared/inlineFormat";

function Bullets({ items, bodySize }: { items: string[]; bodySize: number }) {
  if (!items?.length) return null;
  return (
    <ul style={{ margin: "4px 0 0", paddingLeft: 16, listStyleType: "disc", listStylePosition: "outside" }}>
      {items.map((b, i) => (
        <li key={i} style={{ fontSize: bodySize, lineHeight: 1.58, marginBottom: 2.5, color: "#222" }}>
          {renderInlineFormatting(b)}
        </li>
      ))}
    </ul>
  );
}

function Section({ title, size, ruleColor }: { title: string; size: number; ruleColor: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "13px 0 6px" }}>
      <p
        style={{
          fontSize: size,
          fontWeight: 700,
          letterSpacing: "0.15em",
          textTransform: "uppercase",
          color: "#1a1a1a",
          margin: 0,
          whiteSpace: "nowrap",
        }}
      >
        {title}
      </p>
      <div style={{ flex: 1, height: 1, background: ruleColor }} />
    </div>
  );
}

export default function Template3({ data, styleConfig }: TemplateProps) {
  const spacing = styleConfig?.spacing ?? "normal";
  const ff = styleConfig?.fontFamily ?? "Inter, sans-serif";
  const accent = styleConfig?.primaryColor ?? "#bbb";
  const padY = spacing === "compact" ? 22 : spacing === "relaxed" ? 32 : 26;
  const padX = spacing === "compact" ? 34 : spacing === "relaxed" ? 46 : 40;

  const { profile, experience, education, skills, projects, certifications } = data;

  const nameSize = styleConfig?.typography?.nameSize ?? 22;
  const headingSize = styleConfig?.typography?.headingSize ?? 15;
  const subHeadingSize = styleConfig?.typography?.subHeadingSize ?? 13;
  const bodySize = styleConfig?.typography?.bodySize ?? 11.5;

  const headerLine = [
    profile.email,
    profile.phone,
    profile.location,
    profile.linkedin,
    profile.github,
  ]
    .filter(Boolean)
    .join(" | ");

  return (
    <div
      className="resume-page"
      style={{
        background: "#fff",
        color: "#1a1a1a",
        fontFamily: ff,
        fontSize: bodySize,
        padding: `${padY}px ${padX}px`,
        width: 794,
        minHeight: 1123,
        maxWidth: "100%",
        margin: "0 auto",
      }}
    >
      <div data-overlay-section="profile">
        <div style={{ paddingBottom: 10, marginBottom: 2 }}>
          <h1 style={{ fontSize: nameSize, fontWeight: 700, margin: "0 0 3px", color: "#000" }}>{profile.name}</h1>
          <p style={{ fontSize: subHeadingSize, fontWeight: 700, color: "#111", margin: "0 0 6px" }}>{profile.title}</p>
          <p style={{ fontSize: bodySize, color: "#555", margin: 0 }}>{headerLine}</p>
        </div>

        {profile.summary ? (
          <>
            <Section title="Professional Summary" size={headingSize} ruleColor="#111" />
            <p style={{ fontSize: bodySize, lineHeight: 1.65, color: "#2a2a2a", margin: 0, whiteSpace: "pre-wrap" }}>
              {renderInlineFormatting(profile.summary)}
            </p>
          </>
        ) : null}
      </div>

      {education.length ? (
        <>
          <Section title="Education" size={headingSize} ruleColor="#111" />
          {education.map((e, i) => (
            <div key={i} data-overlay-section="education" data-overlay-index={i} style={{ marginBottom: 5 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <b style={{ fontSize: subHeadingSize }}>{e.institution}</b>
                <span style={{ fontSize: bodySize, color: "#555" }}>{e.start} – {e.end}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: bodySize, color: "#444" }}>
                  {e.degree}
                  {e.gpa ? ` | GPA: ${e.gpa}` : ""}
                </span>
                <span style={{ fontSize: bodySize, color: "#666" }}>{e.location}</span>
              </div>
            </div>
          ))}
        </>
      ) : null}

      {experience.length ? (
        <>
          <Section title="Work Experience" size={headingSize} ruleColor="#111" />
          {experience.map((e, i) => (
            <div key={i} data-overlay-section="experience" data-overlay-index={i} style={{ marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <b style={{ fontSize: subHeadingSize }}>{e.role}</b>
                <span style={{ fontSize: bodySize, color: "#555" }}>{e.start} – {e.end}</span>
              </div>
              <p style={{ fontSize: subHeadingSize, fontWeight: 700, color: "#111", margin: "1px 0 3px", fontStyle: "italic" }}>
                {e.company} | {e.location}
              </p>
              <Bullets items={e.bullets} bodySize={bodySize} />
            </div>
          ))}
        </>
      ) : null}

      {Object.keys(skills).length ? (
        <div data-overlay-section="skills">
          <Section title="Technical Skills" size={headingSize} ruleColor="#111" />
          {Object.entries(skills).map(([k, v]) => (
            <p key={k} style={{ fontSize: bodySize, margin: "2px 0" }}>
              <b>{k}:</b> {v.join(", ")}
            </p>
          ))}
        </div>
      ) : null}

      {projects.length ? (
        <>
          <Section title="Projects" size={headingSize} ruleColor="#111" />
          {projects.map((p, i) => (
            <div key={i} data-overlay-section="projects" data-overlay-index={i} style={{ marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <b style={{ fontSize: subHeadingSize }}>{p.name}</b>
                <span style={{ fontSize: bodySize, color: "#888" }}>{p.githubUrl || p.liveUrl}</span>
              </div>
              {p.tech ? (
                <p style={{ fontSize: bodySize, color: "#777", margin: "1px 0 2px" }}>Tech: {p.tech}</p>
              ) : null}
              <Bullets items={p.bullets} bodySize={bodySize} />
            </div>
          ))}
        </>
      ) : null}

      {certifications.length ? (
        <>
          <Section title="Certifications" size={headingSize} ruleColor="#111" />
          {certifications.map((c, i) => (
            <div key={i} data-overlay-section="certifications" data-overlay-index={i}>
              <p style={{ fontSize: bodySize, margin: "2px 0" }}>
                • {c.name}
                {c.issuer ? ` — ${c.issuer}` : ""}
                {c.date ? ` (${c.date})` : ""}
              </p>
            </div>
          ))}
        </>
      ) : null}
    </div>
  );
}
