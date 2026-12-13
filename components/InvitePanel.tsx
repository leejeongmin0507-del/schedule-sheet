"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { PopBox, useSidePop } from "@/components/SidePop";

type Cand = { user_id: string; nickname: string; shared_sheet: string };

function errText(msg: string) {
  if (msg.includes("invites_off")) return "이 시트는 초대가 꺼져 있어요.";
  if (msg.includes("owner_only")) return "방장만 초대할 수 있어요.";
  return msg;
}

export default function InvitePanel({
  sheetId,
  invitesOn,
  onToggle,
}: {
  sheetId: string;
  invitesOn: boolean;
  onToggle: (next: boolean) => void;
}) {
  const pop = useSidePop();
  const [cands, setCands] = useState<Cand[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [msg, setMsg] = useState("");

  async function openList(el: HTMLElement) {
    const wasOpen = pop.open;
    pop.toggle(el);
    if (wasOpen) return;
    setMsg("");
    setPicked([]);
    setCands(null);
    const { data, error } = await supabase.rpc("invite_candidates", {
      p_sheet: sheetId,
    });
    if (error) {
      setCands([]);
      return setMsg(errText(error.message));
    }
    setCands((data as Cand[]) ?? []);
  }

  async function send() {
    if (picked.length === 0) return;
    setMsg("");
    const { data, error } = await supabase.rpc("send_invites", {
      p_sheet: sheetId,
      p_users: picked,
    });
    if (error) return setMsg(errText(error.message));
    setMsg(`${data}명에게 초대를 보냈어요.`);
    setCands((old) => (old ?? []).filter((c) => !picked.includes(c.user_id)));
    setPicked([]);
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {invitesOn && (
          <button className="btn-sm" onClick={(e) => openList(e.currentTarget)}>
            {pop.open ? "닫기" : "다른 시트에서 초대"}
          </button>
        )}
        <button
          className="btn-sm"
          onClick={() => {
            if (invitesOn) pop.close();
            onToggle(!invitesOn);
          }}
        >
          {invitesOn ? "초대 끄기" : "초대 켜기"}
        </button>
      </div>
      {invitesOn && pop.open && (
        <PopBox pos={pop.pos} onClose={pop.close}>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold">다른 시트에서 초대</p>
            {cands === null ? (
              <p className="muted text-sm">불러오는 중...</p>
            ) : cands.length === 0 ? (
              <p className="muted text-sm">초대할 수 있는 사람이 없어요.</p>
            ) : (
              <>
                <ul className="flex flex-col gap-1">
                  {cands.map((c) => (
                    <li key={c.user_id}>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={picked.includes(c.user_id)}
                          onChange={(e) =>
                            setPicked((p) =>
                              e.target.checked
                                ? [...p, c.user_id]
                                : p.filter((x) => x !== c.user_id)
                            )
                          }
                        />
                        <b>{c.nickname}</b>
                        <span className="muted text-xs">({c.shared_sheet})</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <button
                  className="btn-primary py-2"
                  onClick={send}
                  disabled={picked.length === 0}
                >
                  초대 보내기
                </button>
              </>
            )}
            {msg && <p className="muted text-xs">{msg}</p>}
          </div>
        </PopBox>
      )}
    </div>
  );
}
