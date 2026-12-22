"use client";

import { useCallback, useSyncExternalStore } from "react";
import { AppData, EMPTY_DATA } from "./cycle";

const KEY = "cycle-tracker:v1";
const listeners = new Set<() => void>();
let cache: { raw: string | null; data: AppData } | null = null;

function read(): AppData {
  const raw = localStorage.getItem(KEY);
  if (cache && cache.raw === raw) return cache.data;
  let data = EMPTY_DATA;
  try {
    if (raw) data = JSON.parse(raw) as AppData;
  } catch {
    data = EMPTY_DATA;
  }
  cache = { raw, data };
  return data;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function writeData(data: AppData) {
  localStorage.setItem(KEY, JSON.stringify(data));
  listeners.forEach((l) => l());
}

/** Returns null while rendering on the server, so nothing date-based is prerendered. */
export function useAppData(): [AppData | null, (fn: (d: AppData) => AppData) => void] {
  const data = useSyncExternalStore(subscribe, read, () => null);
  const update = useCallback((fn: (d: AppData) => AppData) => {
    writeData(fn(read()));
  }, []);
  return [data, update];
}

export type ThemeChoice = "system" | "light" | "dark";
const THEME_KEY = "cycle-tracker:theme";
const themeListeners = new Set<() => void>();

export function applyTheme(choice: ThemeChoice) {
  const dark =
    choice === "dark" ||
    (choice === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function useTheme(): [ThemeChoice, (t: ThemeChoice) => void] {
  const theme = useSyncExternalStore(
    (cb) => {
      themeListeners.add(cb);
      return () => themeListeners.delete(cb);
    },
    () => (localStorage.getItem(THEME_KEY) as ThemeChoice) || "system",
    () => "system" as ThemeChoice,
  );
  const set = useCallback((t: ThemeChoice) => {
    localStorage.setItem(THEME_KEY, t);
    applyTheme(t);
    themeListeners.forEach((l) => l());
  }, []);
  return [theme, set];
}

/** Inline script that runs before paint so dark mode doesn't flash. */
export const themeBootScript = `(function(){try{var t=localStorage.getItem('${THEME_KEY}')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark')}catch(e){}})()`;
