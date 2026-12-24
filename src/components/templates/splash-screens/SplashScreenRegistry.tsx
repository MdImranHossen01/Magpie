"use client";

import type { ComponentType } from "react";
import SplashScreenV1 from "./SplashScreenV1";
import SplashScreenV2 from "./SplashScreenV2";
import SplashScreenV3 from "./SplashScreenV3";
import SplashScreenV4 from "./SplashScreenV4";
import SplashScreenV5 from "./SplashScreenV5";
import SplashScreenV6 from "./SplashScreenV6";
import SplashScreenV7 from "./SplashScreenV7";
import SplashScreenV8 from "./SplashScreenV8";
import SplashScreenV9 from "./SplashScreenV9";

export interface SplashScreenProps {
  logoUrl?: string;
  brandName?: string;
}

export const SPLASH_SCREEN_VERSIONS = [
  { id: "v1", label: "Version V1 (Orbital Rings)" },
  { id: "v2", label: "Version V2 (Material Puff)" },
  { id: "v3", label: "Version V3 (Line Expand)" },
  { id: "v4", label: "Version V4 (Curtain Wave)" },
  { id: "v5", label: "Version V5 (Eclipse Expand)" },
  { id: "v6", label: "Version V6 (Bouncing Dots)" },
  { id: "v7", label: "Version V7 (Gooey Ball)" },
  { id: "v8", label: "Version V8 (Flipping Petals)" },
  { id: "v9", label: "Version V9 (Logo Pulse)" },
] as const;

export type SplashScreenVersion = (typeof SPLASH_SCREEN_VERSIONS)[number]["id"];

export const SPLASH_SCREEN_REGISTRY: Record<string, ComponentType<SplashScreenProps>> = {
  v1: SplashScreenV1,
  v2: SplashScreenV2,
  v3: SplashScreenV3,
  v4: SplashScreenV4,
  v5: SplashScreenV5,
  v6: SplashScreenV6,
  v7: SplashScreenV7,
  v8: SplashScreenV8,
  v9: SplashScreenV9,
};

export function getSplashScreenComponent(version?: string): ComponentType<SplashScreenProps> {
  if (version && SPLASH_SCREEN_REGISTRY[version]) {
    return SPLASH_SCREEN_REGISTRY[version];
  }
  return SplashScreenV1;
}
