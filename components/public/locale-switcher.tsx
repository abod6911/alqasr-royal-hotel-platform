"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { useFeatureFlag } from "@/lib/feature-flags/client";
import type { Locale } from "@/lib/i18n/config";
import { Button } from "@/components/ui/button";

export function LocaleSwitcher({ currentLocale }: { currentLocale: Locale }) {
  const router = useRouter();
  const enabled = useFeatureFlag("enable_multilingual_switcher");

  if (!enabled) {
    return null;
  }

  const nextLocale: Locale = currentLocale === "ar" ? "en" : "ar";

  function handleToggle() {
    document.cookie = `hotel_locale=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    router.refresh();
  }

  return (
    <Button variant="outline" size="sm" onClick={handleToggle}>
      <Languages className="h-4 w-4" />
      {nextLocale === "en" ? "English" : "العربية"}
    </Button>
  );
}
