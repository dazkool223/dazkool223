"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import SectionHeading from "@/components/SectionHeading";
import Reveal from "@/components/Reveal";
import { worklog } from "@/lib/data";

/** Renders the finished value; the digits climb to it once. */
function CountUp({ value }: { value: string }) {
  const [, prefix, digits, suffix] = value.match(/^(\D*)(\d+)(.*)$/) ?? [];
  if (!digits) return value;
  return (
    <>
      {prefix}
      <span className="count-up">{digits}</span>
      {suffix}
    </>
  );
}

export default function Worklog() {
  const ref = useRef<HTMLElement>(null);

  // the spine of the timeline draws itself as you scroll past
  useGSAP(
    () => {
      gsap.from(".worklog-spine", {
        scaleY: 0,
        transformOrigin: "top center",
        ease: "none",
        scrollTrigger: {
          trigger: ".worklog-entries",
          start: "top 75%",
          end: "bottom 60%",
          scrub: 1,
        },
      });

      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>(".count-up").forEach((el) => {
          gsap.from(el, {
            textContent: 0,
            snap: { textContent: 1 },
            duration: 1.4,
            ease: "power2.out",
            // plays through on its own: a half-scrolled number would be a lie
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          });
        });
      });
    },
    { scope: ref }
  );

  return (
    <section
      ref={ref}
      id="worklog"
      className="mx-auto max-w-7xl px-6 py-28 md:px-10 md:py-40"
    >
      <SectionHeading
        index="02"
        title="worklog"
        note="commits to the real world"
      />

      <div className="worklog-entries relative">
        <div className="worklog-spine absolute bottom-0 left-0 top-0 hidden w-px bg-accent md:block" />

        {worklog.map((entry, i) => (
          <Reveal key={i} delay={i * 0.05}>
            <article className="border-t border-line py-14 md:py-20 md:pl-10">
              <div className="grid gap-4 md:grid-cols-12 md:gap-8">
                <p className="pt-2 font-mono text-xs tracking-[0.18em] text-accent md:col-span-3">
                  {entry.period}
                </p>
                <div className="md:col-span-9">
                  <h3 className="font-display text-3xl font-medium tracking-tight md:text-5xl">
                    {entry.role}
                  </h3>
                  <p className="mt-2 text-lg text-muted">{entry.org}</p>
                  {entry.stack && (
                    <div className="mt-5 flex flex-wrap gap-2">
                      {entry.stack.map((s) => (
                        <span
                          key={s}
                          className="border border-line px-2.5 py-1 font-mono text-[11px] text-muted"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {entry.highlights && (
                <dl className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 lg:mt-16 lg:grid-cols-4">
                  {entry.highlights.map((h) => (
                    <div key={h.label} className="flex flex-col-reverse justify-end">
                      <dt className="mt-3 max-w-[11rem] text-sm leading-snug text-muted">
                        {h.label}
                      </dt>
                      <dd className="font-display text-5xl font-medium tabular-nums tracking-tight text-accent md:text-7xl">
                        <CountUp value={h.value} />
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              <ul
                className={`mt-10 grid gap-x-14 gap-y-6 lg:mt-14 ${
                  entry.notes.length > 1 ? "md:grid-cols-2" : "max-w-2xl"
                }`}
              >
                {entry.notes.map((note, j) => (
                  <li
                    key={j}
                    className="flex gap-3 text-base leading-relaxed text-muted"
                  >
                    <span className="text-accent">-</span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </article>
          </Reveal>
        ))}
        <div className="rule" />
      </div>
    </section>
  );
}
