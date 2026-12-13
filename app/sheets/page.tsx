"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import Shell from "@/components/Shell";
import {
  IconPicker,
  SheetIcon,
  defaultPref,
  type SheetPref,
} from "@/components/sheetIcons";
import {
  DEFAULT_PROFILE,
  loadProfile,
  saveProfile,
  type Profile,
} from "@/lib/profile";

type Row = {
  sheet_id: string;
  nickname: string;
  sheets: {
    name: string;
    code: string;
    max_members: number;
    owner_id: string;
  } | null;
};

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

  const [code, setCode] = useState("");
  const [nick2, setNick2] = useState("");

  const [message, setMessage] = useState("");
  const [prefs, setPrefs] = useState<Record<string, SheetPref>>({});
  const [editing, setEditing] = useState<string | null>(null);

  const load = useCallback(async (uid: string) => {
    const { data } = await supabase
      .from("members")
      .select("sheet_id, nickname, sheets(name, code, max_members, owner_id)")
      .eq("user_id", uid)
      .order("joined_at", { ascending: false });
    setRows((data as unknown as Row[]) ?? []);
    const { data: ps } = await supabase
      .from("sheet_prefs")
      .select("sheet_id, icon, color")
      .eq("user_id", uid);
    const map: Record<string, SheetPref> = {};
    (ps ?? []).forEach((r: { sheet_id: string; icon: string; color: number }) => {
      map[r.sheet_id] = { icon: r.icon, color: r.color };
    });
    setPrefs(map);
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
    if (msg.includes("duplicate")) return "이미 쓰고 있는 닉네임이거나 이미 참여한 시트예요.";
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

  async function renameSheet(sheetId: string, current: string) {
    const input = window.prompt("새 시트 이름을 입력하세요", current);
    if (input === null) return;
    const newName = input.trim();
    if (!newName || newName === current) return;
    setMessage("");
    const { data, error } = await supabase
      .from("sheets")
      .update({ name: newName })
      .eq("id", sheetId)
      .select();
    if (error) return setMessage(error.message);
    if (!data || data.length === 0)
      return setMessage("이름을 바꾸지 못했어요. 시트를 만든 사람만 바꿀 수 있어요.");
    load(me);
  }

  async function deleteSheet(sheetId: string, sheetName: string) {
    const ok = window.confirm(
      `"${sheetName}" 시트를 정말 삭제할까요?\n\n참여자 모두의 불가 날짜와 메모가 함께 사라지고, 되돌릴 수 없어요.`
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
      return setMessage("삭제하지 못했어요. 시트를 만든 사람만 삭제할 수 있어요.");
    load(me);
  }

  function prefOf(sheetId: string): SheetPref {
    return prefs[sheetId] ?? defaultPref(sheetId);
  }

  async function changePref(sheetId: string, p: SheetPref) {
    setPrefs((old) => ({ ...old, [sheetId]: p }));
    const { error } = await supabase.from("sheet_prefs").upsert(
      { user_id: me, sheet_id: sheetId, icon: p.icon, color: p.color },
      { onConflict: "user_id,sheet_id" }
    );
    if (error) setMessage("아이콘을 저장하지 못했어요. SQL을 실행했는지 확인해 주세요.");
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
            <h2 className="card-title">내 시트</h2>
            <div className="seg">
              <button
                className={view === "card" ? "active" : ""}
                onClick={() => setView("card")}
                title="카드형"
              >
                ▦
              </button>
              <button
                className={view === "list" ? "active" : ""}
                onClick={() => setView("list")}
                title="목록형"
              >
                ☰
              </button>
            </div>
          </div>
          {message && <p className="msg-err mt-2">{message}</p>}

          <div className="mt-3">
            {loading ? (
              <p className="muted">불러오는 중...</p>
            ) : rows.length === 0 ? (
              <p className="muted">
                아직 시트가 없어요. 옆에서 만들거나 코드로 참여해보세요.
              </p>
            ) : view === "card" ? (
              <ul className="cards">
                {rows.map((r) => {
                  const isOwner = r.sheets?.owner_id === me;
                  return (
                    <li key={r.sheet_id} className="sheet-card">
                      <Link href={`/sheets/${r.sheet_id}`} className="sheet-card-body">
                        <div className="sheet-head">
                          <SheetIcon {...prefOf(r.sheet_id)} size={40} />
                          <div className="truncate text-base font-bold">
                            {r.sheets?.name}
                          </div>
                        </div>
                        <div className="muted text-xs">
                          내 닉네임 {r.nickname}
                          <br />
                          최대 {r.sheets?.max_members}명 · 코드 {r.sheets?.code}
                        </div>
                      </Link>
                      {editing === r.sheet_id && (
                        <IconPicker
                          value={prefOf(r.sheet_id)}
                          onChange={(p) => changePref(r.sheet_id, p)}
                        />
                      )}
                      <div className="flex flex-wrap gap-1">
                        <button
                          className="btn-sm"
                          onClick={() =>
                            setEditing(editing === r.sheet_id ? null : r.sheet_id)
                          }
                        >
                          {editing === r.sheet_id ? "닫기" : "꾸미기"}
                        </button>
                        {isOwner && (
                          <>
                            <button
                              className="btn-sm"
                              onClick={() => renameSheet(r.sheet_id, r.sheets!.name)}
                            >
                              이름 변경
                            </button>
                            <button
                              className="btn-sm btn-danger"
                              onClick={() => deleteSheet(r.sheet_id, r.sheets!.name)}
                            >
                              삭제
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul className="flex flex-col gap-2">
                {rows.map((r) => {
                  const isOwner = r.sheets?.owner_id === me;
                  return (
                    <li key={r.sheet_id} className="flex flex-col gap-2">
                      <div className="item">
                        <SheetIcon {...prefOf(r.sheet_id)} size={40} />
                        <Link href={`/sheets/${r.sheet_id}`}>
                          <div className="truncate text-base font-bold">
                            {r.sheets?.name}
                          </div>
                          <div className="muted truncate text-xs">
                            내 닉네임 {r.nickname} · 최대 {r.sheets?.max_members}명 ·
                            코드 {r.sheets?.code}
                          </div>
                        </Link>
                        <div className="flex flex-col gap-1">
                          <button
                            className="btn-sm"
                            onClick={() =>
                              setEditing(editing === r.sheet_id ? null : r.sheet_id)
                            }
                          >
                            {editing === r.sheet_id ? "닫기" : "꾸미기"}
                          </button>
                          {isOwner && (
                            <>
                              <button
                                className="btn-sm"
                                onClick={() => renameSheet(r.sheet_id, r.sheets!.name)}
                              >
                                이름 변경
                              </button>
                              <button
                                className="btn-sm btn-danger"
                                onClick={() => deleteSheet(r.sheet_id, r.sheets!.name)}
                              >
                                삭제
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      {editing === r.sheet_id && (
                        <IconPicker
                          value={prefOf(r.sheet_id)}
                          onChange={(p) => changePref(r.sheet_id, p)}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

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
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    최대 {n}명
                  </option>
                ))}
              </select>
              <input
                className="w-full"
                placeholder="내 닉네임 (한번 정하면 못 바꿔요)"
                value={nick1}
                onChange={(e) => setNick1(e.target.value)}
                required
                maxLength={10}
              />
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
                placeholder="내 닉네임 (한번 정하면 못 바꿔요)"
                value={nick2}
                onChange={(e) => setNick2(e.target.value)}
                required
                maxLength={10}
              />
              <button className="btn-primary py-2">참여하기</button>
            </form>
          )}
        </section>
      </div>
    </Shell>
  );
}
