"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import Shell from "@/components/Shell";
import ImportPanel from "./ImportPanel";

// true로 바꾸면 달력 칸에도 이름이 바로 보여요 (false면 커서를 올려야 보여요)
const SHOW_NAMES_IN_CELL = false;

type Slot = "dawn" | "day" | "night" | "allday";
type Sheet = { name: string; code: string; max_members: number; owner_id: string };
type Member = { user_id: string; nickname: string };
type Entry = {
  id: string;
  user_id: string;
  day: string;
  slot: Slot;
  memo: string | null;
};
type Note = { user_id: string; content: string };

const SLOTS: { key: Slot; label: string; short: string }[] = [
  { key: "dawn", label: "새벽", short: "새벽" },
  { key: "day", label: "낮", short: "낮" },
  { key: "night", label: "밤", short: "밤" },
  { key: "allday", label: "하루종일 불가", short: "종일" },
];
const THREE: Slot[] = ["dawn", "day", "night"];
const GROUP_ORDER: Slot[] = ["allday", "dawn", "day", "night"];
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const slotShort = (s: Slot) => SLOTS.find((x) => x.key === s)?.short ?? "";
const blockText = (s: Slot) => `${slotShort(s)} 불가`;

export default function SheetPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [me, setMe] = useState("");
  const [error, setError] = useState("");
  const [pageMsg, setPageMsg] = useState("");

  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const [entries, setEntries] = useState<Entry[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [mySlots, setMySlots] = useState<Slot[]>([]);
  const [myMemo, setMyMemo] = useState("");
  const [dayMsg, setDayMsg] = useState("");

  const [sharedNote, setSharedNote] = useState("");
  const [sharedMsg, setSharedMsg] = useState("");
  const [personalNote, setPersonalNote] = useState("");
  const [personalMsg, setPersonalMsg] = useState("");
  const [otherNotes, setOtherNotes] = useState<Note[]>([]);

  const monthKey = `${year}-${pad(month + 1)}`;

  const loadMembers = useCallback(async () => {
    const { data: m } = await supabase
      .from("members")
      .select("user_id, nickname")
      .eq("sheet_id", id);
    setMembers(m ?? []);
  }, [id]);

  useEffect(() => {
    async function init() {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return router.replace("/");
      setMe(s.session.user.id);

      const { data, error } = await supabase
        .from("sheets")
        .select("name, code, max_members, owner_id")
        .eq("id", id)
        .single();
      if (error || !data) return setError("시트를 찾을 수 없어요.");
      setSheet(data);
      await loadMembers();
    }
    init();
  }, [id, router, loadMembers]);

  const loadMonth = useCallback(async () => {
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user.id;

    const start = `${monthKey}-01`;
    const next = month === 11 ? ymd(year + 1, 0, 1) : ymd(year, month + 1, 1);

    const { data } = await supabase
      .from("unavailable")
      .select("id, user_id, day, slot, memo")
      .eq("sheet_id", id)
      .gte("day", start)
      .lt("day", next);
    setEntries((data as Entry[]) ?? []);

    const { data: shared } = await supabase
      .from("month_notes")
      .select("content")
      .eq("sheet_id", id)
      .eq("month", monthKey)
      .maybeSingle();
    setSharedNote(shared?.content ?? "");
    setSharedMsg("");

    const { data: personal } = await supabase
      .from("month_notes_personal")
      .select("user_id, content")
      .eq("sheet_id", id)
      .eq("month", monthKey);
    const rows = (personal as Note[]) ?? [];
    setPersonalNote(rows.find((r) => r.user_id === uid)?.content ?? "");
    setOtherNotes(rows.filter((r) => r.user_id !== uid && r.content.trim()));
    setPersonalMsg("");
  }, [id, year, month, monthKey]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  const nick = useMemo(() => {
    const map: Record<string, string> = {};
    members.forEach((m) => (map[m.user_id] = m.nickname));
    return map;
  }, [members]);

  const byDay = useMemo(() => {
    const map: Record<string, Entry[]> = {};
    entries.forEach((e) => (map[e.day] = [...(map[e.day] ?? []), e]));
    return map;
  }, [entries]);

  // 누구 한 명이라도 종일 불가이거나, 새벽·낮·밤이 각각 누군가에게 불가능하면 종일 불가
  function isDayBlocked(day: string) {
    const list = byDay[day] ?? [];
    if (list.some((e) => e.slot === "allday")) return true;
    return THREE.every((s) => list.some((e) => e.slot === s));
  }

  // 시간대별로 누가 불가능한지 묶기
  function groupsOf(day: string) {
    const list = byDay[day] ?? [];
    return GROUP_ORDER.map((slot) => {
      const rows = list.filter((e) => e.slot === slot);
      return {
        slot,
        names: rows.map((e) => nick[e.user_id] ?? "?"),
        detail: rows.map(
          (e) => `${nick[e.user_id] ?? "?"}${e.memo ? ` (${e.memo})` : ""}`
        ),
      };
    }).filter((g) => g.names.length > 0);
  }

  function moveMonth(delta: number) {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
    setSelectedDay(null);
  }

  function selectDay(day: string) {
    const mine = (byDay[day] ?? []).filter((e) => e.user_id === me);
    setSelectedDay(day);
    setMySlots(mine.map((e) => e.slot));
    setMyMemo(mine[0]?.memo ?? "");
    setDayMsg("");
    // 폰에서는 편집 칸이 아래에 있어서 그쪽으로 화면을 내려줘요
    setTimeout(() => {
      document
        .getElementById("day-panel")
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  }

  function toggleSlot(slot: Slot) {
    if (slot === "allday") {
      setMySlots(mySlots.includes("allday") ? [] : ["allday"]);
      return;
    }
    const without = mySlots.filter((s) => s !== "allday");
    setMySlots(
      without.includes(slot) ? without.filter((s) => s !== slot) : [...without, slot]
    );
  }

  async function saveDay() {
    if (!selectedDay) return;
    setDayMsg("");
    const del = await supabase
      .from("unavailable")
      .delete()
      .eq("sheet_id", id)
      .eq("user_id", me)
      .eq("day", selectedDay);
    if (del.error) return setDayMsg(del.error.message);

    if (mySlots.length > 0) {
      const ins = await supabase.from("unavailable").insert(
        mySlots.map((slot) => ({
          sheet_id: id,
          user_id: me,
          day: selectedDay,
          slot,
          memo: myMemo.trim() || null,
        }))
      );
      if (ins.error) return setDayMsg(ins.error.message);
    }
    setDayMsg("저장했어요!");
    loadMonth();
  }

  async function saveShared() {
    const { error } = await supabase
      .from("month_notes")
      .upsert(
        { sheet_id: id, month: monthKey, content: sharedNote },
        { onConflict: "sheet_id,month" }
      );
    setSharedMsg(error ? error.message : "저장했어요!");
  }

  async function savePersonal() {
    const { error } = await supabase
      .from("month_notes_personal")
      .upsert(
        { sheet_id: id, user_id: me, month: monthKey, content: personalNote },
        { onConflict: "sheet_id,user_id,month" }
      );
    setPersonalMsg(error ? error.message : "저장했어요!");
  }

  async function kickMember(userId: string, nickname: string) {
    const ok = window.confirm(
      `"${nickname}" 님을 시트에서 내보낼까요?\n\n이 사람이 입력한 불가 날짜와 메모가 모두 삭제돼요.`
    );
    if (!ok) return;
    setPageMsg("");
    const { error } = await supabase.rpc("kick_member", {
      p_sheet: id,
      p_user: userId,
    });
    if (error) return setPageMsg(error.message);
    setSelectedDay(null);
    await loadMembers();
    loadMonth();
  }

  if (error)
    return (
      <Shell>
        <div className="card">{error}</div>
      </Shell>
    );
  if (!sheet)
    return (
      <Shell>
        <p className="muted">불러오는 중...</p>
      </Shell>
    );

  const isOwner = sheet.owner_id === me;
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const selectedGroups = selectedDay ? groupsOf(selectedDay) : [];
  const selectedBlocked = selectedDay ? isDayBlocked(selectedDay) : false;
  const area = "mt-2 h-28 w-full";

  return (
    <Shell>
      {/* 시트 정보 */}
      <section className="card">
        <Link href="/sheets" className="muted text-sm">
          ← 내 시트 목록
        </Link>
        <h1 className="mt-1 text-2xl font-bold">{sheet.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="pill">
            공유 코드 <span className="font-mono">{sheet.code}</span>
          </span>
          <span className="pill">
            {members.length}/{sheet.max_members}명
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {members.map((m) => (
            <span key={m.user_id} className="tag">
              <span className="avatar sm">{m.nickname.slice(0, 1)}</span>
              {m.nickname}
              {m.user_id === sheet.owner_id && (
                <span className="muted text-xs">(방장)</span>
              )}
              {isOwner && m.user_id !== me && (
                <button
                  onClick={() => kickMember(m.user_id, m.nickname)}
                  className="btn-sm btn-danger"
                >
                  내보내기
                </button>
              )}
            </span>
          ))}
        </div>
        {pageMsg && <p className="msg-err mt-2">{pageMsg}</p>}

        <ImportPanel sheetId={id} me={me} onDone={loadMonth} />
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_20rem]">
        {/* 달력 */}
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <button className="icon-btn" onClick={() => moveMonth(-1)}>
              ◀
            </button>
            <h2 className="card-title text-lg">
              {year}년 {month + 1}월
            </h2>
            <button className="icon-btn" onClick={() => moveMonth(1)}>
              ▶
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {WEEK.map((w, i) => (
              <div
                key={w}
                className={`wk ${i === 0 ? "wk-sun" : i === 6 ? "wk-sat" : ""}`}
              >
                {w}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (d === null) return <div key={`e${i}`} />;
              const day = ymd(year, month, d);
              const groups = groupsOf(day);
              const blocked = isDayBlocked(day);
              const isSel = day === selectedDay;

              // 마우스를 올리면 보이는 설명 (누가 불가능한지)
              const tip = [
                blocked ? "[종일 불가]" : "",
                ...groups.map(
                  (g) => `${blockText(g.slot)}: ${g.detail.join(", ")}`
                ),
              ]
                .filter(Boolean)
                .join("\n");

              return (
                <button
                  key={day}
                  onClick={() => selectDay(day)}
                  title={tip || undefined}
                  className={`cal-cell ${isSel ? "selected" : ""} ${
                    blocked ? "blocked" : ""
                  }`}
                >
                  <div className="day-num">{d}</div>

                  {blocked && <div className="blocked-label">종일 불가</div>}

                  {(!blocked || SHOW_NAMES_IN_CELL) &&
                    groups.map((g) => (
                      <div key={g.slot} className="slot-block">
                        {blockText(g.slot)}
                        {SHOW_NAMES_IN_CELL && (
                          <span className="who"> · {g.names.join(", ")}</span>
                        )}
                      </div>
                    ))}
                </button>
              );
            })}
          </div>

          {selectedDay && (
            <div id="day-panel" className="panel mt-4">
              <h3 className="font-bold">{selectedDay}</h3>

              {selectedBlocked && (
                <p className="msg-err mt-1">
                  이 날은 종일 불가예요. 세션을 잡을 수 없어요.
                </p>
              )}

              {selectedGroups.length > 0 && (
                <ul className="muted mt-2 text-sm">
                  {selectedGroups.map((g) => (
                    <li key={g.slot}>
                      <b className="text-black">{blockText(g.slot)}</b> ·{" "}
                      {g.detail.join(", ")}
                    </li>
                  ))}
                </ul>
              )}

              <p className="mt-4 text-sm font-bold">내가 불가능한 시간</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SLOTS.map((s) => (
                  <button
                    key={s.key}
                    onClick={() => toggleSlot(s.key)}
                    className={mySlots.includes(s.key) ? "on" : ""}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <input
                className="mt-3 w-full"
                placeholder="불가 사유 메모 (안 써도 돼요)"
                value={myMemo}
                onChange={(e) => setMyMemo(e.target.value)}
                maxLength={100}
              />
              <div className="mt-3 flex items-center gap-3">
                <button onClick={saveDay} className="btn-primary">
                  저장
                </button>
                <span className="muted text-sm">{dayMsg}</span>
              </div>
              <p className="muted mt-2 text-xs">
                아무것도 선택하지 않고 저장하면 이 날짜의 내 불가 표시가 지워져요.
              </p>
            </div>
          )}
        </section>

        {/* 메모 */}
        <aside className="flex flex-col gap-4">
          <section className="card">
            <h2 className="card-title">{month + 1}월 공용 메모</h2>
            <p className="muted text-xs">참여한 모두가 보고 고칠 수 있어요.</p>
            <textarea
              className={area}
              placeholder="모두에게 공유할 메모"
              value={sharedNote}
              onChange={(e) => setSharedNote(e.target.value)}
            />
            <div className="mt-2 flex items-center gap-3">
              <button onClick={saveShared}>저장</button>
              <span className="muted text-sm">{sharedMsg}</span>
            </div>
          </section>

          <section className="card">
            <h2 className="card-title">{month + 1}월 내 메모</h2>
            <p className="muted text-xs">
              모두가 볼 수 있지만, 고칠 수 있는 건 나뿐이에요.
            </p>
            <textarea
              className={area}
              placeholder="내 메모"
              value={personalNote}
              onChange={(e) => setPersonalNote(e.target.value)}
            />
            <div className="mt-2 flex items-center gap-3">
              <button onClick={savePersonal}>저장</button>
              <span className="muted text-sm">{personalMsg}</span>
            </div>
          </section>

          <section className="card">
            <h2 className="card-title">{month + 1}월 다른 사람 메모</h2>
            {otherNotes.length === 0 ? (
              <p className="muted mt-1 text-sm">아직 메모를 쓴 사람이 없어요.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {otherNotes.map((n) => (
                  <li key={n.user_id} className="note">
                    <div className="font-bold">{nick[n.user_id] ?? "?"}</div>
                    <div className="muted whitespace-pre-wrap text-sm">
                      {n.content}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </Shell>
  );
}