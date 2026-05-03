import type { ResumeJson } from "@/lib/resume/schema";

export default function AtsCompactTemplate({ doc }: { doc: ResumeJson }) {
  const p = doc.profile;

  return (
    <div className="bg-white text-slate-900 p-8 font-sans">
      <header className="border-b border-slate-200 pb-4">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="text-2xl font-extrabold tracking-tight">
              {p.fullName || "Your Name"}
            </div>
            {p.headline ? <div className="mt-1 text-sm text-slate-700">{p.headline}</div> : null}
          </div>
          <div className="text-xs text-slate-600 text-right leading-5">
            {p.email ? <div>{p.email}</div> : null}
            {p.phone ? <div>{p.phone}</div> : null}
            {p.location ? <div>{p.location}</div> : null}
            {p.links?.length ? (
              <div className="mt-1">
                {p.links
                  .slice(0, 2)
                  .map((l) => l.url)
                  .filter(Boolean)
                  .join(" • ")}
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-5">
          {doc.summary ? (
            <section>
              <div className="text-[11px] font-bold tracking-wider text-slate-700">SUMMARY</div>
              <p className="mt-2 text-sm leading-6 text-slate-800 whitespace-pre-wrap">{doc.summary}</p>
            </section>
          ) : null}

          <section>
            <div className="text-[11px] font-bold tracking-wider text-slate-700">EXPERIENCE</div>
            {doc.experience.length ? (
              <div className="mt-2 space-y-4">
                {doc.experience.map((x, idx) => (
                  <div key={`${x.company}-${idx}`}>
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="text-sm font-semibold text-slate-900">
                        {x.title} • {x.company}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {[x.startDate, x.isCurrent ? "Present" : x.endDate].filter(Boolean).join(" – ")}
                      </div>
                    </div>
                    {x.location ? <div className="text-[11px] text-slate-500">{x.location}</div> : null}
                    {x.bullets.length ? (
                      <ul className="mt-2 list-disc pl-5 text-sm space-y-1 text-slate-800">
                        {x.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-2 text-sm text-slate-500">Add your work experience.</div>
            )}
          </section>

          {doc.projects.length ? (
            <section>
              <div className="text-[11px] font-bold tracking-wider text-slate-700">PROJECTS</div>
              <div className="mt-2 space-y-3">
                {doc.projects.map((x, idx) => (
                  <div key={`${x.name}-${idx}`}>
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="text-sm font-semibold text-slate-900">{x.name}</div>
                      {x.link ? <div className="text-[11px] text-slate-500">{x.link}</div> : null}
                    </div>
                    {x.tech?.length ? (
                      <div className="text-[11px] text-slate-500">{x.tech.join(", ")}</div>
                    ) : null}
                    {x.bullets.length ? (
                      <ul className="mt-2 list-disc pl-5 text-sm space-y-1 text-slate-800">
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

        <aside className="md:col-span-1 space-y-5">
          <section>
            <div className="text-[11px] font-bold tracking-wider text-slate-700">SKILLS</div>
            {doc.skills.groups.length ? (
              <div className="mt-2 space-y-3">
                {doc.skills.groups.map((g) => (
                  <div key={g.name}>
                    <div className="text-xs font-semibold text-slate-800">{g.name}</div>
                    <div className="mt-1 text-xs text-slate-600">{g.items.join(", ")}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-2 text-sm text-slate-500">Add skills.</div>
            )}
          </section>

          <section>
            <div className="text-[11px] font-bold tracking-wider text-slate-700">EDUCATION</div>
            {doc.education.length ? (
              <div className="mt-2 space-y-3 text-sm">
                {doc.education.map((x, idx) => (
                  <div key={`${x.school}-${idx}`}>
                    <div className="text-sm font-semibold text-slate-900">{x.school}</div>
                    <div className="text-xs text-slate-600">{[x.degree, x.field].filter(Boolean).join(", ")}</div>
                    <div className="text-[11px] text-slate-500">{[x.startDate, x.endDate].filter(Boolean).join(" – ")}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-2 text-sm text-slate-500">Add education.</div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
