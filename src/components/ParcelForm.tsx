"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addParcel } from "@/app/actions";

export function ParcelForm() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await addParcel(fd);
      formRef.current?.reset();
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button className="secondary" onClick={() => setOpen(true)}>
        + Add parcel
      </button>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="card">
      <div className="row">
        <div className="field">
          <label>Ticker (FMP)</label>
          <input name="ticker" placeholder="e.g. JHX.AX" required />
        </div>
        <div className="field">
          <label>Units</label>
          <input name="units" type="number" step="any" placeholder="e.g. 1000" required />
        </div>
        <div className="field">
          <label>Acquisition date</label>
          <input name="acquisitionDate" type="date" required />
        </div>
        <div className="field">
          <label>Cost base (AUD, incl. brokerage)</label>
          <input name="costBaseAud" type="number" step="any" required />
        </div>
      </div>
      <div className="field">
        <label>Notes (optional)</label>
        <input name="notes" />
      </div>
      <div className="toolbar">
        <button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save parcel"}
        </button>
        <button type="button" className="secondary" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
