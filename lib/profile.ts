import { supabase } from "@/lib/supabase";

export type Theme = "soft" | "noir" | "navy" | "beige" | "pink" | "dark";

const THEME_KEYS: Theme[] = ["soft", "noir", "navy", "beige", "pink", "dark"];

function fixTheme(t: unknown): Theme {
  if (t === "mono") return "noir";
  return THEME_KEYS.includes(t as Theme) ? (t as Theme) : "soft";
}
export type Profile = {
  nickname: string | null;
  theme: Theme;
  palette: number;
  avatar_url: string | null;
  list_view: "card" | "list";
  allow_invites: boolean;
};

export const DEFAULT_PROFILE: Profile = {
  nickname: null,
  theme: "soft",
  palette: 1,
  avatar_url: null,
  list_view: "card",
  allow_invites: true,
};

const CACHE_KEY = "ss-profile";

export function readCachedProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const q = { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
    return { ...q, theme: fixTheme(q.theme) };
  } catch {
    return null;
  }
}

export function applyProfile(p: Profile) {
  document.body.dataset.theme = p.theme;
  document.body.dataset.pal = String(p.palette);
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(p));
  } catch {}
  window.dispatchEvent(new CustomEvent("profile-changed", { detail: p }));
}

export function clearProfileCache() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {}
  delete document.body.dataset.theme;
  delete document.body.dataset.pal;
}

export async function loadProfile(uid: string): Promise<Profile> {
  const { data } = await supabase
    .from("profiles")
    .select("nickname, theme, palette, avatar_url, list_view, allow_invites")
    .eq("user_id", uid)
    .maybeSingle();
  const q = { ...DEFAULT_PROFILE, ...(data ?? {}) } as Profile;
  return { ...q, theme: fixTheme(q.theme) };
}

export async function saveProfile(
  uid: string,
  current: Profile,
  patch: Partial<Profile>
): Promise<{ profile: Profile; error: string | null }> {
  const next = { ...current, ...patch };
  const { error } = await supabase
    .from("profiles")
    .upsert(
      { user_id: uid, ...next, updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    );
  if (error) return { profile: current, error: error.message };
  applyProfile(next);
  return { profile: next, error: null };
}
