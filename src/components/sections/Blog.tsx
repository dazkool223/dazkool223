"use client";

import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import Reveal from "@/components/Reveal";

export type BlogArticle = {
  slug: string;
  title: string;
  date: string;
  summary: string;
  readingMinutes: number;
};

/** The blog: long-form write-ups, one row per post. */
export default function Blog({ articles }: { articles: BlogArticle[] }) {
  return (
    <section
      id="blog"
      className="mx-auto max-w-7xl px-6 py-28 md:px-10 md:py-40"
    >
      <SectionHeading
        index="05"
        title="blog"
        note="longer-form thoughts, written slowly"
      />

      {articles.map((article, i) => (
        <Reveal key={article.slug} delay={i * 0.05}>
          <Link
            href={`/journal/${article.slug}`}
            data-cursor
            className="group grid gap-3 border-t border-line py-8 transition-colors duration-500 hover:bg-accent-dim/40 md:grid-cols-12 md:gap-8"
          >
            <div className="md:col-span-2">
              <p className="font-mono text-xs tracking-[0.18em] text-accent">
                {article.date}
              </p>
              <p className="mt-1 font-mono text-[11px] text-faint">
                {article.readingMinutes} min read
              </p>
            </div>
            <h3 className="font-display text-xl font-medium tracking-tight transition-transform duration-500 group-hover:translate-x-3 md:col-span-5 md:text-2xl">
              {article.title}
            </h3>
            <div className="flex items-start justify-between gap-6 md:col-span-5">
              <p className="text-sm leading-relaxed text-muted">
                {article.summary}
              </p>
              <span
                aria-hidden
                className="mt-1 font-mono text-accent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              >
                →
              </span>
            </div>
          </Link>
        </Reveal>
      ))}
      <div className="rule" />
    </section>
  );
}
