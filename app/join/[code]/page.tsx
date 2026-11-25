"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import Shell from "@/components/Shell";

export default function JoinPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [nick, setNick] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // 로그인이 안 되어 있으면 가입/로그인 화면으로 보냈다가 다시 돌아와요
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.replace(`/?next=${encodeURIComponent(`/join/${code}`)}`);
      } else {
        setReady(true);
      }
    });
  }, [router, code]);

  function friendly(msg: string) {
    if (msg.includes("duplicate")) return "이미 쓰고 있는 닉네임이거나, 이미 참여한 시트예요.";
    return msg;
  }

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setLoading(true);
    const { data, error } = await supabase.rpc("join_sheet", {
      p_code: decodeURIComponent(code),
      p_nickname: nick.trim(),
    });
    setLoading(false);
    if (error) return setMessage(friendly(error.message));
    router.replace(`/sheets/${data}`);
  }

  if (!ready)
    return (
      <Shell>
        <p className="muted">불러오는 중...</p>
      </Shell>
    );

  return (
    <Shell>
      <div className="card mx-auto max-w-sm">
        <h1 className="sheet-title">시트에 초대됐어요</h1>
        <p className="muted mt-1 text-sm">
          공유 코드 <span className="font-mono">{decodeURIComponent(code)}</span>
        </p>
        <form onSubmit={join} className="mt-4 flex flex-col gap-2">
          <input
            className="w-full"
            placeholder="내 닉네임 (한번 정하면 못 바꿔요)"
            value={nick}
            onChange={(e) => setNick(e.target.value)}
            required
            maxLength={10}
          />
          <button className="btn-primary py-2" disabled={loading}>
            {loading ? "참여 중..." : "참여하기"}
          </button>
        </form>
        {message && <p className="msg-err mt-3">{message}</p>}
        <Link href="/sheets" className="muted mt-4 inline-block text-sm">
          ← 내 시트 목록
        </Link>
      </div>
    </Shell>
  );
}