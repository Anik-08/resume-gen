import type { ResumeJson } from "@/lib/resume/schema";

export default function AtsClassicTemplate({ doc }: { doc: ResumeJson }) {
  const p = doc.profile;

  return (
    <div className="bg-white text-slate-900 p-8 font-sans">
      <div className="border-b pb-3">
        <div className="text-2xl font-bold">{p.fullName || "Your Name"}</div>
        <div className="text-sm text-slate-600">
          {[p.email, p.phone, p.location].filter(Boolean).join(" • ")}
        </div>
        {p.links?.length ? (
          <div className="text-sm text-slate-600">
            {p.links.map((l) => l.url).join(" • ")}
          </div>
        ) : null}
      </div>

      {doc.summary ? (
        <section className="mt-5">
          <div className="text-xs font-bold tracking-wider text-slate-700">SUMMARY</div>
          <p className="mt-2 text-sm leading-6">{doc.summary}</p>
        </section>
      ) : null}

      {doc.skills.groups.length ? (
        <section className="mt-5">
          <div className="text-xs font-bold tracking-wider text-slate-700">SKILLS</div>
          <div className="mt-2 space-y-2 text-sm">
            {doc.skills.groups.map((g) => (
              <div key={g.name}>
                <span className="font-semibold">{g.name}: </span>
                <span>{g.items.join(", ")}</span>
              </div>
            ))}
          </div>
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
                {!!x.location && <div className="text-xs text-slate-500">{x.location}</div>}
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
                {x.tech?.length ? (
                  <div className="text-xs text-slate-500">{x.tech.join(", ")}</div>
                ) : null}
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

      {doc.education.length ? (
        <section className="mt-5">
          <div className="text-xs font-bold tracking-wider text-slate-700">EDUCATION</div>
          <div className="mt-2 space-y-3 text-sm">
            {doc.education.map((x, idx) => (
              <div key={`${x.school}-${idx}`} className="flex items-baseline justify-between gap-3">
                <div>
                  <div className="font-semibold">{x.school}</div>
                  <div className="text-xs text-slate-500">
                    {[x.degree, x.field].filter(Boolean).join(", ")}
                  </div>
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
  );
}