"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveEarningsOverride } from "@/app/actions";

export function EarningsOverrideForm({ tickers }: { tickers: string[] }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await saveEarningsOverride(fd);
      formRef.current?.reset();
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button className="secondary" onClick={() => setOpen(true)}>
        + Add / update manual override
      </button>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="card">
      <p className="notice">A manual override wins over FMP for that ticker.</p>
      <div className="row">
        <div className="field">
          <label>Ticker</label>
          <input name="ticker" list="ticker-list" placeholder="e.g. JHX.AX" required />
          <datalist id="ticker-list">
            {tickers.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label>Next report date</label>
          <input name="nextReportDate" type="date" required />
        </div>
        <div className="field">
          <label>Period label</label>
          <input name="periodLabel" placeholder="e.g. FY25 Full Year" />
        </div>
      </div>
      <div className="toolbar">
        <button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save override"}
        </button>
        <button type="button" className="secondary" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
