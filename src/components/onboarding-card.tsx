"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/client/api";

interface Onboarding {
  dismissed: boolean;
  complete: boolean;
  steps: { id: string; label: string; done: boolean; href: string }[];
}

export function OnboardingCard() {
  const [data, setData] = useState<Onboarding | null>(null);

  useEffect(() => {
    apiFetch<Onboarding>("/api/onboarding")
      .then(setData)
      .catch(() => setData(null));
  }, []);

  if (!data || data.dismissed || data.complete) return null;

  const done = data.steps.filter((step) => step.done).length;

  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-start justify-between gap-3 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold">Setup</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {done} of {data.steps.length} steps complete
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => apiFetch<Onboarding>("/api/onboarding", { method: "PATCH", body: { dismissed: true } }).then(setData)}
        >
          Dismiss
        </Button>
      </div>
      <div className="px-5 pb-4">
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary" style={{ width: `${(done / data.steps.length) * 100}%` }} />
        </div>
      </div>
      <ol>
        {data.steps.map((step) => (
          <li key={step.id} className="border-t border-border/70">
            <Link href={step.href} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-muted/40">
              <span
                className={`flex size-5 items-center justify-center rounded-full border ${
                  step.done ? "border-primary bg-primary text-primary-foreground" : "border-border"
                }`}
              >
                {step.done ? <Check className="size-3" /> : null}
              </span>
              <span className={step.done ? "text-muted-foreground line-through" : ""}>{step.label}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
