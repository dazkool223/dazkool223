"use client";

import SectionHeading from "@/components/SectionHeading";
import Reveal from "@/components/Reveal";
import ToolbenchPanel from "@/components/ToolbenchPanel";
import FieldNotesStrip from "@/components/FieldNotesStrip";
import { figures } from "@/components/figures";
import { experiments } from "@/lib/data";

/**
 * The lab: side projects, the toolbench behind them, and the field notes
 * that came out of building it all. One section, three benches.
 */
export default function Experiments() {
  return (
    <section
      id="experiments"
      className="mx-auto max-w-7xl px-6 py-28 md:px-10 md:py-40"
    >
      <SectionHeading
        index="03"
        title="experiments"
        note="projects, tools and lessons - the whole lab"
      />

      {/* ---- the projects ---- */}
      <div>
        {experiments.map((exp, i) => {
          const Figure = figures[exp.name];
          const link = { href: exp.url, target: "_blank", rel: "noopener noreferrer" };
          return (
            <Reveal key={exp.name}>
              <article className={`border-t border-line ${Figure ? "figure-track" : ""}`}>
                <div className="grid items-center gap-8 py-14 md:grid-cols-12 md:gap-12 md:py-20">
                {Figure && (
                  <div
                    className={`md:col-span-7 ${i % 2 ? "md:order-last" : ""}`}
                  >
                    <Figure />
                  </div>
                )}

                <div className={Figure ? "md:col-span-5" : "md:col-span-12"}>
                  <p className="flex justify-between font-mono text-xs">
                    <span className="text-accent">{exp.fig}</span>
                    <span className="text-muted">{exp.year}</span>
                  </p>
                  <h3 className="mt-5 font-display text-4xl font-medium tracking-tight lg:text-5xl">
                    {exp.url ? (
                      <a {...link} className="transition-colors hover:text-accent">
                        {exp.name}
                        <span className="text-accent">/</span>
                      </a>
                    ) : (
                      <>
                        {exp.name}
                        <span className="text-accent">/</span>
                      </>
                    )}
                  </h3>
                  <p className="annotation mt-3">{exp.tagline}</p>
                  <p className="mt-6 text-sm leading-relaxed text-muted md:text-base">
                    {exp.description}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {exp.stack.map((s) => (
                      <span
                        key={s}
                        className="border border-line px-2.5 py-1 font-mono text-[11px] text-muted"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.18em] text-faint">
                    status: <span className="text-accent">{exp.status}</span>
                  </p>
                  {exp.url && (
                    <a
                      {...link}
                      aria-label={`visit ${exp.name}`}
                      className="mt-5 inline-block py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent"
                    >
                      visit ↗
                    </a>
                  )}
                </div>
                </div>
              </article>
            </Reveal>
          );
        })}
        <div className="rule" />
      </div>

      <Reveal>
        <p className="annotation mt-6 text-right">
          results not guaranteed. learning is.
        </p>
      </Reveal>

      {/* ---- the toolbench ---- */}
      <div className="mt-28">
        <Reveal>
          <div className="mb-10 flex items-baseline justify-between gap-6">
            <p className="label-mono text-accent">bench 02 - the toolbench</p>
            <span className="annotation hidden sm:inline">
              expert in whatever I learnt last week.
            </span>
          </div>
        </Reveal>
        <ToolbenchPanel />
      </div>

      {/* ---- the field notes (heading lives inside the pinned strip) ---- */}
      <div className="mt-16 md:mt-0">
        <FieldNotesStrip />
      </div>
    </section>
  );
}
