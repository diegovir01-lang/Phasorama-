"use client";

import { useSyncExternalStore } from "react";
import { apply, EMPTY_PROGRESS, parseProgress, questionKey, type Progress, type ProgressEvent } from "@/lib/learn/progress";

/**
 * The learner's progress, kept in this browser (ADR-030). One key in localStorage, read once and cached; every
 * change goes through `record`, which applies a pure event (lib/learn/progress.ts) and tells every subscribed
 * component. Another tab's changes arrive through the storage event. On the server, and before hydration,
 * everyone sees EMPTY_PROGRESS, so the HTML is the same for all and nothing flickers into a wrong state.
 *
 * The events are the same ones a database would store: syncing them to the account later changes this file
 * only.
 */
export const STORAGE_KEY = "phasorama.progress.v1";

let cache: Progress | null = null;
const listeners = new Set<() => void>();
/** Questions answered since this page was loaded, as questionKey gives them: not restored from storage. */
const answeredNow = new Set<string>();

function read(): Progress {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    cache = raw ? parseProgress(JSON.parse(raw)) : EMPTY_PROGRESS;
  } catch {
    cache = EMPTY_PROGRESS;
  }
  return cache;
}

function notify() {
  for (const listener of listeners) listener();
}

/** The time of an event, in ms since 1970. Called from event handlers and effects, never during render. */
export const timestamp = (): number => Date.now();

/** Applies one event and saves it. A browser that refuses storage still gets the change for this visit. */
export function record(event: ProgressEvent): void {
  if (event.type === "answer") answeredNow.add(questionKey(event.unit, event.question));
  const before = read();
  const after = apply(before, event);
  if (after === before) return;
  cache = after;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(after));
  } catch {
    // Private mode or a full quota: keep the progress in memory.
  }
  notify();
}

/**
 * Whether the learner answered this question on this visit, as opposed to on an earlier one: lets a component
 * announce what an answer just changed, and stay quiet about what a reload restores. Always false on the server.
 */
export const answeredThisVisit = (key: string): boolean => answeredNow.has(key);

/** Forgets everything (the progress page's reset button). */
export function clearAll(): void {
  cache = EMPTY_PROGRESS;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing stored, nothing to remove.
  }
  notify();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY && e.key !== null) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const serverSnapshot = () => EMPTY_PROGRESS;

/** The current progress; EMPTY_PROGRESS on the server and during hydration. */
export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, read, serverSnapshot);
}

/** False on the server and during hydration: lets a component wait before showing per-learner state. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
const noopSubscribe = () => () => undefined;
