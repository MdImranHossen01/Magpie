"use client";

import type { SplashScreenProps } from "./SplashScreenRegistry";

const SPLASH_V6_CSS = `
.splash-v6-dot {
  display: inline-block;
  width: 25px;
  height: 25px;
  border-radius: 100%;
  margin: 0 10px;
  animation: splashV6Bounce 1.6s infinite ease-in-out;
}

.splash-v6-dot-1 {
  background-color: var(--primary);
  animation-delay: 0s;
}

.splash-v6-dot-2 {
  background-color: var(--chart-2, var(--secondary));
  animation-delay: 0.3s;
}

.splash-v6-dot-3 {
  background-color: var(--chart-3, var(--primary));
  animation-delay: 0.6s;
}

.splash-v6-dot-4 {
  background-color: var(--chart-4, var(--secondary));
  animation-delay: 0.9s;
}

@keyframes splashV6Bounce {
  0%,
  20%,
  55%,
  80%,
  100% {
    transform: translate3d(0, 0, 0);
  }
  40%,
  45% {
    transform: translate3d(0, -30px, 0);
  }
  70% {
    transform: translate3d(0, -15px, 0);
  }
  90% {
    transform: translate3d(0, -4px, 0);
  }
}
`;

export default function SplashScreenV6({
  brandName,
}: SplashScreenProps) {
  const activeBrandName = brandName || process.env.NEXT_PUBLIC_STORE_NAME || "Store";

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-foreground text-background select-none font-sans"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <style dangerouslySetInnerHTML={{ __html: SPLASH_V6_CSS }} />
      <span className="sr-only">Loading {activeBrandName}, please wait...</span>

      <div className="flex flex-col items-center justify-center text-center px-6">
        {/* 4 Bouncing Dots */}
        <div className="flex items-center justify-center mb-6" aria-hidden="true">
          <span className="splash-v6-dot splash-v6-dot-1" />
          <span className="splash-v6-dot splash-v6-dot-2" />
          <span className="splash-v6-dot splash-v6-dot-3" />
          <span className="splash-v6-dot splash-v6-dot-4" />
        </div>

        {/* Bold Brand + Light Startup Text */}
        <h4 className="text-lg sm:text-xl font-light tracking-wide text-background/90">
          <span className="font-bold text-background font-logo mr-2">
            {activeBrandName}
          </span>
          <span>is starting...</span>
        </h4>
      </div>
    </div>
  );
}
