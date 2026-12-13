import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type Theme = "navy" | "beige" | "retro" | "pop" | "ember" | "cream" | "dark";

const THEME_KEYS: Theme[] = ["navy", "beige", "retro", "pop", "ember", "cream", "dark"];

function fixTheme(t: unknown): Theme {
  if (t === "cream") return "ember";
  return THEME_KEYS.includes(t as Theme) ? (t as Theme) : "navy";
}

export type Prefs = {
  cud: boolean;
  size: 100 | 110 | 120 | 130;
  marks: "bar" | "pict";
  icon: "light" | "solid";
};

export const DEFAULT_PREFS: Prefs = { cud: false, size: 100, marks: "bar", icon: "light" };

function fixPrefs(p: unknown): Prefs {
  const o = (p && typeof p === "object" ? p : {}) as Partial<Prefs>;
  const size = [100, 110, 120, 130].includes(Number(o.size)) ? (Number(o.size) as Prefs["size"]) : 100;
  return {
    cud: o.cud === true,
    size,
    marks: o.marks === "pict" ? "pict" : "bar",
    icon: o.icon === "solid" ? "solid" : "light",
  };
}

export type Profile = {
  nickname: string | null;
  theme: Theme;
  palette: number;
  avatar_url: string | null;
  list_view: "card" | "list";
  allow_invites: boolean;
  prefs: Prefs;
};

export const DEFAULT_PROFILE: Profile = {
  nickname: null,
  theme: "navy",
  palette: 4,
  avatar_url: null,
  list_view: "card",
  allow_invites: true,
  prefs: DEFAULT_PREFS,
};

const CACHE_KEY = "ss-profile";

function normalize(raw: unknown): Profile {
  const q = { ...DEFAULT_PROFILE, ...((raw as object) ?? {}) } as Profile;
  return { ...q, theme: fixTheme(q.theme), prefs: fixPrefs(q.prefs) };
}

export function readCachedProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return normalize(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function setBodyLook(p: Profile) {
  const b = document.body;
  b.dataset.theme = p.theme;
  b.dataset.pal = String(p.palette);
  b.dataset.cud = p.prefs.cud ? "1" : "0";
  b.dataset.size = String(p.prefs.cud ? Math.max(110, p.prefs.size) : p.prefs.size);
  b.dataset.marks = p.prefs.marks;
  b.dataset.icon = p.prefs.icon;
}

export function applyProfile(p: Profile) {
  setBodyLook(p);
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(p));
  } catch {}
  window.dispatchEvent(new CustomEvent("profile-changed", { detail: p }));
}

export function clearProfileCache() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {}
  const b = document.body;
  delete b.dataset.theme;
  delete b.dataset.pal;
  delete b.dataset.cud;
  delete b.dataset.size;
  delete b.dataset.marks;
  delete b.dataset.icon;
}

export function usePrefs(): Prefs {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  useEffect(() => {
    const c = readCachedProfile();
    if (c) setPrefs(c.prefs);
    const on = (e: Event) => setPrefs((e as CustomEvent<Profile>).detail.prefs);
    window.addEventListener("profile-changed", on);
    return () => window.removeEventListener("profile-changed", on);
  }, []);
  return prefs;
}

export async function loadProfile(uid: string): Promise<Profile> {
  let res = await supabase
    .from("profiles")
    .select("nickname, theme, palette, avatar_url, list_view, allow_invites, prefs")
    .eq("user_id", uid)
    .maybeSingle();
  if (res.error) {
    res = await supabase
      .from("profiles")
      .select("nickname, theme, palette, avatar_url, list_view, allow_invites")
      .eq("user_id", uid)
      .maybeSingle();
    const cached = readCachedProfile();
    const base = normalize(res.data);
    if (cached) base.prefs = cached.prefs;
    return base;
  }
  return normalize(res.data);
}

export async function saveProfile(
  uid: string,
  current: Profile,
  patch: Partial<Profile>
): Promise<{ profile: Profile; error: string | null }> {
  const next = { ...current, ...patch };
  const row = { user_id: uid, ...next, updated_at: new Date().toISOString() };
  let { error } = await supabase.from("profiles").upsert(row, { onConflict: "user_id" });
  if (error && /prefs/i.test(error.message)) {
    const { prefs, ...rest } = row;
    void prefs;
    const retry = await supabase.from("profiles").upsert(rest, { onConflict: "user_id" });
    error = retry.error;
  }
  if (error) return { profile: current, error: error.message };
  applyProfile(next);
  return { profile: next, error: null };
}
