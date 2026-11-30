"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { LabBundle } from "@/lib/specimens";
import { nextStepFor } from "@/lib/errors";
import { Ecg } from "./bits";
import { ExhumeForm } from "./ExhumeForm";
import { Lab } from "./Lab";

export function ExhumeClient() {
  const repo = useSearchParams().get("repo") ?? "";
  const [bundle, setBundle] = useState<LabBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rawError, setRawError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!repo) return;
    let alive = true;
    setBundle(null);
    setError(null);
    setRawError(null);
    setElapsed(0);
    const ticker = setInterval(() => setElapsed((s) => s + 1), 1000);
    fetch(`/api/resurrect?repo=${encodeURIComponent(repo)}`)
      .then(async (r) => {
        const j = await r.json();
        if (!alive) return;
        if (!r.ok) {
          setRawError(j.error ?? null);
          setError(nextStepFor(r.status));
        } else {
          setBundle(j);
        }
      })
      .catch((e) => {
        if (alive) setError(nextStepFor(0));
      })
      .finally(() => clearInterval(ticker));
    return () => {
      alive = false;
      clearInterval(ticker);
    };
  }, [repo]);

  if (!repo) {
    return (
      <div className="loading">
        <p>Which corpse shall we exhume?</p>
        <div style={{ display: "inline-block", textAlign: "left" }}>
          <ExhumeForm />
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="loading">
        <Ecg alive={false} />
        <div className="err" style={{ fontSize: 16 }}>
          ☠ {error}
        </div>
        {rawError ? (
          <small style={{ color: "var(--bone)", opacity: 0.5 }}>{rawError}</small>
        ) : null}
        <p style={{ marginTop: 24 }}>
          Try another repo, or open a <Link href="/#specimens">verified specimen</Link>.
        </p>
        <div style={{ display: "inline-block", textAlign: "left", marginTop: 12 }}>
          <ExhumeForm />
        </div>
      </div>
    );
  }
  if (!bundle) {
    return (
      <div className="loading">
        <Ecg alive={false} />
        <div>
          Fetching github.com/{repo} and checking every dependency against the npm registry… ({elapsed}s)
        </div>
      </div>
    );
  }
  return <Lab bundle={bundle} />;
}
