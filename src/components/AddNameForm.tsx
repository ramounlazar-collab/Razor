"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addWatchlistItem } from "@/app/actions";

export function AddNameForm() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await addWatchlistItem(fd);
      formRef.current?.reset();
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="secondary">
        + Add name
      </button>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="card" style={{ width: "100%" }}>
      <div className="row">
        <div className="field">
          <label>Ticker (FMP)</label>
          <input name="ticker" placeholder="e.g. JHX.AX or MAS" required />
        </div>
        <div className="field">
          <label>Company name</label>
          <input name="companyName" placeholder="optional" />
        </div>
        <div className="field">
          <label>Exchange</label>
          <select name="exchange" defaultValue="ASX">
            <option value="ASX">ASX</option>
            <option value="NYSE">NYSE</option>
            <option value="NASDAQ">NASDAQ</option>
          </select>
        </div>
        <div className="field">
          <label>Currency</label>
          <select name="currency" defaultValue="AUD">
            <option value="AUD">AUD</option>
            <option value="USD">USD</option>
          </select>
        </div>
      </div>
      <div className="row">
        <div className="field">
          <label>Rating</label>
          <select name="rating" defaultValue="">
            <option value="">— none —</option>
            <option value="BUY">BUY</option>
            <option value="HOLD">HOLD</option>
            <option value="SELL">SELL</option>
          </select>
        </div>
        <div className="field">
          <label>Price target</label>
          <input name="priceTarget" type="number" step="any" placeholder="optional" />
        </div>
        <div className="field">
          <label>PT currency</label>
          <select name="ptCurrency" defaultValue="AUD">
            <option value="AUD">AUD</option>
            <option value="USD">USD</option>
          </select>
        </div>
        <div className="field">
          <label>Date added</label>
          <input name="dateAdded" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
        </div>
      </div>
      <div className="field">
        <label>Note (optional)</label>
        <input name="notes" placeholder="short inline note" />
      </div>
      <p className="notice">
        Live price at add time is captured automatically from FMP when available (used as the since-added basis).
      </p>
      <div className="toolbar">
        <button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save name"}
        </button>
        <button type="button" className="secondary" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
