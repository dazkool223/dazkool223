"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

/** A word that turns accent-coloured and falls over as it scrolls past. */
export default function Topple({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      const word = ref.current;
      if (!word) return;
      const stand = (standing: boolean) =>
        word.toggleAttribute("data-standing", standing);
      stand(true);

      gsap.from(word, {
        rotation: 0,
        y: 0,
        ease: "bounce.out",
        scrollTrigger: {
          trigger: word,
          start: "top 62%",
          end: "top 34%",
          scrub: 1,
          onUpdate: (self) => stand(self.progress < 0.1),
          onRefresh: (self) => stand(self.progress < 0.1),
        },
      });
      return () => stand(false);
    });
  });

  return (
    <span
      ref={ref}
      className="inline-block text-accent transition-colors duration-300 data-[standing]:text-inherit"
      style={{
        transform: "translate(0px, 0.16em) rotate(9deg)",
        transformOrigin: "0% 90%",
      }}
    >
      {children}
    </span>
  );
}
