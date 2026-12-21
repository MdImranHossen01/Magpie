"use client";

import type { SplashScreenProps } from "./SplashScreenRegistry";

const SPLASH_V2_CSS = `
.splash-v2-overlay {
  height: 0px;
  padding: 0px;
  border: 130em solid var(--primary);
  position: fixed;
  left: 50%;
  top: 100%;
  display: block;
  box-sizing: content-box;
  overflow: hidden;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  animation:
    splashV2Puff 0.5s 1.8s cubic-bezier(0.55, 0.055, 0.675, 0.19) forwards,
    splashV2BorderRadius 0.2s 2.3s linear forwards;
  z-index: 1;
}

.splash-v2-orb {
  background: color-mix(in srgb, var(--secondary) 75%, var(--foreground));
  width: 56px;
  height: 56px;
  position: fixed;
  left: 50%;
  top: 50%;
  overflow: hidden;
  opacity: 0;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  z-index: 15;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.28);
  animation:
    splashV2Init 0.5s 0.2s cubic-bezier(0.55, 0.055, 0.675, 0.19) forwards,
    splashV2MoveDown 1s 0.8s cubic-bezier(0.6, -0.28, 0.735, 0.045) forwards,
    splashV2MoveUp 1s 1.8s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards,
    splashV2Materia 0.5s 2.7s cubic-bezier(0.86, 0, 0.07, 1) forwards,
    splashV2Hide 1.5s 3s ease forwards;
}

.splash-v2-topbar,
.splash-v2-content {
  opacity: 0;
  animation: splashV2MoveIn 1.2s 2.5s ease forwards;
}

@keyframes splashV2Init {
  0% {
    width: 0px;
    height: 0px;
    opacity: 0;
  }
  100% {
    width: 56px;
    height: 56px;
    opacity: 1;
  }
}

@keyframes splashV2Puff {
  0% {
    top: 100%;
    height: 0px;
    padding: 0px;
  }
  100% {
    top: 50%;
    height: 100%;
    padding: 0px 100%;
  }
}

@keyframes splashV2BorderRadius {
  0% {
    border-radius: 50%;
  }
  100% {
    border-radius: 0px;
  }
}

@keyframes splashV2MoveDown {
  0% {
    top: 50%;
  }
  50% {
    top: 40%;
  }
  100% {
    top: 100%;
  }
}

@keyframes splashV2MoveUp {
  0% {
    background: color-mix(in srgb, var(--secondary) 75%, var(--foreground));
    top: 100%;
  }
  50% {
    top: 40%;
  }
  100% {
    top: 50%;
    background: var(--primary);
  }
}

@keyframes splashV2Materia {
  0% {
    background: var(--primary);
  }
  50% {
    background: var(--primary);
    top: 32px;
  }
  100% {
    background: color-mix(in srgb, var(--secondary) 75%, var(--foreground));
    width: 100%;
    height: 64px;
    border-radius: 0px;
    top: 32px;
  }
}

@keyframes splashV2MoveIn {
  0% {
    opacity: 0;
    transform: translateY(10px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes splashV2Hide {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
`;

export default function SplashScreenV2({
  brandName,
}: SplashScreenProps) {
  const activeBrandName = brandName || process.env.NEXT_PUBLIC_STORE_NAME || "Store";

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-secondary text-secondary-foreground select-none antialiased"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <style dangerouslySetInnerHTML={{ __html: SPLASH_V2_CSS }} />
      <span className="sr-only">Loading {activeBrandName}, please wait...</span>

      {/* Expanding Circular Splash Wave */}
      <span className="splash-v2-overlay" aria-hidden="true" />

      {/* Bouncing Material Orb -> Expanding Header Bar */}
      <span className="splash-v2-orb" aria-hidden="true" />

      {/* Top Bar Revealed After Materia Morph */}
      <div className="splash-v2-topbar fixed top-0 inset-x-0 h-16 bg-secondary/95 border-b border-secondary-foreground/15 z-20 flex items-center justify-center px-4">
        <span className="text-xs font-bold tracking-[0.25em] uppercase text-secondary-foreground font-logo">
          {activeBrandName}
        </span>
      </div>

      {/* Pure Minimal Welcome Text (Exact CodePen style) */}
      <div className="splash-v2-content relative z-10 flex flex-col items-center text-center px-6 max-w-xl">
        <p className="text-base sm:text-lg font-medium tracking-[0.2em] uppercase text-primary-foreground/85 mb-2">
          Welcome to
        </p>

        <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-wider text-primary-foreground drop-shadow-md font-logo">
          {activeBrandName}
        </h1>
      </div>
    </div>
  );
}
