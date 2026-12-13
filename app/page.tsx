"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

// 아이디를 가짜 이메일로 바꿔서 로그인에 사용해요 (실제 메일은 오지 않아요)
const DOMAIN = "@sheet.example.com";
const toEmail = (id: string) => `${id}${DOMAIN}`;
const ID_RULE = /^[a-z0-9_]{3,20}$/;

// 초대 링크로 들어왔으면 로그인 뒤에 그 링크로 돌아가요
function nextPath() {
  if (typeof window === "undefined") return null;
  const n = new URLSearchParams(window.location.search).get("next");
  return n && /^\/join\/[A-Za-z0-9_-]+$/.test(n) ? n : null;
}

const TAGLINES = [
  "Time to Meet",
  "Meet & Match",
  "Date Mate",
  "Pick a Tick",
  "Sync or Swim",
  "Shall We Sync?",
  "The Meeting Point",
  "몇 시가 좋으신지",
  "약속 잡자고",
  "우리 언제 봐?",
  "(｡•̀ᴗ-)✧",
  "꒰ᐢ. .ᐢ꒱₊˚⊹",
  "( •̀ ω •́ )✧ 일정 조율 중!",
  "(๑•̀ㅂ•́)و✧ 체크 체크!",
  "( ´ ▽ ` )ﾉ 언제든 좋아요",
  "૮₍ ˃ ⤙ ˂ ₎ა 기다리는 중...",
  "ദ്ദി(˵ •̀ ᴗ - ˵ ) ✧",
  "바쁜 와중에 시간 내주셔서 감사합니다!",
];

export default function Home() {
  const [tagline, setTagline] = useState("");

  const router = useRouter();
  const [invited, setInvited] = useState(false);
  const go = () => router.replace(nextPath() ?? "/sheets");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setTagline(TAGLINES[Math.floor(Math.random() * TAGLINES.length)]);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace(nextPath() ?? "/sheets");
    });
    if (nextPath()) {
      setInvited(true);
      setMode("signup");
    }
  }, [router]);

  function friendly(msg: string) {
    if (msg.includes("Invalid login")) return "아이디 또는 비밀번호가 틀렸습니다.";
    if (msg.includes("already registered")) return "이미 사용 중인 아이디입니다.";
    if (msg.includes("at least")) return "비밀번호는 6자 이상이어야 합니다.";
    return msg;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");

    const cleanId = userId.trim().toLowerCase();
    if (!ID_RULE.test(cleanId)) {
      return setMessage("아이디는 영문 소문자, 숫자, _ 만 사용하여 3~20자로 만들어 주십시오.");
    }

    setLoading(true);
    const email = toEmail(cleanId);

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) setMessage(friendly(error.message));
      else if (data.session) go();
      else setMessage("가입은 완료되었으나 바로 로그인되지 않았습니다. 로그인 탭에서 다시 시도해 주십시오.");
    } else {
      const started = Date.now();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMessage(friendly(error.message));
      else {
        const wait = 800 - (Date.now() - started);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        go();
      }
    }
    setLoading(false);
  }

  function changeMode(m: "login" | "signup") {
    setMode(m);
    setMessage("");
  }

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div className="slate">
        <div
          className={`slate-top ${mode === "signup" ? "open" : ""} ${
            loading && mode === "login" ? "clap" : ""
          }`}
        >
          <span className="slate-ring" style={{ left: "22%" }} />
          <span className="slate-ring" style={{ left: "63%" }} />
          <h1 className="text-2xl font-bold">일정 조율 시트</h1>
          <p className="muted mt-1" style={{ minHeight: "1.5em" }}>
            {tagline}
          </p>
        </div>

        <div className="slate-bot">
          {invited && (
            <p className="pill mb-3">
              초대 링크로 오셨습니다. 가입하거나 로그인하면 바로 시트로 이동합니다.
            </p>
          )}

          <div className="tabs">
            <button
              type="button"
              className={`tab ${mode === "login" ? "active" : ""}`}
              onClick={() => changeMode("login")}
            >
              로그인
            </button>
            <button
              type="button"
              className={`tab ${mode === "signup" ? "active" : ""}`}
              onClick={() => changeMode("signup")}
            >
              회원가입
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <input
              placeholder="아이디 (영문 소문자, 숫자, _)"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
              autoCapitalize="none"
              className="w-full"
            />
            <input
              type="password"
              placeholder="비밀번호 (6자 이상)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full"
            />
            <button type="submit" disabled={loading} className="btn-primary py-3">
              {loading ? "처리 중..." : mode === "login" ? "로그인" : "가입하기"}
            </button>
          </form>

          {message && <p className="slate-msg mt-3">{message}</p>}

          {mode === "signup" && (
            <p className="slate-note mt-3 text-xs">
              이메일을 받지 않아 비밀번호를 잊어버리면 직접 찾을 수 없습니다. 꼭
              기억해 두십시오.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
