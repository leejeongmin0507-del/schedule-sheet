"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Logo from "@/components/Logo";
import {
  applyProfile,
  loadProfile,
  readCachedProfile,
  DEFAULT_PROFILE,
  type Profile,
} from "@/lib/profile";

const TABS = [
  { href: "/sheets", label: "Sheets", match: ["/sheets", "/join"] },
  { href: "/personal", label: "Personal", match: ["/personal"] },
  { href: "/settings", label: "Settings", match: ["/settings"] },
];

export function Avatar({
  profile,
  name,
  size = 36,
}: {
  profile: Profile;
  name: string;
  size?: number;
}) {
  if (profile.avatar_url)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={profile.avatar_url}
        alt=""
        className="avatar-img"
        style={{ width: size, height: size }}
      />
    );
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      {(name || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loginId, setLoginId] = useState("");
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);

  useEffect(() => {
    const cached = readCachedProfile();
    if (cached) {
      document.body.dataset.theme = cached.theme;
      document.body.dataset.pal = String(cached.palette);
      setProfile(cached);
    }
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/");
      setLoginId((data.session.user.email ?? "").split("@")[0]);
      const p = await loadProfile(data.session.user.id);
      applyProfile(p);
    });
    const onChange = (e: Event) => setProfile((e as CustomEvent<Profile>).detail);
    window.addEventListener("profile-changed", onChange);
    return () => window.removeEventListener("profile-changed", onChange);
  }, [router]);

  return (
    <div className="app">
      <header className="nav">
        <Link href="/sheets" className="nav-logo">
          <span className="side-logo">
            <Logo size={20} />
          </span>
          <b className="nav-name">Schedule Sheet</b>
        </Link>
        <nav className="nav-tabs">
          {TABS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className={`nav-tab ${
                t.match.some((m) => pathname.startsWith(m)) ? "active" : ""
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <Link href="/settings" className="nav-user">
          <Avatar profile={profile} name={loginId} size={30} />
          <span className="nav-id">{loginId}</span>
        </Link>
      </header>
      <main className="main">{children}</main>
    </div>
  );
}
