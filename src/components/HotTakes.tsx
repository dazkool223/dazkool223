"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { freehand } from "@/lib/freehand";
import type { FieldNote } from "@/lib/data";
import css from "./HotTakes.module.css";

/**
 * Every hot take acts out its own opinion. All cards share one height, so the
 * strip stays compact. The words come from data.ts; each card only looks for
 * the fragment it plays with, and shows plain text if that fragment is gone.
 */

/** Splits a take around the fragment that gets special treatment. */
function cut(body: string, fragment: string): [string, string, string] {
  const at = body.indexOf(fragment);
  if (at < 0) return [body, "", ""];
  return [body.slice(0, at), fragment, body.slice(at + fragment.length)];
}

function Card({
  note,
  className = "",
  tilt = 0,
  onLive,
  children,
}: {
  note: FieldNote;
  className?: string;
  tilt?: number;
  onLive?: (live: boolean) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const notify = useRef(onLive);

  // data-live while on screen, data-seen from the first time on: the CSS
  // animations hang off these, so nothing runs out of sight
  useEffect(() => {
    const card = ref.current;
    if (!card) return;
    const onChange = notify.current;
    const observer = new IntersectionObserver(
      ([entry]) => {
        card.toggleAttribute("data-live", entry.isIntersecting);
        if (entry.isIntersecting) card.toggleAttribute("data-seen", true);
        onChange?.(entry.isIntersecting);
      },
      { threshold: 0.7 }
    );
    observer.observe(card);
    return () => {
      observer.disconnect();
      onChange?.(false);
    };
  }, []);

  return (
    <article
      ref={ref}
      className={`note-card relative flex h-[300px] shrink-0 snap-start flex-col p-6 ${css.card} ${className}`}
      style={{ rotate: `${tilt}deg` }}
    >
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <span className="font-mono text-xs text-accent">№ {note.id}</span>
        <span className="label-mono whitespace-nowrap">{note.topic}</span>
      </div>
      {children}
    </article>
  );
}

const text = "font-display text-xl leading-snug text-ink";
const bigText = "font-display text-[1.65rem] leading-[1.2] text-ink";

function Coding({ note }: { note: FieldNote }) {
  const [, art, afterArt] = cut(note.body, "Art");
  const [human, coding, bills] = cut(art ? afterArt : note.body, "coding");
  return (
    <Card note={note} tilt={-1.2} className="w-[290px]">
      <p className={`${text} flex flex-1 flex-col justify-between`}>
        <span>
          {art && (
            <span className="relative isolate mr-2 inline-block font-serif text-7xl italic leading-[0.8] text-accent">
              {art}
              <svg
                aria-hidden="true"
                viewBox="0 0 120 40"
                fill="none"
                strokeLinecap="round"
                className="absolute -bottom-4 -left-2 -z-10 w-[130%] stroke-accent opacity-25"
              >
                <path
                  strokeWidth={9}
                  d={freehand([[6, 22], [40, 12], [80, 18], [112, 9], [70, 27], [22, 32], [98, 28]], 5)}
                />
              </svg>
            </span>
          )}
          {human}
        </span>
        {coding && (
          <span className="block border border-dashed border-line bg-bg px-3 py-2.5 font-mono text-[13px] leading-relaxed text-muted">
            {coding}
            {bills}
          </span>
        )}
      </p>
    </Card>
  );
}

function Frontends({ note }: { note: FieldNote }) {
  return (
    <Card note={note} tilt={0.8} className="z-10 w-[230px] md:mr-10">
      {/* overflow: visible, obviously */}
      <div className="w-[118px] flex-1 border-2 border-accent">
        <p className="ml-2 mt-1 font-display text-[3.4rem] font-bold leading-[0.95] tracking-tight text-ink">
          {note.body.split(" ").map((word, i) => (
            <span key={i} className="block w-max">
              {word}{" "}
            </span>
          ))}
        </p>
      </div>
    </Card>
  );
}

function Debugging({ note }: { note: FieldNote }) {
  return (
    <Card note={note} tilt={-0.6} className="w-[270px]">
      <p className={`${bigText} ${css.glitch}`} data-text={note.body}>
        {note.body}
      </p>
      <p className="mt-auto font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
        status: <span className="text-accent">cannot reproduce</span>
      </p>
    </Card>
  );
}

function Agents({ note }: { note: FieldNote }) {
  const [before, loop, after] = cut(note.body, "while(true)");
  const meter = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const spent = useRef(41.07);

  const run = (live: boolean) => {
    clearInterval(timer.current);
    if (!live || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timer.current = setInterval(() => {
      spent.current *= 1.013;
      if (spent.current > 99999) spent.current = 41.07; // new funding round
      if (meter.current) meter.current.textContent = `$${spent.current.toFixed(2)}`;
    }, 110);
  };

  return (
    <Card note={note} tilt={1} className="w-[310px]" onLive={run}>
      <p className={text}>
        {before}
        {loop && (
          <span className="whitespace-nowrap font-mono text-lg text-accent">
            {loop}
            <span aria-hidden="true" className={`ml-1.5 inline-block ${css.spin}`}>
              ↻
            </span>
          </span>
        )}
        {after}
      </p>
      <p
        aria-hidden="true"
        className="mt-auto flex items-baseline justify-between border-t border-line pt-3 font-mono text-xs text-muted"
      >
        <span>tokens burned</span>
        <span ref={meter} className="text-2xl tabular-nums text-accent">
          $41.07
        </span>
      </p>
    </Card>
  );
}

function Learning({ note }: { note: FieldNote }) {
  return (
    <Card note={note} tilt={-0.9} className="w-[270px]">
      <p className={bigText}>
        {note.body.split(" ").map((word, i) => (
          <span
            key={i}
            className={css.forget}
            style={{ animationDelay: `${0.6 + i * 0.16}s` }}
          >
            {word}{" "}
          </span>
        ))}
      </p>
    </Card>
  );
}

const genres: Record<string, string> = {
  Bhaavgeet: "font-serif text-3xl italic text-ink",
  "Heavy Metal": `font-display text-[2rem] font-bold uppercase ${css.metal}`,
  Techno: `font-mono text-2xl uppercase tracking-[0.32em] text-accent ${css.techno}`,
  // hung from a headline, the way Devanagari is
  "Hindustani Classical": "border-t-2 border-accent font-serif text-2xl text-ink",
};

function Music({ note }: { note: FieldNote }) {
  const parts = note.body.split(
    /(Bhaavgeet|Heavy Metal|Techno|Hindustani Classical)/
  );
  return (
    <Card note={note} tilt={0.7} className="w-[290px]">
      <p className="text-sm leading-snug text-muted">
        {parts.map((part, i) =>
          genres[part] ? (
            <span key={i} className="my-1 block">
              <span className={`inline-block leading-tight ${genres[part]}`}>{part}</span>
            </span>
          ) : (
            // the commas were only holding the list together
            <span key={i}>{part.replace(/^,\s*$/, "")}</span>
          )
        )}
      </p>
    </Card>
  );
}

const RIDGE = freehand(
  [[-4, 118], [40, 84], [62, 92], [118, 30], [134, 42], [168, 6], [204, 52], [222, 44], [268, 96], [300, 88], [350, 122]],
  11
);

function Trekking({ note }: { note: FieldNote }) {
  const [take, sarcasm] = cut(note.body, "/s");
  return (
    <Card note={note} tilt={-0.7} className="w-[330px]">
      <p className={`${text} relative z-10`}>
        {take}
        {sarcasm && (
          <span
            className={`ml-1 inline-block border-2 border-accent px-1.5 font-mono text-lg font-bold leading-tight text-accent ${css.stamp}`}
          >
            {sarcasm}
          </span>
        )}
      </p>
      <svg
        aria-hidden="true"
        viewBox="0 0 330 130"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="absolute inset-x-0 bottom-0 w-full"
      >
        <path d={`${RIDGE} V130 H-4 Z`} className="fill-accent-dim" />
        <path d={RIDGE} className="stroke-ink" strokeWidth={2} />
        {/* you are here */}
        <g className="stroke-accent" strokeWidth={1.6} transform="translate(286 91)">
          <circle cx={0} cy={-13} r={2.4} />
          <path d="M0 -10 V-4 L-2.5 1 M0 -4 L2.5 1 M-3.5 -10 L0 -8 L3.5 -10" />
        </g>
      </svg>
    </Card>
  );
}

function ThisSite({ note }: { note: FieldNote }) {
  const [before, sticker, after] = cut(note.body, "Vibe coded");
  return (
    <Card note={note} tilt={1.1} className="w-[270px]">
      <p className={text}>
        {before}
        {sticker && (
          <span
            className={`mb-4 mt-1 block w-max bg-accent px-4 py-3 text-3xl font-bold text-bg ${css.sticker}`}
          >
            {sticker}
          </span>
        )}
        {after}
      </p>
    </Card>
  );
}

function Plain({ note }: { note: FieldNote }) {
  return (
    <Card note={note} tilt={-0.8} className="w-[280px]">
      <p className={text}>{note.body}</p>
    </Card>
  );
}

/** Keyed by note id in data.ts; anything new starts out plain. */
const acts: Record<string, typeof Plain> = {
  "001": Coding,
  "002": Frontends,
  "003": Debugging,
  "004": Agents,
  "005": Learning,
  "006": Music,
  "007": Trekking,
  "008": ThisSite,
};

export default function HotTake({ note }: { note: FieldNote }) {
  const Act = acts[note.id] ?? Plain;
  return <Act note={note} />;
}
