"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import HotTake from "@/components/HotTakes";
import { fieldNotes } from "@/lib/data";

/**
 * The digital-garden shelf, embedded inside the experiments section.
 * On desktop the block pins and vertical scroll drives the cards sideways;
 * on mobile it's a plain swipeable strip (no scrollbar).
 */
export default function FieldNotesStrip() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
        () => {
          const wrap = wrapRef.current;
          const track = trackRef.current;
          if (!wrap || !track) return;

          const distance = () => track.scrollWidth - window.innerWidth;

          gsap.to(track, {
            x: () => -distance(),
            ease: "none",
            scrollTrigger: {
              trigger: wrap,
              start: "center center",
              // the shelf moves faster than the page, to keep the detour short
              end: () => "+=" + distance() * 0.7,
              scrub: 1,
              pin: true,
              invalidateOnRefresh: true,
            },
          });
        },
      );
    },
    { scope: wrapRef },
  );

  return (
    /* full-bleed out of the section container, clipped so the track can
       overflow the viewport while it slides */
    <div className="mx-[calc(50%-50vw)] overflow-hidden">
      <div
        ref={wrapRef}
        className="py-10 md:py-14"
      >
        <div className="mx-auto mb-8 w-full max-w-7xl px-6 md:px-10">
          <div className="flex items-baseline justify-between gap-6">
            <p className="label-mono text-accent">bench 03 - Hot Takes</p>
            <span className="annotation hidden md:inline">
              a digital garden - keep scrolling, the shelf slides sideways
            </span>
            <span className="annotation md:hidden">swipe →</span>
          </div>
        </div>

        <div
          ref={trackRef}
          className="no-scrollbar flex w-full snap-x snap-mandatory gap-5 overflow-x-auto px-6 py-4 md:w-max md:snap-none md:overflow-visible md:px-10 md:py-0 md:motion-reduce:w-full md:motion-reduce:overflow-x-auto md:motion-reduce:py-4"
        >
          {fieldNotes.map((note) => (
            <HotTake key={note.id} note={note} />
          ))}

          {/* end card */}
          <article className="flex h-[300px] w-[200px] shrink-0 snap-start items-center justify-center p-4">
            <p className="annotation text-center">
              more notes growing.
              <br />
              gardens take time.
            </p>
          </article>
        </div>
      </div>
    </div>
  );
}
