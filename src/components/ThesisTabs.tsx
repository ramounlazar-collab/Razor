"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveThesis } from "@/app/actions";
import type { Thesis } from "@/db/schema";

const TABS: Array<{ key: keyof Thesis; label: string }> = [
  { key: "bullCase", label: "Bull" },
  { key: "baseCase", label: "Base" },
  { key: "bearCase", label: "Bear" },
  { key: "keyCatalysts", label: "Catalysts" },
  { key: "keyRisks", label: "Risks" },
];

export function ThesisTabs({
  watchlistItemId,
  latest,
  historyCount,
}: {
  watchlistItemId: number;
  latest: Thesis | null;
  historyCount: number;
}) {
  const [active, setActive] = useState<keyof Thesis>("bullCase");
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await saveThesis(fd);
      setEditing(false);
      router.refresh();
    });
  }

  if (editing) {
    return (
      <form onSubmit={onSubmit} className="card">
        <input type="hidden" name="watchlistItemId" value={watchlistItemId} />
        <p className="notice">Saving creates a new thesis revision — prior versions are retained.</p>
        {TABS.map((t) => (
          <div className="field" key={String(t.key)}>
            <label>{t.label}</label>
            <textarea name={String(t.key)} rows={3} defaultValue={(latest?.[t.key] as string) ?? ""} />
          </div>
        ))}
        <div className="toolbar">
          <button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save revision"}
          </button>
          <button type="button" className="secondary" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  const value = latest ? (latest[active] as string | null) : null;
  return (
    <div>
      <div className="tabs">
        {TABS.map((t) => (
          <button key={String(t.key)} className={active === t.key ? "active" : ""} onClick={() => setActive(t.key)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="card" style={{ whiteSpace: "pre-wrap", minHeight: 80 }}>
        {value ? value : <span className="unavailable">No {TABS.find((t) => t.key === active)?.label} content yet.</span>}
      </div>
      <div className="toolbar">
        <button onClick={() => setEditing(true)}>Edit thesis</button>
        <span className="timestamp">
          {latest ? `Last updated ${new Date(latest.updatedAt).toLocaleString("en-AU")} · ${historyCount} revision(s)` : "No thesis recorded yet."}
        </span>
      </div>
    </div>
  );
}
