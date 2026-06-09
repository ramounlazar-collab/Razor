"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { refreshQuotes } from "@/app/actions";

export function RefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);

  function onClick() {
    setBusy(true);
    startTransition(async () => {
      await refreshQuotes();
      router.refresh();
      setBusy(false);
    });
  }

  return (
    <button onClick={onClick} disabled={pending || busy}>
      {pending || busy ? "Refreshing…" : "Refresh quotes"}
    </button>
  );
}
