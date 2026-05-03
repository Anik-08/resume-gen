import React, { useState, useEffect } from "react";
import type { ResumeData, SectionType } from "../../types";

interface EditModalProps {
  isOpen: boolean;
  section: SectionType | null;
  data: ResumeData;
  itemIndex?: number;
  onClose: () => void;
  onSave: (updatedData: ResumeData) => void;
}

export default function EditSectionModal({ isOpen, section, data, itemIndex, onClose, onSave }: EditModalProps) {
  const [tempData, setTempData] = useState<ResumeData>(data);

  useEffect(() => {
    if (isOpen) {
      setTempData(data);
    }
  }, [data, isOpen]);

  if (!isOpen || !section) return null;

  const handleSave = () => {
    onSave(tempData);
    onClose();
  };

  return (
    <div
      style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
        background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center",
        justifyContent: "center", zIndex: 9999,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "#fff", borderRadius: 12, padding: 32, maxWidth: 650,
          maxHeight: "85vh", overflowY: "auto", width: "90%",
          boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* PROFILE EDIT */}
        {section === "profile" && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: "bold", marginBottom: 20, color: "#1f2937" }}>Edit Profile</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {(["name", "title", "email", "phone", "location", "linkedin", "github", "summary"] as const).map((field) => (
                <div key={field}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: "600", marginBottom: 6, color: "#374151", textTransform: "capitalize" }}>{field}</label>
                  {field === "summary" ? (
                    <textarea
                      value={tempData.profile[field]}
                      onChange={(e) => setTempData({ ...tempData, profile: { ...tempData.profile, [field]: e.target.value } })}
                      style={{ width: "100%", minHeight: 100, padding: 10, fontSize: 12, border: "1px solid #d1d5db", borderRadius: 6, fontFamily: "inherit" }}
                    />
                  ) : (
                    <input
                      type="text"
                      value={tempData.profile[field]}
                      onChange={(e) => setTempData({ ...tempData, profile: { ...tempData.profile, [field]: e.target.value } })}
                      style={{ width: "100%", padding: 10, fontSize: 12, border: "1px solid #d1d5db", borderRadius: 6, fontFamily: "inherit" }}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* EXPERIENCE EDIT */}
        {section === "experience" && itemIndex !== undefined && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: "bold", marginBottom: 20, color: "#1f2937" }}>Edit Experience</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {["company", "role", "location", "start", "end"].map((field) => (
                <div key={field}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: "600", marginBottom: 6, color: "#374151", textTransform: "capitalize" }}>{field}</label>
                  <input
                    type="text"
                    value={String(tempData.experience[itemIndex]?.[field as keyof typeof tempData.experience[0]] || "")}
                    onChange={(e) => {
                      const newExp = [...tempData.experience];
                      newExp[itemIndex] = { ...newExp[itemIndex], [field]: e.target.value };
                      setTempData({ ...tempData, experience: newExp });
                    }}
                    style={{ width: "100%", padding: 10, fontSize: 12, border: "1px solid #d1d5db", borderRadius: 6, fontFamily: "inherit" }}
                  />
                </div>
              ))}
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: "600", marginBottom: 6, color: "#374151" }}>Bullet Points</label>
                <div style={{ fontSize: 11, color: "#6b7280", marginTop: -2, marginBottom: 8 }}>
                  Formatting: use <b>**bold**</b> or <i>*italic*</i>.
                </div>
                {tempData.experience[itemIndex]?.bullets.map((bullet, bIdx) => (
                  <div key={bIdx} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                    <textarea
                      value={bullet}
                      onChange={(e) => {
                        const newExp = [...tempData.experience];
                        newExp[itemIndex].bullets[bIdx] = e.target.value;
                        setTempData({ ...tempData, experience: newExp });
                      }}
                      style={{ flex: 1, minHeight: 50, padding: 10, fontSize: 12, border: "1px solid #d1d5db", borderRadius: 6, fontFamily: "inherit" }}
                    />
                    <button
                      onClick={() => {
                        const newExp = [...tempData.experience];
                        newExp[itemIndex].bullets.splice(bIdx, 1);
                        setTempData({ ...tempData, experience: newExp });
                      }}
                      style={{ padding: "8px 12px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 11, fontWeight: "600" }}
                    >Delete</button>
                  </div>
                ))}
                <button
                  onClick={() => {
                    const newExp = [...tempData.experience];
                    newExp[itemIndex].bullets.push("New achievement");
                    setTempData({ ...tempData, experience: newExp });
                  }}
                  style={{ width: "100%", padding: 10, background: "#c5ff41", color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: "600" }}
                >+ Add Bullet</button>
              </div>
            </div>
          </div>
        )}

        {/* EDUCATION EDIT */}
        {section === "education" && itemIndex !== undefined && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: "bold", marginBottom: 20, color: "#1f2937" }}>Edit Education</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {["degree", "institution", "location", "start", "end", "gpa"].map((field) => (
                <div key={field}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: "600", marginBottom: 6, color: "#374151", textTransform: "capitalize" }}>{field === "gpa" ? "GPA" : field}</label>
                  <input
                    type="text"
                    value={String(tempData.education[itemIndex]?.[field as keyof typeof tempData.education[0]] || "")}
                    onChange={(e) => {
                      const newEdu = [...tempData.education];
                      newEdu[itemIndex] = { ...newEdu[itemIndex], [field]: e.target.value };
                      setTempData({ ...tempData, education: newEdu });
                    }}
                    style={{ width: "100%", padding: 10, fontSize: 12, border: "1px solid #d1d5db", borderRadius: 6, fontFamily: "inherit" }}
                  />
                </div>
              ))}
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: "600", marginBottom: 6, color: "#374151" }}>Highlights</label>
                {tempData.education[itemIndex]?.highlights.map((highlight, hIdx) => (
                  <div key={hIdx} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                    <textarea
                      value={highlight}
                      onChange={(e) => {
                        const newEdu = [...tempData.education];
                        newEdu[itemIndex].highlights[hIdx] = e.target.value;
                        setTempData({ ...tempData, education: newEdu });
                      }}
                      style={{ flex: 1, minHeight: 40, padding: 10, fontSize: 12, border: "1px solid #d1d5db", borderRadius: 6, fontFamily: "inherit" }}
                    />
                    <button
                      onClick={() => {
                        const newEdu = [...tempData.education];
                        newEdu[itemIndex].highlights.splice(hIdx, 1);
                        setTempData({ ...tempData, education: newEdu });
                      }}
                      style={{ padding: "8px 12px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 11, fontWeight: "600" }}
                    >Delete</button>
                  </div>
                ))}
                <button
                  onClick={() => {
                    const newEdu = [...tempData.education];
                    newEdu[itemIndex].highlights.push("New highlight");
                    setTempData({ ...tempData, education: newEdu });
                  }}
                  style={{ width: "100%", padding: 10, background: "#c5ff41", color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: "600" }}
                >+ Add Highlight</button>
              </div>
            </div>
          </div>
        )}

        {/* SKILLS EDIT */}
        {section === "skills" && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: "bold", marginBottom: 20, color: "#1f2937" }}>Edit Skills</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {Object.entries(tempData.skills).map(([category, items], cIdx) => (
                <div key={cIdx} style={{ display: "flex", gap: 8, alignItems: "flex-start", background: "#f8fafc", padding: 12, borderRadius: 8 }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: "block", fontSize: 12, fontWeight: "600", marginBottom: 6, color: "#374151" }}>Category</label>
                    <input
                      type="text"
                      defaultValue={category}
                      onBlur={(e) => {
                        const newCat = e.target.value;
                        if (newCat && newCat !== category && !tempData.skills[newCat]) {
                          const newSkills = { ...tempData.skills };
                          newSkills[newCat] = newSkills[category];
                          delete newSkills[category];
                          setTempData({ ...tempData, skills: newSkills });
                        }
                      }}
                      placeholder="e.g. Frameworks"
                      style={{ width: "100%", padding: 8, fontSize: 12, border: "1px solid #cbd5e1", borderRadius: 4 }}
                    />
                  </div>
                  <div style={{ flex: 2 }}>
                    <label style={{ display: "block", fontSize: 12, fontWeight: "600", marginBottom: 6, color: "#374151" }}>Tags (comma-separated)</label>
                    <input
                      type="text"
                      value={items.join(", ")}
                      onChange={(e) => {
                        const newSkills = { ...tempData.skills };
                        newSkills[category] = e.target.value.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
                        setTempData({ ...tempData, skills: newSkills });
                      }}
                      placeholder="React, Vue, Angular..."
                      style={{ width: "100%", padding: 8, fontSize: 12, border: "1px solid #cbd5e1", borderRadius: 4 }}
                    />
                  </div>
                  <button
                    onClick={() => {
                      const newSkills = { ...tempData.skills };
                      delete newSkills[category];
                      setTempData({ ...tempData, skills: newSkills });
                    }}
                    style={{ marginTop: 24, padding: "8px 12px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 11, fontWeight: "600" }}
                  >Delete</button>
                </div>
              ))}
              <button
                onClick={() => {
                  const newSkills = { ...tempData.skills };
                  const newName = `New Category ${Object.keys(newSkills).length + 1}`;
                  newSkills[newName] = [];
                  setTempData({ ...tempData, skills: newSkills });
                }}
                style={{ width: "100%", padding: 12, background: "#c5ff41", color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: "600" }}
              >+ Add Category</button>
            </div>
          </div>
        )}

        {/* PROJECTS EDIT */}
        {section === "projects" && itemIndex !== undefined && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: "bold", marginBottom: 20, color: "#1f2937" }}>Edit Project</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {["name", "tech", "githubUrl", "liveUrl"].map((field) => (
                <div key={field}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: "600", marginBottom: 6, color: "#374151", textTransform: "capitalize" }}>
                    {field === "githubUrl" ? "GitHub URL" : field === "liveUrl" ? "Live URL" : field}
                  </label>
                  <input
                    type="text"
                    value={String(tempData.projects[itemIndex]?.[field as keyof typeof tempData.projects[0]] || "")}
                    onChange={(e) => {
                      const newProj = [...tempData.projects];
                      newProj[itemIndex] = { ...newProj[itemIndex], [field]: e.target.value };
                      setTempData({ ...tempData, projects: newProj });
                    }}
                    style={{ width: "100%", padding: 10, fontSize: 12, border: "1px solid #d1d5db", borderRadius: 6, fontFamily: "inherit" }}
                  />
                </div>
              ))}
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: "600", marginBottom: 6, color: "#374151" }}>Project Bullets</label>
                <div style={{ fontSize: 11, color: "#6b7280", marginTop: -2, marginBottom: 8 }}>
                  Formatting: use <b>**bold**</b> or <i>*italic*</i>.
                </div>
                {tempData.projects[itemIndex]?.bullets.map((bullet, bIdx) => (
                  <div key={bIdx} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                    <textarea
                      value={bullet}
                      onChange={(e) => {
                        const newProj = [...tempData.projects];
                        newProj[itemIndex].bullets[bIdx] = e.target.value;
                        setTempData({ ...tempData, projects: newProj });
                      }}
                      style={{ flex: 1, minHeight: 40, padding: 10, fontSize: 12, border: "1px solid #d1d5db", borderRadius: 6, fontFamily: "inherit" }}
                    />
                    <button
                      onClick={() => {
                        const newProj = [...tempData.projects];
                        newProj[itemIndex].bullets.splice(bIdx, 1);
                        setTempData({ ...tempData, projects: newProj });
                      }}
                      style={{ padding: "8px 12px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 11, fontWeight: "600" }}
                    >Delete</button>
                  </div>
                ))}
                <button
                  onClick={() => {
                    const newProj = [...tempData.projects];
                    newProj[itemIndex].bullets.push("New project detail");
                    setTempData({ ...tempData, projects: newProj });
                  }}
                  style={{ width: "100%", padding: 10, background: "#c5ff41", color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: "600" }}
                >+ Add Bullet</button>
              </div>
            </div>
          </div>
        )}

        {/* CERTIFICATIONS EDIT */}
        {section === "certifications" && itemIndex !== undefined && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: "bold", marginBottom: 20, color: "#1f2937" }}>Edit Certification</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {["name", "issuer", "date", "link"].map((field) => (
                <div key={field}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: "600", marginBottom: 6, color: "#374151", textTransform: "capitalize" }}>
                    {field === "link" ? "Credential URL" : field}
                  </label>
                  <input
                    type="text"
                    value={String(tempData.certifications[itemIndex]?.[field as keyof typeof tempData.certifications[0]] || "")}
                    onChange={(e) => {
                      const newCert = [...tempData.certifications];
                      newCert[itemIndex] = { ...newCert[itemIndex], [field]: e.target.value };
                      setTempData({ ...tempData, certifications: newCert });
                    }}
                    style={{ width: "100%", padding: 10, fontSize: 12, border: "1px solid #d1d5db", borderRadius: 6, fontFamily: "inherit" }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* BUTTONS */}
        <div style={{ display: "flex", gap: 10, marginTop: 32 }}>
          <button
            onClick={handleSave}
            style={{ flex: 1, padding: 14, background: "#000", color: "#c5ff41", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 13, fontWeight: "bold" }}
          >
            Save Changes
          </button>
          <button
            onClick={onClose}
            style={{ flex: 1, padding: 14, background: "#e5e7eb", color: "#1f2937", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 13, fontWeight: "bold" }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
