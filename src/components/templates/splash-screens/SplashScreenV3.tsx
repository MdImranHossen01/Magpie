"use client";

import Image from "next/image";
import type { SplashScreenProps } from "./SplashScreenRegistry";

const SPLASH_V3_CSS = `
.splash-v3-wrapper {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: var(--primary);
  z-index: 20;
  pointer-events: none;
  animation: splashV3FadeOut 0.5s 2.4s ease forwards;
}

.splash-v3-loader {
  position: fixed;
  top: calc(50% - 2.5px);
  left: calc(50% - min(200px, 40vw));
  height: 5px;
  width: 0px;
  background-color: var(--background);
  border-radius: 6px;
  z-index: 30;
  pointer-events: none;
  animation:
    splashV3Progress 1.3s 0.05s linear forwards,
    splashV3FullWidth 0.45s 1.35s ease-in-out forwards,
    splashV3FullHeight 0.45s 1.82s ease-in-out forwards,
    splashV3FadeOut 0.5s 2.4s ease forwards;
}

@keyframes splashV3Progress {
  0% {
    width: 0px;
  }
  100% {
    width: min(400px, 80vw);
  }
}

@keyframes splashV3FullWidth {
  0% {
    left: calc(50% - min(200px, 40vw));
    width: min(400px, 80vw);
    border-radius: 6px;
  }
  100% {
    left: 0px;
    width: 100vw;
    border-radius: 0px;
  }
}

@keyframes splashV3FullHeight {
  0% {
    top: calc(50% - 2.5px);
    height: 5px;
  }
  100% {
    top: 0px;
    height: 100vh;
  }
}

@keyframes splashV3FadeOut {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    visibility: hidden;
  }
}
`;

export default function SplashScreenV3({
  logoUrl,
  brandName,
}: SplashScreenProps) {
  const activeBrandName = brandName || process.env.NEXT_PUBLIC_STORE_NAME || "Store";

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-background text-foreground select-none"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <style dangerouslySetInnerHTML={{ __html: SPLASH_V3_CSS }} />
      <span className="sr-only">Loading {activeBrandName}, please wait...</span>

      {/* Underlying Clean Brand Logo (Revealed when overlay & loader fade out) */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6">
        <div className="relative w-48 h-20 sm:w-64 sm:h-24">
          <Image
            src={logoUrl || "/logo.webp"}
            alt={activeBrandName}
            fill
            sizes="256px"
            className="object-contain"
            priority
          />
        </div>
      </div>

      {/* Blue/Primary Fullscreen Wrapper + Left-to-Right Expanding Line */}
      <div className="splash-v3-wrapper" aria-hidden="true" />
      <div className="splash-v3-loader" aria-hidden="true" />
    </div>
  );
}
