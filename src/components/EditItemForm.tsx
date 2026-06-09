"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateWatchlistItem } from "@/app/actions";
import type { WatchlistItem } from "@/db/schema";

export function EditItemForm({ item }: { item: WatchlistItem }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await updateWatchlistItem(fd);
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button className="secondary" onClick={() => setOpen(true)}>
        Edit details
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="card">
      <input type="hidden" name="id" value={item.id} />
      <div className="row">
        <div className="field">
          <label>Company name</label>
          <input name="companyName" defaultValue={item.companyName ?? ""} />
        </div>
        <div className="field">
          <label>Exchange</label>
          <select name="exchange" defaultValue={item.exchange}>
            <option value="ASX">ASX</option>
            <option value="NYSE">NYSE</option>
            <option value="NASDAQ">NASDAQ</option>
          </select>
        </div>
        <div className="field">
          <label>Currency</label>
          <select name="currency" defaultValue={item.currency}>
            <option value="AUD">AUD</option>
            <option value="USD">USD</option>
          </select>
        </div>
      </div>
      <div className="row">
        <div className="field">
          <label>Rating</label>
          <select name="rating" defaultValue={item.rating ?? ""}>
            <option value="">— none —</option>
            <option value="BUY">BUY</option>
            <option value="HOLD">HOLD</option>
            <option value="SELL">SELL</option>
          </select>
        </div>
        <div className="field">
          <label>Price target</label>
          <input name="priceTarget" type="number" step="any" defaultValue={item.priceTarget ?? ""} />
        </div>
        <div className="field">
          <label>PT currency</label>
          <select name="ptCurrency" defaultValue={item.ptCurrency ?? "AUD"}>
            <option value="AUD">AUD</option>
            <option value="USD">USD</option>
          </select>
        </div>
      </div>
      <div className="row">
        <div className="field">
          <label>Date added</label>
          <input name="dateAdded" type="date" defaultValue={item.dateAdded} />
        </div>
        <div className="field">
          <label>Price at add (native)</label>
          <input name="priceAtAdd" type="number" step="any" defaultValue={item.priceAtAdd ?? ""} />
        </div>
        <div className="field">
          <label>Inline note</label>
          <input name="notes" defaultValue={item.notes ?? ""} />
        </div>
      </div>
      <div className="toolbar">
        <button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="button" className="secondary" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
