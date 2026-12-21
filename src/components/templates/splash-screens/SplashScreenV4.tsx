"use client";

import { useMemo } from "react";
import type { SplashScreenProps } from "./SplashScreenRegistry";

const SPLASH_V4_CSS = `
.splash-v4-curtain {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  z-index: 20;
  pointer-events: none;
  background: linear-gradient(
    to right,
    var(--primary) 0%,
    var(--secondary) 100%
  );
  animation: splashV4PageUp 1s ease 0s forwards;
}

.splash-v4-char {
  opacity: 0;
  display: inline-block;
  animation: splashV4LoadingText 2s infinite ease-in-out;
}

@keyframes splashV4PageUp {
  0% {
    transform: translateY(0%);
    opacity: 1;
  }
  99% {
    transform: translateY(-100%);
    opacity: 1;
  }
  100% {
    transform: translateY(-100%);
    opacity: 0;
  }
}

@keyframes splashV4LoadingText {
  0% {
    transform: translateY(0%);
    opacity: 1;
  }
  20% {
    transform: translateY(-60%);
    opacity: 1;
  }
  40% {
    transform: translateY(-100%);
    opacity: 0;
  }
  60% {
    opacity: 0;
  }
  80% {
    opacity: 0;
  }
  100% {
    transform: translateY(0%);
    opacity: 1;
  }
}
`;

export default function SplashScreenV4({
  brandName,
}: SplashScreenProps) {
  const activeBrandName = brandName || process.env.NEXT_PUBLIC_STORE_NAME || "Loading";
  const letters = useMemo(() => activeBrandName.split(""), [activeBrandName]);

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-foreground text-background select-none"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <style dangerouslySetInnerHTML={{ __html: SPLASH_V4_CSS }} />
      <span className="sr-only">Loading {activeBrandName}, please wait...</span>

      {/* Sweeping Top-Up Gradient Curtain */}
      <div className="splash-v4-curtain" aria-hidden="true" />

      {/* Centered Wave Text Section (Pure CodePen style, no extra logo circle) */}
      <section className="relative z-10 flex items-center justify-center px-6 text-center">
        <h2 className="flex flex-wrap justify-center text-4xl sm:text-5xl font-bold uppercase tracking-[0.18em] leading-tight text-background font-logo">
          {letters.map((char, i) => (
            <span
              key={i}
              className="splash-v4-char"
              style={{
                animationDelay: `${(0.9 + i * 0.1).toFixed(2)}s`,
                marginRight: char === " " ? "0.45rem" : "0px",
              }}
            >
              {char === " " ? "\u00A0" : char}
            </span>
          ))}
        </h2>
      </section>
    </div>
  );
}
