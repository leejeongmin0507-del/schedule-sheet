"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

function HomeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState("");
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUserId((data.session?.user.email ?? "").split("@")[0]);
    });
  }, []);

  async function logout() {
    await supabase.auth.signOut({ scope: "local" });
    window.location.href = "/";
  }

  const initial = (userId[0] ?? "?").toUpperCase();

  return (
    <div className="app">
      <aside className="side">
        <div className="side-top">
          <div className="side-logo">S</div>
          <Link href="/sheets" className="side-btn active" title="내 시트">
            <HomeIcon />
          </Link>
        </div>
        <button className="side-btn" onClick={logout} title="로그아웃">
          <LogoutIcon />
        </button>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="hello">
            <div className="avatar">{initial}</div>
            <div>
              <b>{userId || "..."}</b>
            </div>
          </div>
          <div className="account">
            <button className="btn-primary" onClick={() => setMenu(!menu)}>
              내 계정 ▾
            </button>
            {menu && (
              <div className="account-menu">
                <div className="muted px-3 py-1 text-xs">아이디: {userId}</div>
                <button className="menu-item" onClick={logout}>
                  로그아웃
                </button>
              </div>
            )}
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}