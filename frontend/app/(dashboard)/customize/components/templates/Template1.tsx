import React from "react";
import { TemplateProps } from "../../types";
import { renderInlineFormatting } from "../shared/inlineFormat";

function Bullets({ items, bodySize }: { items: string[]; bodySize: number }) {
  if (!items?.length) return null;
  return (
    <ul style={{ margin: "5px 0 0", paddingLeft: 16, listStyleType: "disc", listStylePosition: "outside" }}>
      {items.map((b, i) => (
        <li key={i} style={{ fontSize: bodySize, lineHeight: 1.55, marginBottom: 3, color: "#334155" }}>
          {renderInlineFormatting(b)}
        </li>
      ))}
    </ul>
  );
}

function Section({ title, color, size }: { title: string; color: string; size: number }) {
  return (
    <div style={{ marginTop: 12 }}>
      <p
        style={{
          fontSize: size,
          fontWeight: 700,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          margin: "0 0 3px",
          color,
        }}
      >
        {title}
      </p>
      <div style={{ height: 1, width: "100%", background: "#111", margin: "0 0 8px" }} />
    </div>
  );
}

export default function Template1({ data, styleConfig }: TemplateProps) {
  const { profile, experience, education, skills, projects, certifications } = data;
  const spacing = styleConfig?.spacing ?? "normal";
  const ff = styleConfig?.fontFamily ?? "Inter, sans-serif";
  const blue = styleConfig?.primaryColor || "#00356b";
  const pad = spacing === "compact" ? 26 : spacing === "relaxed" ? 40 : 32;

  const nameSize = styleConfig?.typography?.nameSize ?? 22;
  const headingSize = styleConfig?.typography?.headingSize ?? 15;
  const subHeadingSize = styleConfig?.typography?.subHeadingSize ?? 13;
  const bodySize = styleConfig?.typography?.bodySize ?? 11.5;

  return (
    <div
      className="resume-page"
      style={{
        background: "#fff",
        color: "#111",
        fontFamily: ff,
        fontSize: bodySize,
        padding: `${pad}px ${pad + 10}px`,
        width: 794,
        minHeight: 1123,
        maxWidth: "100%",
        margin: "0 auto",
        lineHeight: 1.45,
      }}
    >
      <div data-overlay-section="profile">
        <div style={{ textAlign: "center", marginBottom: 8 }}>
          <h1 style={{ fontSize: nameSize, fontWeight: 700, margin: "0 0 4px", color: "#000" }}>
            {profile.name}
          </h1>
          <p style={{ fontSize: subHeadingSize, color: "#111", fontWeight: 700, margin: "0 0 4px" }}>
            {profile.title}
          </p>
          <p style={{ fontSize: bodySize, color: "#333", margin: 0 }}>
            {[profile.phone, profile.email, profile.location, profile.linkedin, profile.github]
              .filter(Boolean)
              .join(" | ")}
          </p>
        </div>

        {profile.summary ? (
          <>
            <Section title="Summary" color={blue} size={headingSize} />
            <p style={{ fontSize: bodySize, lineHeight: 1.6, color: "#222", margin: 0, whiteSpace: "pre-wrap" }}>
              {renderInlineFormatting(profile.summary)}
            </p>
          </>
        ) : null}
      </div>

      {experience.length > 0 ? (
        <>
          <Section title="Experience" color={blue} size={headingSize} />
          {experience.map((exp, i) => (
            <div key={i} data-overlay-section="experience" data-overlay-index={i} style={{ marginBottom: 9 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <b style={{ fontSize: subHeadingSize }}>{exp.role}</b>
                <span style={{ fontSize: bodySize, color: "#444" }}>{exp.start} – {exp.end}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                <span style={{ fontSize: subHeadingSize, color: "#111", fontWeight: 700 }}>{exp.company}</span>
                <span style={{ fontSize: bodySize, color: "#444" }}>{exp.location}</span>
              </div>
              <Bullets items={exp.bullets} bodySize={bodySize} />
            </div>
          ))}
        </>
      ) : null}

      {projects.length > 0 ? (
        <>
          <Section title="Projects" color={blue} size={headingSize} />
          {projects.map((proj, i) => (
            <div key={i} data-overlay-section="projects" data-overlay-index={i} style={{ marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                <span>
                  <b style={{ fontSize: subHeadingSize }}>{proj.name}</b>{" "}
                  {proj.tech ? (
                    <span style={{ fontSize: bodySize, color: "#555" }}>| {proj.tech}</span>
                  ) : null}
                </span>
                <span style={{ fontSize: bodySize, color: "#444" }}>{proj.githubUrl || proj.liveUrl}</span>
              </div>
              <Bullets items={proj.bullets} bodySize={bodySize} />
            </div>
          ))}
        </>
      ) : null}

      {Object.keys(skills).length > 0 ? (
        <div data-overlay-section="skills">
          <Section title="Technical Skills" color={blue} size={headingSize} />
          {Object.entries(skills).map(([k, v]) => (
            <p key={k} style={{ fontSize: bodySize, margin: "2px 0" }}>
              <b>{k}:</b> {v.join(", ")}
            </p>
          ))}
        </div>
      ) : null}

      {education.length > 0 ? (
        <>
          <Section title="Education" color={blue} size={headingSize} />
          {education.map((e, i) => (
            <div key={i} data-overlay-section="education" data-overlay-index={i} style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <div>
                <p style={{ fontWeight: 700, fontSize: subHeadingSize, margin: 0, color: "#111" }}>{e.institution}</p>
                <p style={{ fontSize: bodySize, color: "#333", margin: "1px 0 0" }}>
                  {e.degree}
                  {e.gpa ? ` — GPA: ${e.gpa}` : ""}
                </p>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0, paddingLeft: 10 }}>
                <p style={{ fontSize: bodySize, color: "#444", margin: 0 }}>{e.location}</p>
                <p style={{ fontSize: bodySize, color: "#444", margin: 0 }}>
                  {e.start} – {e.end}
                </p>
              </div>
            </div>
          ))}
        </>
      ) : null}

      {certifications.length > 0 ? (
        <>
          <Section title="Certifications" color={blue} size={headingSize} />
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
