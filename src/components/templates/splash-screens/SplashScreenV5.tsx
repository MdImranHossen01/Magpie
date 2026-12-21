"use client";

import { useEffect, useRef } from "react";
import type { SplashScreenProps } from "./SplashScreenRegistry";

export default function SplashScreenV5({
  brandName,
}: SplashScreenProps) {
  const activeBrandName = brandName || process.env.NEXT_PUBLIC_STORE_NAME || "Store";
  const outerRef = useRef<SVGCircleElement | null>(null);
  const innerRef = useRef<SVGCircleElement | null>(null);

  useEffect(() => {
    let rafId = 0;

    const getDims = () => {
      const w = typeof window !== "undefined" ? window.innerWidth : 1200;
      const h = typeof window !== "undefined" ? window.innerHeight : 800;
      return {
        cx: w / 2,
        cy: h / 2,
        maxRadius: Math.max(w, h) * 0.8,
      };
    };

    let { cx, cy, maxRadius } = getDims();
    let outerR = 50;
    let innerR = 5;

    const getExponentialStep = (val: number) => {
      const minRad = 10;
      const maxRad = Math.max(maxRadius, 300);
      const minv = Math.log(minRad);
      const maxv = Math.log(maxRad);
      const scale = (maxv - minv) / (maxRad - minRad);
      return Math.exp(minv + scale * (val - minRad) * 0.1);
    };

    const handleResize = () => {
      const dims = getDims();
      cx = dims.cx;
      cy = dims.cy;
      maxRadius = dims.maxRadius;
    };

    window.addEventListener("resize", handleResize);

    const tick = () => {
      const outerEl = outerRef.current;
      const innerEl = innerRef.current;

      if (outerEl && innerEl) {
        outerEl.setAttribute("cx", String(cx));
        outerEl.setAttribute("cy", String(cy));
        outerEl.setAttribute("r", String(outerR));

        innerEl.setAttribute("cx", String(cx + 25));
        innerEl.setAttribute("cy", String(cy - 25));

        if (outerR <= maxRadius) {
          innerEl.setAttribute("r", "0");
          outerR += getExponentialStep(outerR);
        } else if (innerR < maxRadius) {
          innerEl.setAttribute("r", String(innerR));
          innerR += getExponentialStep(innerR);
        } else {
          outerR = 50;
          innerR = 5;
          innerEl.setAttribute("r", "0");
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[9999] overflow-hidden bg-background select-none"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading {activeBrandName}, please wait...</span>

      {/* Pure Fullscreen SVG Eclipse Circle Expand Animation (Exact CodePen style) */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <circle ref={outerRef} cx="50%" cy="50%" r="50" fill="var(--primary)" />
        <circle
          ref={innerRef}
          cx="50%"
          cy="50%"
          r="0"
          fill="var(--background)"
          stroke="var(--background)"
        />
      </svg>
    </div>
  );
}
