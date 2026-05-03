import type { ResumeJson } from "@/lib/resume/schema";

export default function AtsModernTemplate({ doc }: { doc: ResumeJson }) {
  const p = doc.profile;

  return (
    <div className="bg-white text-slate-900 p-8 font-sans">
      <div className="flex items-start justify-between gap-6 border-b pb-4">
        <div>
          <div className="text-2xl font-bold">{p.fullName || "Your Name"}</div>
          {!!p.headline && <div className="text-sm text-slate-700 mt-1">{p.headline}</div>}
        </div>
        <div className="text-xs text-slate-600 text-right">
          <div>{p.email}</div>
          <div>{p.phone}</div>
          <div>{p.location}</div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          {doc.summary ? (
            <section>
              <div className="text-xs font-bold tracking-wider text-slate-700">SUMMARY</div>
              <p className="mt-2 text-sm leading-6">{doc.summary}</p>
            </section>
          ) : null}

          {doc.experience.length ? (
            <section className="mt-5">
              <div className="text-xs font-bold tracking-wider text-slate-700">EXPERIENCE</div>
              <div className="mt-2 space-y-4">
                {doc.experience.map((x, idx) => (
                  <div key={`${x.company}-${idx}`}>
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="font-semibold text-sm">
                        {x.title} — {x.company}
                      </div>
                      <div className="text-xs text-slate-500">
                        {[x.startDate, x.isCurrent ? "Present" : x.endDate].filter(Boolean).join(" – ")}
                      </div>
                    </div>
                    {x.bullets.length ? (
                      <ul className="mt-2 list-disc pl-5 text-sm space-y-1">
                        {x.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {doc.projects.length ? (
            <section className="mt-5">
              <div className="text-xs font-bold tracking-wider text-slate-700">PROJECTS</div>
              <div className="mt-2 space-y-4">
                {doc.projects.map((x, idx) => (
                  <div key={`${x.name}-${idx}`}>
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="font-semibold text-sm">{x.name}</div>
                      {x.link ? <div className="text-xs text-slate-500">{x.link}</div> : null}
                    </div>
                    {x.bullets.length ? (
                      <ul className="mt-2 list-disc pl-5 text-sm space-y-1">
                        {x.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <div className="md:col-span-1">
          {doc.skills.groups.length ? (
            <section>
              <div className="text-xs font-bold tracking-wider text-slate-700">SKILLS</div>
              <div className="mt-2 space-y-3 text-sm">
                {doc.skills.groups.map((g) => (
                  <div key={g.name}>
                    <div className="text-xs font-semibold text-slate-800">{g.name}</div>
                    <div className="text-xs text-slate-600 mt-1">{g.items.join(", ")}</div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {doc.education.length ? (
            <section className="mt-5">
              <div className="text-xs font-bold tracking-wider text-slate-700">EDUCATION</div>
              <div className="mt-2 space-y-3 text-sm">
                {doc.education.map((x, idx) => (
                  <div key={`${x.school}-${idx}`}>
                    <div className="font-semibold">{x.school}</div>
                    <div className="text-xs text-slate-600">
                      {[x.degree, x.field].filter(Boolean).join(", ")}
                    </div>
                    <div className="text-xs text-slate-500">
                      {[x.startDate, x.endDate].filter(Boolean).join(" – ")}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}