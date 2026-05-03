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

function SectionBand({ title, blue, padX, size }: { title: string; blue: string; padX: number; size: number }) {
  const bandBg = "#EEF2F6";
  return (
    <div
      style={{
        background: bandBg,
        width: `calc(100% + ${padX * 2}px)`,
        marginLeft: -padX,
        marginRight: -padX,
        marginTop: 14,
        marginBottom: 7,
        padding: `5px ${padX}px`,
      }}
    >
      <p
        style={{
          fontSize: size,
          fontWeight: 700,
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          color: blue,
          margin: 0,
        }}
      >
        {title}
      </p>
      <div style={{ height: 1, background: "#111", marginTop: 4 }} />
    </div>
  );
}

export default function Template4({ data, styleConfig }: TemplateProps) {
  const blue = styleConfig?.primaryColor || "#1a3a6b";
  const spacing = styleConfig?.spacing ?? "normal";
  const ff = styleConfig?.fontFamily ?? "Inter, sans-serif";
  const padY = spacing === "compact" ? 22 : spacing === "relaxed" ? 32 : 28;
  const padX = spacing === "compact" ? 34 : spacing === "relaxed" ? 46 : 40;

  const { profile, experience, education, skills, projects, certifications } = data;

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
        padding: `${padY}px ${padX}px`,
        width: 794,
        minHeight: 1123,
        maxWidth: "100%",
        margin: "0 auto",
        overflow: "hidden",
      }}
    >
      <div data-overlay-section="profile">
        <div style={{ marginBottom: 8 }}>
          <h1 style={{ fontSize: nameSize, fontWeight: 700, margin: "0 0 3px", color: "#000" }}>{profile.name}</h1>
          <p style={{ fontSize: subHeadingSize, color: "#111", fontWeight: 700, margin: "0 0 7px" }}>{profile.title}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0 16px", fontSize: bodySize, color: "#555" }}>
            {profile.email ? <span>{profile.email}</span> : null}
            {profile.phone ? <span>{profile.phone}</span> : null}
            {profile.location ? <span>{profile.location}</span> : null}
            {profile.linkedin ? <span>{profile.linkedin}</span> : null}
            {profile.github ? <span>{profile.github}</span> : null}
          </div>
        </div>

        {profile.summary ? (
          <>
            <SectionBand title="Professional Summary" blue={blue} padX={padX} size={headingSize} />
            <p style={{ fontSize: bodySize, lineHeight: 1.65, color: "#2a2a2a", margin: 0, whiteSpace: "pre-wrap" }}>
              {renderInlineFormatting(profile.summary)}
            </p>
          </>
        ) : null}
      </div>

      {education.length ? (
        <>
          <SectionBand title="Education" blue={blue} padX={padX} size={headingSize} />
          {education.map((e, i) => (
            <div key={i} data-overlay-section="education" data-overlay-index={i} style={{ marginBottom: 5 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <b style={{ fontSize: subHeadingSize }}>{e.institution}</b>
                <span style={{ fontSize: bodySize, color: "#666" }}>{e.start} – {e.end}</span>
              </div>
              <p style={{ fontSize: bodySize, color: "#444", margin: "1px 0" }}>
                {e.degree}
                {e.gpa ? ` | GPA: ${e.gpa}` : ""}
                {e.location ? ` | ${e.location}` : ""}
              </p>
              {e.highlights?.length ? (
                <p style={{ fontSize: bodySize, color: "#777", margin: 0 }}>
                  Relevant Coursework: {e.highlights.join(", ")}
                </p>
              ) : null}
            </div>
          ))}
        </>
      ) : null}

      {experience.length ? (
        <>
          <SectionBand title="Work Experience" blue={blue} padX={padX} size={headingSize} />
          {experience.map((e, i) => (
            <div key={i} data-overlay-section="experience" data-overlay-index={i} style={{ marginBottom: 11 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <b style={{ fontSize: subHeadingSize }}>{e.role}</b>
                <span style={{ fontSize: bodySize, color: "#666" }}>{e.start} – {e.end}</span>
              </div>
              <p style={{ fontSize: subHeadingSize, color: "#111", fontWeight: 700, margin: "2px 0 4px" }}>
                {e.company} | {e.location}
              </p>
              <Bullets items={e.bullets} bodySize={bodySize} />
            </div>
          ))}
        </>
      ) : null}

      {Object.keys(skills).length ? (
        <div data-overlay-section="skills">
          <SectionBand title="Technical Skills" blue={blue} padX={padX} size={headingSize} />
          {Object.entries(skills).map(([k, v]) => (
            <p key={k} style={{ fontSize: bodySize, margin: "2px 0" }}>
              <b>{k}:</b> {v.join(", ")}
            </p>
          ))}
        </div>
      ) : null}

      {projects.length ? (
        <>
          <SectionBand title="Projects" blue={blue} padX={padX} size={headingSize} />
          {projects.map((p, i) => (
            <div key={i} data-overlay-section="projects" data-overlay-index={i} style={{ marginBottom: 9 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <b style={{ fontSize: subHeadingSize }}>{p.name}</b>
                <span style={{ fontSize: bodySize, color: "#888" }}>{p.githubUrl || p.liveUrl}</span>
              </div>
              {p.tech ? (
                <p style={{ fontSize: bodySize, color: "#999", margin: "1px 0 3px", fontStyle: "italic" }}>{p.tech}</p>
              ) : null}
              <Bullets items={p.bullets} bodySize={bodySize} />
            </div>
          ))}
        </>
      ) : null}

      {certifications.length ? (
        <>
          <SectionBand title="Certifications" blue={blue} padX={padX} size={headingSize} />
          {certifications.map((c, i) => (
            <div key={i} data-overlay-section="certifications" data-overlay-index={i}>
              <p style={{ fontSize: bodySize, color: "#333", margin: "3px 0" }}>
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
