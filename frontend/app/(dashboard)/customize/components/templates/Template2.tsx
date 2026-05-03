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

function Section({ title, ruleColor, size, fontFamily, accentColor }: { title: string; ruleColor: string; size: number; fontFamily: string; accentColor: string }) {
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 3, height: 16, background: accentColor, flexShrink: 0 }} />
        <p
          style={{
            fontSize: size,
            fontWeight: 700,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            margin: 0,
            color: "#111",
            fontFamily,
          }}
        >
          {title}
        </p>
        <div style={{ flex: 1, height: 1, background: ruleColor, marginTop: 2 }} />
      </div>
    </div>
  );
}

export default function Template2({ data, styleConfig }: TemplateProps) {
  const steel = styleConfig?.primaryColor || "#4b5563";
  const spacing = styleConfig?.spacing ?? "normal";
  const ff = styleConfig?.fontFamily ?? "Inter, sans-serif";

  const padY = spacing === "compact" ? 24 : spacing === "relaxed" ? 36 : 30;
  const padX = spacing === "compact" ? 34 : spacing === "relaxed" ? 48 : 42;

  const { profile, experience, education, skills, projects, certifications } = data;

  const nameSize = styleConfig?.typography?.nameSize ?? 22;
  const headingSize = styleConfig?.typography?.headingSize ?? 15;
  const subHeadingSize = styleConfig?.typography?.subHeadingSize ?? 13;
  const bodySize = styleConfig?.typography?.bodySize ?? 11.5;

  const contactLine1 = [profile.phone, profile.location].filter(Boolean).join(" | ");
  const contactLine2 = [profile.linkedin, profile.github].filter(Boolean).join(" | ");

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
      }}
    >
      {/* Top black bar */}
      <div
        style={{
          height: 10,
          background: "#111",
          width: `calc(100% + ${padX * 2}px)`,
          marginLeft: -padX,
          marginRight: -padX,
          marginTop: -padY,
          marginBottom: 18,
        }}
      />

      <div data-overlay-section="profile">
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 18, alignItems: "flex-start" }}>
            <div style={{ minWidth: 0 }}>
              <h1 style={{ fontSize: nameSize, fontWeight: 700, margin: "0 0 4px", color: "#000" }}>{profile.name}</h1>
              <p style={{ fontSize: subHeadingSize, color: "#111", fontWeight: 700, margin: 0 }}>{profile.title}</p>
            </div>

            <div style={{ textAlign: "right", fontSize: bodySize, color: "#444", lineHeight: 1.65, maxWidth: 280 }}>
              {profile.email ? <div>{profile.email}</div> : null}
              {contactLine1 ? <div>{contactLine1}</div> : null}
              {contactLine2 ? <div>{contactLine2}</div> : null}
            </div>
          </div>
        </div>

        {profile.summary ? (
          <>
            <Section title="Professional Summary" ruleColor="#111" size={headingSize} fontFamily={ff} accentColor={steel} />
            <p style={{ fontSize: bodySize, lineHeight: 1.7, color: "#222", margin: 0, whiteSpace: "pre-wrap" }}>
              {renderInlineFormatting(profile.summary)}
            </p>
          </>
        ) : null}
      </div>

      {experience.length ? (
        <>
          <Section title="Work Experience" ruleColor="#111" size={headingSize} fontFamily={ff} accentColor={steel} />
          {experience.map((e, i) => (
            <div key={i} data-overlay-section="experience" data-overlay-index={i} style={{ marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <b style={{ fontSize: subHeadingSize }}>{e.role}</b>
                <span style={{ fontSize: bodySize, color: "#555" }}>{e.start} – {e.end}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: subHeadingSize, color: "#111", fontWeight: 700 }}>{e.company}</span>
                <span style={{ fontSize: bodySize, color: "#666" }}>{e.location}</span>
              </div>
              <Bullets items={e.bullets} bodySize={bodySize} />
            </div>
          ))}
        </>
      ) : null}

      {projects.length ? (
        <>
          <Section title="Projects" ruleColor="#111" size={headingSize} fontFamily={ff} accentColor={steel} />
          {projects.map((p, i) => (
            <div key={i} data-overlay-section="projects" data-overlay-index={i} style={{ marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <b style={{ fontSize: subHeadingSize }}>{p.name}</b>
                <span style={{ fontSize: bodySize, color: "#888" }}>{p.githubUrl || p.liveUrl}</span>
              </div>
              {p.tech ? (
                <p style={{ fontSize: bodySize, color: "#666", fontStyle: "italic", margin: "1px 0 2px" }}>
                  {p.tech}
                </p>
              ) : null}
              <Bullets items={p.bullets} bodySize={bodySize} />
            </div>
          ))}
        </>
      ) : null}

      {Object.keys(skills).length ? (
        <div data-overlay-section="skills">
          <Section title="Technical Skills" ruleColor="#111" size={headingSize} fontFamily={ff} accentColor={steel} />
          {Object.entries(skills).map(([k, v]) => (
            <p key={k} style={{ fontSize: bodySize, margin: "2px 0" }}>
              <b>{k}:</b> {v.join(", ")}
            </p>
          ))}
        </div>
      ) : null}

      {education.length ? (
        <>
          <Section title="Education" ruleColor="#111" size={headingSize} fontFamily={ff} accentColor={steel} />
          {education.map((e, i) => (
            <div key={i} data-overlay-section="education" data-overlay-index={i} style={{ marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <b style={{ fontSize: subHeadingSize }}>{e.institution}</b>
                <span style={{ fontSize: bodySize, color: "#555" }}>{e.start} – {e.end}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: bodySize, color: "#444" }}>{e.degree}</span>
                <span style={{ fontSize: bodySize, color: "#444" }}>{e.location}</span>
              </div>
              {e.gpa ? (
                <p style={{ fontSize: bodySize, color: "#666", margin: "2px 0 0" }}>GPA: {e.gpa}</p>
              ) : null}
            </div>
          ))}
        </>
      ) : null}

      {certifications.length ? (
        <>
          <Section title="Certifications" ruleColor="#111" size={headingSize} fontFamily={ff} accentColor={steel} />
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
