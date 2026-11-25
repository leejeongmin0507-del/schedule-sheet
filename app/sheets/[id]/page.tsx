"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import Shell from "@/components/Shell";
import ImportPanel from "./ImportPanel";

type Slot = "dawn" | "day" | "night" | "allday";
type Lane = "dawn" | "day" | "night";
type Theme = "soft" | "mono" | "beige";
type Sheet = {
  name: string;
  code: string;
  max_members: number;
  owner_id: string;
  theme: Theme;
};
type Member = { user_id: string; nickname: string; color_idx: number };
type Entry = {
  id: string;
  user_id: string;
  day: string;
  slot: Slot;
  memo: string | null;
};
type Note = { user_id: string; content: string };
type Bar = {
  key: string;
  col: number;
  span: number;
  row: number;
  kind: "all" | "slot";
  users: string[];
  label: string;
};

const THEMES: { key: Theme; label: string }[] = [
  { key: "soft", label: "소프트 블루" },
  { key: "mono", label: "그레이 모노" },
  { key: "beige", label: "웜 베이지" },
];
const SLOTS: { key: Slot; label: string; short: string }[] = [
  { key: "dawn", label: "새벽", short: "새벽" },
  { key: "day", label: "낮", short: "낮" },
  { key: "night", label: "밤", short: "밤" },
  { key: "allday", label: "하루종일 불가", short: "종일" },
];
const LANES: Lane[] = ["dawn", "day", "night"];
const GROUP_ORDER: Slot[] = ["allday", "dawn", "day", "night"];
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const slotShort = (s: Slot) => SLOTS.find((x) => x.key === s)?.short ?? "";
const blockText = (s: Slot) => `${slotShort(s)} 불가`;
const uniq = (a: string[]) => Array.from(new Set(a));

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

  // 시트 테마를 화면 전체에 입히기 (시트 화면을 벗어나면 기본 테마로 복귀)
  useEffect(() => {
    document.body.dataset.theme = sheet?.theme ?? "soft";
    return () => {
      delete document.body.dataset.theme;
    };
  }, [sheet?.theme]);

  const loadMembers = useCallback(async () => {
    const { data: m } = await supabase
      .from("members")
      .select("user_id, nickname, color_idx")
      .eq("sheet_id", id)
      .order("joined_at");
    setMembers((m as Member[]) ?? []);
  }, [id]);

  useEffect(() => {
    async function init() {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return router.replace("/");
      setMe(s.session.user.id);

      const { data, error } = await supabase
        .from("sheets")
        .select("name, code, max_members, owner_id, theme")
        .eq("id", id)
        .single();
      if (error || !data) return setError("시트를 찾을 수 없어요.");
      setSheet(data as Sheet);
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

  const colorOf = useMemo(() => {
    const map: Record<string, number> = {};
    members.forEach((m) => (map[m.user_id] = m.color_idx));
    return map;
  }, [members]);

  const byDay = useMemo(() => {
    const map: Record<string, Entry[]> = {};
    entries.forEach((e) => (map[e.day] = [...(map[e.day] ?? []), e]));
    return map;
  }, [entries]);

  // 색 번호 순서로 정렬 (줄무늬 순서를 항상 같게)
  function byColor(users: string[]) {
    return [...users].sort((a, b) => (colorOf[a] ?? 9) - (colorOf[b] ?? 9));
  }

  // 하루 단위 정보: 종일 불가 여부와 시간대별 불가 인원
  function dayInfo(day: string) {
    const list = byDay[day] ?? [];
    const all = byColor(
      uniq(list.filter((e) => e.slot === "allday").map((e) => e.user_id))
    );
    const slots: Record<Lane, string[]> = {
      dawn: byColor(uniq(list.filter((e) => e.slot === "dawn").map((e) => e.user_id))),
      day: byColor(uniq(list.filter((e) => e.slot === "day").map((e) => e.user_id))),
      night: byColor(uniq(list.filter((e) => e.slot === "night").map((e) => e.user_id))),
    };
    // 누구 한 명이라도 종일 불가이거나, 새벽·낮·밤이 각각 누군가에게 불가능하면 종일 불가
    const blocked = all.length > 0 || LANES.every((l) => slots[l].length > 0);
    const blockUsers =
      all.length > 0 ? all : byColor(uniq(list.map((e) => e.user_id)));
    return { blocked, blockUsers, slots };
  }

  // 시간대별로 누가 불가능한지 묶기 (말풍선, 상세 칸용)
  function groupsOf(day: string) {
    const list = byDay[day] ?? [];
    return GROUP_ORDER.map((slot) => {
      const rows = list.filter((e) => e.slot === slot);
      return {
        slot,
        detail: rows.map(
          (e) => `${nick[e.user_id] ?? "?"}${e.memo ? ` (${e.memo})` : ""}`
        ),
      };
    }).filter((g) => g.detail.length > 0);
  }

  // 한 주(7칸)에서 이어지는 날짜를 하나의 막대로 묶기
  function weekBars(week: (number | null)[]): Bar[] {
    const infos = week.map((d) =>
      d === null ? null : dayInfo(ymd(year, month, d))
    );
    const bars: Bar[] = [];

    // 종일 불가 블록
    let c = 0;
    while (c < 7) {
      const inf = infos[c];
      if (inf && inf.blocked) {
        const key = inf.blockUsers.join(",");
        let end = c;
        while (end + 1 < 7) {
          const nx = infos[end + 1];
          if (nx && nx.blocked && nx.blockUsers.join(",") === key) end++;
          else break;
        }
        bars.push({
          key: `all-${c}`,
          col: c,
          span: end - c + 1,
          row: 2,
          kind: "all",
          users: inf.blockUsers,
          label: "종일 불가",
        });
        c = end + 1;
      } else c++;
    }

    // 새벽 / 낮 / 밤 불가 막대
    LANES.forEach((lane, li) => {
      let c2 = 0;
      while (c2 < 7) {
        const inf = infos[c2];
        if (inf && !inf.blocked && inf.slots[lane].length > 0) {
          const key = inf.slots[lane].join(",");
          let end = c2;
          while (end + 1 < 7) {
            const nx = infos[end + 1];
            if (nx && !nx.blocked && nx.slots[lane].join(",") === key) end++;
            else break;
          }
          bars.push({
            key: `${lane}-${c2}`,
            col: c2,
            span: end - c2 + 1,
            row: li + 2,
            kind: "slot",
            users: inf.slots[lane],
            label: blockText(lane),
          });
          c2 = end + 1;
        } else c2++;
      }
    });
    return bars;
  }

  // 막대 색: 한 명이면 그 사람 색, 여러 명이면 줄무늬
  function barStyle(b: Bar): React.CSSProperties {
    const idxs = b.users.map((u) => colorOf[u] ?? 1);
    const n = idxs.length;
    const grad =
      n === 1
        ? `linear-gradient(var(--m${idxs[0]}-bg), var(--m${idxs[0]}-bg))`
        : `linear-gradient(90deg, ${idxs
            .map(
              (ix, k) =>
                `var(--m${ix}-bg) ${(k * 100) / n}% ${((k + 1) * 100) / n}%`
            )
            .join(", ")})`;
    const hatch =
      "repeating-linear-gradient(45deg, rgba(255,255,255,0.55) 0 5px, transparent 5px 10px)";
    return {
      gridColumn: `${b.col + 1} / span ${b.span}`,
      gridRow: b.kind === "all" ? "2 / 5" : String(b.row),
      backgroundImage: b.kind === "all" ? `${hatch}, ${grad}` : grad,
      color: n === 1 ? `var(--m${idxs[0]}-fg)` : "var(--ink)",
    };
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

  async function changeTheme(t: Theme) {
    if (!sheet || t === sheet.theme) return;
    setPageMsg("");
    const { data, error } = await supabase
      .from("sheets")
      .update({ theme: t })
      .eq("id", id)
      .select("theme");
    if (error) return setPageMsg(error.message);
    if (!data || data.length === 0)
      return setPageMsg("테마는 시트를 만든 사람만 바꿀 수 있어요.");
    setSheet({ ...sheet, theme: t });
  }

  async function leaveSheet() {
    if (!sheet) return;
    const owner = sheet.owner_id === me;
    const extra = owner
      ? members.length > 1
        ? "방장 자리는 가장 먼저 들어온 참여자에게 넘어가요.\n"
        : "혼자 남은 시트라서 나가면 시트가 삭제돼요.\n"
      : "";
    const ok = window.confirm(
      `"${sheet.name}" 시트에서 나갈까요?\n\n${extra}내가 입력한 불가 날짜와 메모는 모두 삭제돼요.`
    );
    if (!ok) return;
    setPageMsg("");
    const { error } = await supabase.rpc("leave_sheet", { p_sheet: id });
    if (error) return setPageMsg(error.message);
    router.replace("/sheets");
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
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const selectedGroups = selectedDay ? groupsOf(selectedDay) : [];
  const selectedBlocked = selectedDay ? dayInfo(selectedDay).blocked : false;
  const area = "mt-2 h-28 w-full";

  return (
    <Shell>
      {/* 시트 정보 */}
      <section className="card">
        <div className="flex items-start justify-between gap-2">
          <div>
            <Link href="/sheets" className="muted text-sm">
              ← 내 시트 목록
            </Link>
            <h1 className="mt-1 text-2xl font-bold">{sheet.name}</h1>
          </div>
          <button className="btn-sm btn-danger" onClick={leaveSheet}>
            시트 나가기
          </button>
        </div>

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
              <span
                className="dot"
                style={{
                  background: `var(--m${m.color_idx}-bg)`,
                  borderColor: `var(--m${m.color_idx}-fg)`,
                }}
              />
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

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="muted text-sm">시트 테마</span>
          <div className="tabs" style={{ marginBottom: 0 }}>
            {THEMES.map((t) => (
              <button
                key={t.key}
                className={`tab ${sheet.theme === t.key ? "active" : ""}`}
                disabled={!isOwner}
                onClick={() => changeTheme(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
          {!isOwner && (
            <span className="muted text-xs">(방장만 바꿀 수 있어요)</span>
          )}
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

          <div className="cal">
            <div
              className="mb-1 grid grid-cols-7"
              style={{ columnGap: "var(--gap)" }}
            >
              {WEEK.map((w, i) => (
                <div
                  key={w}
                  className={`wk ${i === 0 ? "wk-sun" : i === 6 ? "wk-sat" : ""}`}
                >
                  {w}
                </div>
              ))}
            </div>

            {weeks.map((week, wi) => (
              <div key={wi} className="week">
                <div className="week-cells">
                  {week.map((d, ci) => {
                    if (d === null) return <div key={`e${ci}`} />;
                    const day = ymd(year, month, d);
                    const info = dayInfo(day);
                    const groups = groupsOf(day);
                    const isSel = day === selectedDay;

                    // 마우스를 올리면 보이는 설명 (누가 불가능한지)
                    const tip = [
                      info.blocked ? "[종일 불가]" : "",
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
                          info.blocked ? "blocked" : ""
                        }`}
                      >
                        <span className="day-num">{d}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="week-bars">
                  {weekBars(week).map((b) => (
                    <div
                      key={b.key}
                      className={`bar ${b.kind === "all" ? "bar-all" : ""}`}
                      style={barStyle(b)}
                    >
                      {b.label}
                    </div>
                  ))}
                </div>
              </div>
            ))}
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
                      <b style={{ color: "var(--ink)" }}>{blockText(g.slot)}</b>{" "}
                      · {g.detail.join(", ")}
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