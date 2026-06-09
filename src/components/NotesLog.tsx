"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addNote, deleteNote } from "@/app/actions";
import type { Note } from "@/db/schema";

export function NotesLog({ watchlistItemId, notes }: { watchlistItemId: number; notes: Note[] }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await addNote(fd);
      formRef.current?.reset();
      router.refresh();
    });
  }

  function onDelete(id: number) {
    const fd = new FormData();
    fd.set("id", String(id));
    fd.set("watchlistItemId", String(watchlistItemId));
    startTransition(async () => {
      await deleteNote(fd);
      router.refresh();
    });
  }

  return (
    <div>
      <form ref={formRef} onSubmit={onSubmit} className="card">
        <input type="hidden" name="watchlistItemId" value={watchlistItemId} />
        <div className="field">
          <label>New log entry</label>
          <textarea name="body" rows={3} placeholder="Research note…" required />
        </div>
        <button type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add note"}
        </button>
      </form>

      {notes.length === 0 ? (
        <p className="notice">No notes yet.</p>
      ) : (
        notes.map((n) => (
          <div className="note-entry" key={n.id}>
            <div className="ts">{new Date(n.date).toLocaleString("en-AU")}</div>
            <div style={{ whiteSpace: "pre-wrap" }}>{n.body}</div>
            <button className="danger" style={{ marginTop: "0.25rem" }} onClick={() => onDelete(n.id)}>
              Delete
            </button>
          </div>
        ))
      )}
    </div>
  );
}
