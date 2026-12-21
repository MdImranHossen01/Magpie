"use client";

import type { SplashScreenProps } from "./SplashScreenRegistry";

const SPLASH_V7_CSS = `
.splash-v7-loader {
  padding: 0 110px;
  filter: url("#splash-v7-goo");
  -webkit-filter: url("#splash-v7-goo");
}

.splash-v7-ball-box {
  position: relative;
  height: 80px;
  width: 80px;
}

.splash-v7-ball {
  position: absolute;
  left: 28px;
  top: 28px;
  border-radius: 50%;
  height: 25px;
  width: 25px;
  background-color: var(--primary-foreground);
}

.splash-v7-ball.splash-v7-moving {
  animation: splashV7Moving 4s ease-in-out infinite;
}

@keyframes splashV7Moving {
  0%,
  100% {
    transform: translateX(-100px);
  }
  50% {
    transform: translateX(100px);
  }
}
`;

export default function SplashScreenV7({
  brandName,
}: SplashScreenProps) {
  const activeBrandName = brandName || process.env.NEXT_PUBLIC_STORE_NAME || "Store";

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-primary text-primary-foreground select-none"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <style dangerouslySetInnerHTML={{ __html: SPLASH_V7_CSS }} />
      <span className="sr-only">Loading {activeBrandName}, please wait...</span>

      <div className="splash-v7-loader" aria-hidden="true">
        <div className="splash-v7-ball-box">
          <div className="splash-v7-ball" />
          <div className="splash-v7-ball splash-v7-moving" />
        </div>
      </div>

      {/* SVG Gooey Metaball Filter */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        version="1.1"
        className="absolute w-0 h-0 pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <filter id="splash-v7-goo">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 15 -5"
              result="goo"
            />
            <feBlend in="SourceGraphic" in2="goo" />
          </filter>
        </defs>
      </svg>
    </div>
  );
}
