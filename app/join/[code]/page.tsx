"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import Shell from "@/components/Shell";
import { loadProfile } from "@/lib/profile";

export default function JoinPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [nick, setNick] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const rawCode = decodeURIComponent(code);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.replace(`/?next=${encodeURIComponent(`/join/${code}`)}`);
        return;
      }
      const uid = data.session.user.id;

      // 이미 참여한 시트의 링크면 바로 그 시트로 보내요
      const { data: mine } = await supabase
        .from("members")
        .select("sheet_id, sheets(code)")
        .eq("user_id", uid);
      const found = (
        (mine ?? []) as unknown as {
          sheet_id: string;
          sheets: { code: string } | { code: string }[] | null;
        }[]
      ).find((r) => {
        const s = Array.isArray(r.sheets) ? r.sheets[0] : r.sheets;
        return s?.code === rawCode;
      });
      if (found) return router.replace(`/sheets/${found.sheet_id}`);

      const p = await loadProfile(uid);
      if (p.nickname) setNick(p.nickname);
      setReady(true);
    });
  }, [router, code, rawCode]);

  function friendly(msg: string) {
    if (msg.includes("duplicate")) return "이미 사용 중인 닉네임입니다. 다른 닉네임을 사용해 주십시오.";
    return msg;
  }

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setLoading(true);
    const { data, error } = await supabase.rpc("join_sheet", {
      p_code: rawCode,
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
      <div className="panel-flat mx-auto max-w-sm">
        <h1 className="sheet-title">시트에 초대되었습니다</h1>
        <p className="muted mt-1 text-sm">
          공유 코드 <span className="font-mono">{rawCode}</span>
        </p>
        <form onSubmit={join} className="mt-4 flex flex-col gap-2">
          <input
            className="w-full"
            placeholder="내 닉네임 (한 번 정하면 변경할 수 없습니다)"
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