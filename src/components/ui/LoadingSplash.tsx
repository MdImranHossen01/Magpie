"use client";

import { getSplashScreenComponent } from "@/components/templates/splash-screens/SplashScreenRegistry";

export default function LoadingSplash({
  logoUrl,
  brandName,
  version,
}: {
  logoUrl?: string;
  brandName?: string;
  version?: string;
}) {
  const SplashComponent = getSplashScreenComponent(version);
  return <SplashComponent logoUrl={logoUrl} brandName={brandName} />;
}
