"use client";

import type { SplashScreenProps } from "./SplashScreenRegistry";

const SPOTS = [
  { x: 50, y: 10, rot: 0, fill: "var(--primary)" },
  { x: 84, y: 30, rot: 60, fill: "var(--chart-1)" },
  { x: 84, y: 70, rot: 120, fill: "var(--chart-2)" },
  { x: 50, y: 90, rot: 180, fill: "var(--chart-3)" },
  { x: 16, y: 70, rot: 240, fill: "var(--chart-4)" },
  { x: 16, y: 30, rot: 300, fill: "var(--chart-5)" },
] as const;

const SPLASH_V8_CSS = `
.splash-v8-svg {
  height: calc(100px + 2vw);
  width: calc(100px + 2vw);
  overflow: visible;
}

.splash-v8-spin {
  transform-origin: 0px 0px;
  animation: splashV8StepSpin 1.2s steps(4, end) infinite;
}

.splash-v8-flip {
  transform-origin: 0px 0px;
  animation: splashV8FlipScale 2.4s cubic-bezier(0.785, 0.135, 0.15, 0.86) infinite,
             splashV8FlipColor 2.4s step-end infinite;
}

@keyframes splashV8StepSpin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(270deg);
  }
}

@keyframes splashV8FlipScale {
  0%, 8.333%, 50%, 58.333%, 100% {
    transform: scaleX(1);
  }
  4.166%, 54.166% {
    transform: scaleX(0.15);
  }
}

@keyframes splashV8FlipColor {
  0%, 54.166%, 100% {
    fill: var(--spot-fill);
  }
  4.166%, 50% {
    fill: var(--secondary);
  }
}
`;

export default function SplashScreenV8({ brandName }: SplashScreenProps) {
  const activeBrandName = brandName || process.env.NEXT_PUBLIC_STORE_NAME || "Store";

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-foreground select-none"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <style dangerouslySetInnerHTML={{ __html: SPLASH_V8_CSS }} />
      <span className="sr-only">Loading {activeBrandName}, please wait...</span>

      <svg
        width="100"
        height="100"
        viewBox="0 0 100 100"
        className="splash-v8-svg"
        aria-hidden="true"
      >
        {SPOTS.map((spot, index) => (
          <g key={index} transform={`translate(${spot.x}, ${spot.y}) rotate(${spot.rot})`}>
            <g
              className="splash-v8-flip"
              style={
                {
                  "--spot-fill": spot.fill,
                  animationDelay: `${index * 0.2}s`,
                } as React.CSSProperties
              }
            >
              <g className="splash-v8-spin">
                <path d="M4.75,8.54S7.67,6.66,9.79,1a3.39,3.39,0,0,0,.06-2.15C9.16-3.49,7-8.73,1.49-9.89c0,0-6.22-.19-8.07,1A16.09,16.09,0,0,0-10-4s-.29,5.74,1.46,8.8c0,0,4,5.1,7.15,5.1A16.71,16.71,0,0,0,4.75,8.54Z" />
                <path
                  d="M9.17-1.88A3.33,3.33,0,0,1,9.11.25C7,5.84,4.08,7.7,4.08,7.7A16.78,16.78,0,0,1-2,9c-2.42,0-5.32-3-6.54-4.36l.05.11s4,5.1,7.15,5.1A16.71,16.71,0,0,0,4.75,8.54S7.67,6.66,9.79,1a3.39,3.39,0,0,0,.06-2.15A14.43,14.43,0,0,0,6.18-7.42,14.79,14.79,0,0,1,9.17-1.88Z"
                  fill="var(--background)"
                  opacity="0.5"
                />
              </g>
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
