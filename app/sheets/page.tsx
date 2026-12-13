"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import Shell from "@/components/Shell";
import {
  IconPicker,
  SheetIcon,
  ViewIcon,
  prefFrom,
  type SheetPref,
} from "@/components/sheetIcons";
import {
  DEFAULT_PROFILE,
  loadProfile,
  saveProfile,
  type Profile,
} from "@/lib/profile";

type Invite = {
  id: string;
  sheet_id: string;
  sheet_name: string;
  inviter_name: string;
};

type Row = {
  sheet_id: string;
  nickname: string;
  sheets: {
    name: string;
    code: string;
    max_members: number;
    owner_id: string;
    icon: string | null;
    color: number | null;
  } | null;
};

function Chev({ dir }: { dir: "left" | "right" | "up" | "down" }) {
  const d = {
    left: "M15 6l-6 6 6 6",
    right: "M9 6l6 6-6 6",
    up: "M6 15l6-6 6 6",
    down: "M6 9l6 6 6-6",
  }[dir];
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

function MoveIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />
    </svg>
  );
}

export default function SheetsPage() {
  const router = useRouter();
  const [me, setMe] = useState("");
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"create" | "join">("create");

  const [name, setName] = useState("");
  const [max, setMax] = useState(4);
  const [nick1, setNick1] = useState("");
  const [newPref, setNewPref] = useState<SheetPref>({
    icon: "calendar",
    color: Math.floor(Math.random() * 14),
  });

  const [code, setCode] = useState("");
  const [nick2, setNick2] = useState("");

  const [message, setMessage] = useState("");
  const [order, setOrder] = useState<Record<string, number>>({});
  const [reorder, setReorder] = useState(false);
  const [editing, setEditing] = useState<{ id: string; x: number; y: number } | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [inviteNick, setInviteNick] = useState<Record<string, string>>({});
  const [inviteMsg, setInviteMsg] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const load = useCallback(async (uid: string) => {
    const { data } = await supabase
      .from("members")
      .select("sheet_id, nickname, sheets(name, code, max_members, owner_id, icon, color)")
      .eq("user_id", uid)
      .order("joined_at", { ascending: false });
    const list = (data as unknown as Row[]) ?? [];
    setRows(list);
    if (list.length > 0) {
      const { data: ms } = await supabase
        .from("members")
        .select("sheet_id")
        .in(
          "sheet_id",
          list.map((r) => r.sheet_id)
        );
      const cm: Record<string, number> = {};
      (ms ?? []).forEach((m: { sheet_id: string }) => {
        cm[m.sheet_id] = (cm[m.sheet_id] ?? 0) + 1;
      });
      setCounts(cm);
    }
    const { data: os } = await supabase
      .from("sheet_order")
      .select("sheet_id, pos")
      .eq("user_id", uid);
    const map: Record<string, number> = {};
    (os ?? []).forEach((r: { sheet_id: string; pos: number }) => {
      map[r.sheet_id] = r.pos;
    });
    setOrder(map);
    const { data: iv } = await supabase
      .from("sheet_invites")
      .select("id, sheet_id, sheet_name, inviter_name")
      .eq("invitee_id", uid)
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    setInvites((iv as Invite[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/");
      const uid = data.session.user.id;
      setMe(uid);
      load(uid);
      const p = await loadProfile(uid);
      setProfile(p);
      if (p.nickname) {
        setNick1((v) => v || p.nickname!);
        setNick2((v) => v || p.nickname!);
      }
    });
  }, [router, load]);

  function friendly(msg: string) {
    if (msg.includes("duplicate")) return "이미 사용 중인 닉네임이거나 이미 참여한 시트입니다.";
    return msg;
  }

  async function createSheet(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    const { data, error } = await supabase.rpc("create_sheet", {
      p_name: name.trim(),
      p_max: max,
      p_nickname: nick1.trim(),
    });
    if (error) return setMessage(friendly(error.message));
    await supabase
      .from("sheets")
      .update({ icon: newPref.icon, color: newPref.color })
      .eq("id", data);
    router.push(`/sheets/${data}`);
  }

  async function joinSheet(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    const { data, error } = await supabase.rpc("join_sheet", {
      p_code: code,
      p_nickname: nick2.trim(),
    });
    if (error) return setMessage(friendly(error.message));
    router.push(`/sheets/${data}`);
  }

  async function acceptInvite(inv: Invite) {
    setInviteMsg("");
    const nick = (inviteNick[inv.id] ?? profile.nickname ?? "").trim();
    if (!nick) return setInviteMsg("참여할 닉네임을 입력해 주십시오.");
    const { data, error } = await supabase.rpc("accept_invite", {
      p_invite: inv.id,
      p_nickname: nick,
    });
    if (error) return setInviteMsg(friendly(error.message));
    router.push(`/sheets/${data}`);
  }

  async function declineInvite(inv: Invite) {
    setInviteMsg("");
    const { error } = await supabase.rpc("decline_invite", { p_invite: inv.id });
    if (error) return setInviteMsg(error.message);
    setInvites((old) => old.filter((x) => x.id !== inv.id));
  }

  const joinedIds = new Set(rows.map((r) => r.sheet_id));
  const shownInvites = invites.filter((i) => !joinedIds.has(i.sheet_id));

  async function deleteSheet(sheetId: string, sheetName: string) {
    const ok = window.confirm(
      `"${sheetName}" 시트를 정말 삭제하시겠습니까?\n\n참여자 모두의 불가 날짜와 메모가 함께 삭제되며, 되돌릴 수 없습니다.`
    );
    if (!ok) return;
    setMessage("");
    const { data, error } = await supabase
      .from("sheets")
      .delete()
      .eq("id", sheetId)
      .select();
    if (error) return setMessage(error.message);
    if (!data || data.length === 0)
      return setMessage("삭제하지 못했습니다. 시트를 만든 사람만 삭제할 수 있습니다.");
    load(me);
  }

  const sorted = [...rows].sort((x, y) => {
    const px = order[x.sheet_id] ?? 1_000_000;
    const py = order[y.sheet_id] ?? 1_000_000;
    return px - py;
  });

  function openPicker(id: string, el: HTMLElement) {
    if (editing?.id === id) return setEditing(null);
    const b = el.getBoundingClientRect();
    const W = 270;
    const H = 230;
    const x = Math.max(8, Math.min(b.left, window.innerWidth - W - 8));
    let y = b.bottom + 6;
    if (y + H > window.innerHeight) y = Math.max(8, b.top - H - 6);
    setEditing({ id, x, y });
  }

  function prefOf(r: Row): SheetPref {
    return prefFrom(r.sheet_id, r.sheets?.icon, r.sheets?.color);
  }

  async function changePref(r: Row, p: SheetPref) {
    setRows((old) =>
      old.map((x) =>
        x.sheet_id === r.sheet_id && x.sheets
          ? { ...x, sheets: { ...x.sheets, icon: p.icon, color: p.color } }
          : x
      )
    );
    const { error } = await supabase
      .from("sheets")
      .update({ icon: p.icon, color: p.color })
      .eq("id", r.sheet_id);
    if (error) setMessage("아이콘을 저장하지 못했습니다. SQL 실행 여부를 확인해 주십시오.");
  }

  async function move(sheetId: string, dir: -1 | 1) {
    const ids = sorted.map((r) => r.sheet_id);
    const i = ids.indexOf(sheetId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const map: Record<string, number> = {};
    ids.forEach((id, k) => (map[id] = k));
    setOrder(map);
    const { error } = await supabase.from("sheet_order").upsert(
      ids.map((id, k) => ({ user_id: me, sheet_id: id, pos: k })),
      { onConflict: "user_id,sheet_id" }
    );
    if (error) setMessage("순서를 저장하지 못했습니다. SQL 실행 여부를 확인해 주십시오.");
  }

  async function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const ids = sorted.map((r) => r.sheet_id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(from, 1);
    ids.splice(to, 0, dragId);
    const map: Record<string, number> = {};
    ids.forEach((id, k) => (map[id] = k));
    setOrder(map);
    const { error } = await supabase.from("sheet_order").upsert(
      ids.map((id, k) => ({ user_id: me, sheet_id: id, pos: k })),
      { onConflict: "user_id,sheet_id" }
    );
    if (error) setMessage("순서를 저장하지 못했습니다. SQL 실행 여부를 확인해 주십시오.");
  }

  function handleProps(id: string) {
    return {
      draggable: true,
      onDragStart: (e: React.DragEvent<HTMLElement>) => {
        setDragId(id);
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", id);
        e.dataTransfer.setDragImage(e.currentTarget, 16, 16);
      },
      onDragEnd: () => {
        setDragId(null);
        setOverId(null);
      },
    };
  }

  function dropProps(id: string) {
    return {
      onDragOver: (e: React.DragEvent) => {
        if (!dragId) return;
        e.preventDefault();
        if (overId !== id) setOverId(id);
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        dropOn(id);
        setDragId(null);
        setOverId(null);
      },
    };
  }

  async function setView(v: "card" | "list") {
    if (!me || v === profile.list_view) return;
    const r = await saveProfile(me, profile, { list_view: v });
    setProfile(r.profile);
  }

  const view = profile.list_view;

  return (
    <Shell>
      <div className="page-grid">
        <section className="panel-flat">
          <div className="flex items-center justify-between gap-2">
            <span />
            <div className="flex items-center gap-2">
            <button
              className={`btn-sm ${reorder ? "btn-primary" : ""}`}
              onClick={() => setReorder((v) => !v)}
            >
              {reorder ? "순서 변경 완료" : "순서 변경"}
            </button>
            <div className="seg">
              <button
                className={view === "card" ? "active" : ""}
                onClick={() => setView("card")}
                title="카드형"
              >
                <ViewIcon kind="card" />
              </button>
              <button
                className={view === "list" ? "active" : ""}
                onClick={() => setView("list")}
                title="목록형"
              >
                <ViewIcon kind="list" />
              </button>
            </div>
            </div>
          </div>
          {message && <p className="msg-err mt-2">{message}</p>}

          <div className="mt-3">
            {loading ? (
              <p className="muted">불러오는 중...</p>
            ) : rows.length === 0 ? (
              <p className="muted">
                아직 시트가 없습니다. 옆에서 만들거나 코드로 참여해 주십시오.
              </p>
            ) : view === "card" ? (
              <ul className="cards">
                {sorted.map((r) => {
                  const isOwner = r.sheets?.owner_id === me;
                  return (
                    <li
                      key={r.sheet_id}
                      className={`sheet-card ${reorder ? "reordering" : ""} ${dragId === r.sheet_id ? "dragging" : ""} ${overId === r.sheet_id && dragId !== r.sheet_id ? "drop-over" : ""}`}
                      {...(reorder ? dropProps(r.sheet_id) : {})}
                    >
                      <div className="sheet-head">
                        {isOwner ? (
                          <button
                            type="button"
                            className="sicon-btn"
                            title="눌러서 아이콘 변경"
                            onClick={(e) => openPicker(r.sheet_id, e.currentTarget)}
                          >
                            <SheetIcon {...prefOf(r)} size={40} />
                          </button>
                        ) : (
                          <SheetIcon {...prefOf(r)} size={40} />
                        )}
                        <Link href={`/sheets/${r.sheet_id}`} className="min-w-0 flex-1">
                          <div className="text-base font-bold break-keep">
                            {r.sheets?.name}
                          </div>
                        </Link>
                      </div>
                      <Link href={`/sheets/${r.sheet_id}`} className="sheet-card-body">
                        <div className="muted text-xs">
                          코드 {r.sheets?.code} · ({counts[r.sheet_id] ?? 0}/
                          {r.sheets?.max_members})
                        </div>
                      </Link>
                      <div className="card-foot">
                        {reorder ? (
                          <>
                            <button
                              className="move-btn"
                              onClick={() => move(r.sheet_id, -1)}
                              disabled={sorted[0]?.sheet_id === r.sheet_id}
                              title="앞으로"
                            >
                              <Chev dir="left" />
                            </button>
                            <button
                              className="move-btn"
                              onClick={() => move(r.sheet_id, 1)}
                              disabled={sorted[sorted.length - 1]?.sheet_id === r.sheet_id}
                              title="뒤로"
                            >
                              <Chev dir="right" />
                            </button>
                          </>
                        ) : (
                          isOwner && (
                            <button
                              className="btn-sm btn-danger"
                              onClick={() => deleteSheet(r.sheet_id, r.sheets!.name)}
                            >
                              삭제
                            </button>
                          )
                        )}
                      </div>
                      {reorder && (
                        <button
                          type="button"
                          className="drag-handle"
                          title="잡고 끌어서 이동"
                          {...handleProps(r.sheet_id)}
                        >
                          <MoveIcon />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul className="flex flex-col gap-2">
                {sorted.map((r) => {
                  const isOwner = r.sheets?.owner_id === me;
                  return (
                    <li
                      key={r.sheet_id}
                      className={`${dragId === r.sheet_id ? "dragging" : ""} ${overId === r.sheet_id && dragId !== r.sheet_id ? "drop-over" : ""}`}
                      {...(reorder ? dropProps(r.sheet_id) : {})}
                    >
                      <div className={`item ${reorder ? "reordering" : ""}`}>
                        {isOwner ? (
                          <button
                            type="button"
                            className="sicon-btn"
                            title="눌러서 아이콘 변경"
                            onClick={(e) => openPicker(r.sheet_id, e.currentTarget)}
                          >
                            <SheetIcon {...prefOf(r)} size={40} />
                          </button>
                        ) : (
                          <SheetIcon {...prefOf(r)} size={40} />
                        )}
                        <Link href={`/sheets/${r.sheet_id}`}>
                          <div className="text-base font-bold break-keep">
                            {r.sheets?.name}
                          </div>
                          <div className="muted text-xs">
                            코드 {r.sheets?.code} · ({counts[r.sheet_id] ?? 0}/
                            {r.sheets?.max_members})
                          </div>
                        </Link>
                        {reorder ? (
                          <>
                            <div className="list-ctrl">
                              <button
                                type="button"
                                className="drag-handle"
                                title="잡고 끌어서 이동"
                                {...handleProps(r.sheet_id)}
                              >
                                <MoveIcon />
                              </button>
                              <button
                                className="move-btn"
                                onClick={() => move(r.sheet_id, -1)}
                                disabled={sorted[0]?.sheet_id === r.sheet_id}
                              >
                                <Chev dir="up" />
                              </button>
                              <button
                                className="move-btn"
                                onClick={() => move(r.sheet_id, 1)}
                                disabled={sorted[sorted.length - 1]?.sheet_id === r.sheet_id}
                              >
                                <Chev dir="down" />
                              </button>
                            </div>
                          </>
                        ) : (
                          isOwner && (
                            <button
                              className="btn-sm btn-danger"
                              onClick={() => deleteSheet(r.sheet_id, r.sheets!.name)}
                            >
                              삭제
                            </button>
                          )
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <div className="col">
        <section className="panel-flat h-fit">
          <div className="tabs">
            <button
              type="button"
              className={`tab ${tab === "create" ? "active" : ""}`}
              onClick={() => setTab("create")}
            >
              새 시트 만들기
            </button>
            <button
              type="button"
              className={`tab ${tab === "join" ? "active" : ""}`}
              onClick={() => setTab("join")}
            >
              코드로 참여하기
            </button>
          </div>

          {tab === "create" ? (
            <form onSubmit={createSheet} className="flex flex-col gap-2">
              <input
                className="w-full"
                placeholder="시트 이름"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={30}
              />
              <select
                className="w-full"
                value={max}
                onChange={(e) => setMax(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>
                    최대 {n}명
                  </option>
                ))}
              </select>
              <input
                className="w-full"
                placeholder="내 닉네임 (한 번 정하면 변경할 수 없습니다)"
                value={nick1}
                onChange={(e) => setNick1(e.target.value)}
                required
                maxLength={10}
              />
              <span className="ctl-label mt-1">시트 아이콘</span>
              <div className="flex items-center gap-2">
                <SheetIcon {...newPref} size={40} />
              </div>
              <IconPicker value={newPref} onChange={setNewPref} />
              <button className="btn-primary py-2">만들기</button>
            </form>
          ) : (
            <form onSubmit={joinSheet} className="flex flex-col gap-2">
              <input
                className="w-full"
                placeholder="시트 코드 (6자리)"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
              <input
                className="w-full"
                placeholder="내 닉네임 (한 번 정하면 변경할 수 없습니다)"
                value={nick2}
                onChange={(e) => setNick2(e.target.value)}
                required
                maxLength={10}
              />
              <button className="btn-primary py-2">참여하기</button>
            </form>
          )}
        </section>

        {profile.allow_invites && (
        <section className="panel-flat h-fit">
            <h2 className="card-title">Invitations</h2>
            {inviteMsg && <p className="msg-err mt-2">{inviteMsg}</p>}
            {shownInvites.length === 0 ? (
              <p className="muted mt-2 text-sm">받은 초대가 없습니다.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {shownInvites.map((inv) => (
                  <li key={inv.id} className="invite-card">
                    <p className="text-sm">
                      <b>{inv.inviter_name}</b>님이 <b>{inv.sheet_name}</b> 시트에
                      초대했습니다.
                    </p>
                    <input
                      className="w-full"
                      placeholder="이 시트에서 쓸 닉네임"
                      value={inviteNick[inv.id] ?? profile.nickname ?? ""}
                      onChange={(e) =>
                        setInviteNick((o) => ({ ...o, [inv.id]: e.target.value }))
                      }
                      maxLength={10}
                    />
                    <div className="flex gap-2">
                      <button className="btn-primary" onClick={() => acceptInvite(inv)}>
                        참여
                      </button>
                      <button className="btn-sm" onClick={() => declineInvite(inv)}>
                        거절
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </section>
        )}
        </div>
      </div>
      {editing &&
        (() => {
          const r = rows.find((x) => x.sheet_id === editing.id);
          if (!r) return null;
          return (
            <>
              <div className="pop-back" onClick={() => setEditing(null)} />
              <div className="pop" style={{ left: editing.x, top: editing.y }}>
                <IconPicker value={prefOf(r)} onChange={(p) => changePref(r, p)} />
              </div>
            </>
          );
        })()}
    </Shell>
  );
}
