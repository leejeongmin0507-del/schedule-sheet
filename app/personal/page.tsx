"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Shell from "@/components/Shell";
import { SHEET_COLORS, SheetIcon, prefFrom } from "@/components/sheetIcons";

type Slot = "dawn" | "day" | "night" | "allday";
type MySheet = { id: string; name: string; icon: string; color: number };
type Unav = { id: string; sheet_id: string; day: string; slot: Slot; memo: string | null };
type PEvent = { id: string; day: string; slot: Slot; title: string };

const SLOTS: { key: Slot; label: string }[] = [
  { key: "dawn", label: "새벽" },
  { key: "day", label: "낮" },
  { key: "night", label: "밤" },
  { key: "allday", label: "종일" },
];
const SLOT_ORDER: Slot[] = ["allday", "dawn", "day", "night"];
const slotLabel = (s: Slot) => SLOTS.find((x) => x.key === s)?.label ?? "";
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function slotsText(slots: Slot[]) {
  if (slots.includes("allday")) return "종일";
  if (["dawn", "day", "night"].every((x) => slots.includes(x as Slot))) return "종일";
  return SLOT_ORDER.filter((s) => slots.includes(s)).map(slotLabel).join("·");
}

function nextSlots(cur: Slot[], slot: Slot): Slot[] {
  if (slot === "allday") return cur.includes("allday") ? [] : ["allday"];
  const without = cur.filter((x) => x !== "allday");
  return without.includes(slot)
    ? without.filter((x) => x !== slot)
    : [...without, slot];
}

export default function PersonalPage() {
  const router = useRouter();
  const today = new Date();
  const [me, setMe] = useState("");
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [sheets, setSheets] = useState<MySheet[]>([]);
  const [unav, setUnav] = useState<Unav[]>([]);
  const [events, setEvents] = useState<PEvent[]>([]);
  const [showPersonal, setShowPersonal] = useState(true);
  const [hidden, setHidden] = useState<string[]>([]);
  const [viewLoaded, setViewLoaded] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [addSheets, setAddSheets] = useState<string[]>([]);
  const [exportId, setExportId] = useState<string | null>(null);
  const [exportSheets, setExportSheets] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const monthKey = `${year}-${pad(month + 1)}`;

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/");
      const uid = data.session.user.id;
      setMe(uid);
      try {
        const raw = localStorage.getItem(`ss-personal-view-${uid}`);
        if (raw) {
          const v = JSON.parse(raw);
          if (typeof v.showPersonal === "boolean") setShowPersonal(v.showPersonal);
          if (Array.isArray(v.hidden)) setHidden(v.hidden.filter((x: unknown) => typeof x === "string"));
        }
      } catch {}
      setViewLoaded(true);
      const { data: rows } = await supabase
        .from("members")
        .select("sheet_id, sheets(name, icon, color)")
        .eq("user_id", uid);
      const list: MySheet[] = ((rows as unknown as {
        sheet_id: string;
        sheets: { name: string; icon: string | null; color: number | null } | null;
      }[]) ?? [])
        .filter((r) => r.sheets)
        .map((r) => {
          const p = prefFrom(r.sheet_id, r.sheets!.icon, r.sheets!.color);
          return { id: r.sheet_id, name: r.sheets!.name, icon: p.icon, color: p.color };
        });
      setSheets(list);
    });
  }, [router]);

  useEffect(() => {
    if (!viewLoaded || !me) return;
    try {
      localStorage.setItem(
        `ss-personal-view-${me}`,
        JSON.stringify({ showPersonal, hidden })
      );
    } catch {}
  }, [viewLoaded, me, showPersonal, hidden]);

  const loadMonth = useCallback(async () => {
    if (!me) return;
    const start = `${monthKey}-01`;
    const next = month === 11 ? ymd(year + 1, 0, 1) : ymd(year, month + 1, 1);
    const [u, p] = await Promise.all([
      supabase
        .from("unavailable")
        .select("id, sheet_id, day, slot, memo")
        .eq("user_id", me)
        .gte("day", start)
        .lt("day", next),
      supabase
        .from("personal_events")
        .select("id, day, slot, title")
        .eq("user_id", me)
        .gte("day", start)
        .lt("day", next)
        .order("created_at"),
    ]);
    setUnav((u.data as Unav[]) ?? []);
    if (p.error) setMsg(p.error.message);
    setEvents((p.data as PEvent[]) ?? []);
  }, [me, monthKey, month, year]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  const sheetById = useMemo(() => {
    const m: Record<string, MySheet> = {};
    sheets.forEach((s) => (m[s.id] = s));
    return m;
  }, [sheets]);

  const firstDow = new Date(year, month, 1).getDay();
  const daysIn = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: daysIn }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  function itemsOf(day: string) {
    const out: { key: string; text: string; color: string; personal: boolean }[] = [];
    if (showPersonal) {
      events
        .filter((e) => e.day === day)
        .forEach((e) =>
          out.push({
            key: `p${e.id}`,
            text: `${slotLabel(e.slot)} ${e.title}`,
            color: "var(--accent)",
            personal: true,
          })
        );
    }
    const bySheet: Record<string, Slot[]> = {};
    unav
      .filter((x) => x.day === day && !hidden.includes(x.sheet_id) && sheetById[x.sheet_id])
      .forEach((x) => (bySheet[x.sheet_id] = [...(bySheet[x.sheet_id] ?? []), x.slot]));
    Object.entries(bySheet).forEach(([sid, sl]) =>
      out.push({
        key: `s${sid}`,
        text: `${sheetById[sid].name} ${slotsText(sl)}`,
        color: SHEET_COLORS[sheetById[sid].color] ?? SHEET_COLORS[0],
        personal: false,
      })
    );
    return out;
  }

  function moveMonth(delta: number) {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
    setSelectedDay(null);
    setExportId(null);
  }

  function toggleIn(list: string[], v: string) {
    return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  }

  async function pushToSheets(
    evs: { day: string; slot: Slot; title: string }[],
    sheetIds: string[]
  ): Promise<string | null> {
    const days = Array.from(new Set(evs.map((e) => e.day)));
    for (const sid of sheetIds) {
      const { data: ex, error } = await supabase
        .from("unavailable")
        .select("day, slot")
        .eq("sheet_id", sid)
        .eq("user_id", me)
        .in("day", days);
      if (error) return error.message;
      const has: Record<string, Slot[]> = {};
      (ex ?? []).forEach((r: { day: string; slot: Slot }) => {
        has[r.day] = [...(has[r.day] ?? []), r.slot];
      });
      const delDays: string[] = [];
      const rows: { sheet_id: string; user_id: string; day: string; slot: Slot; memo: string | null }[] = [];
      days.forEach((day) => {
        const mine = has[day] ?? [];
        if (mine.includes("allday")) return;
        const dayEvs = evs.filter((e) => e.day === day);
        const memo =
          Array.from(new Set(dayEvs.map((e) => e.title))).join(", ").slice(0, 100) || null;
        if (dayEvs.some((e) => e.slot === "allday")) {
          if (mine.length > 0) delDays.push(day);
          rows.push({ sheet_id: sid, user_id: me, day, slot: "allday", memo });
          return;
        }
        Array.from(new Set(dayEvs.map((e) => e.slot))).forEach((slot) => {
          if (!mine.includes(slot))
            rows.push({ sheet_id: sid, user_id: me, day, slot, memo });
        });
      });
      if (delDays.length > 0) {
        const del = await supabase
          .from("unavailable")
          .delete()
          .eq("sheet_id", sid)
          .eq("user_id", me)
          .in("day", delDays);
        if (del.error) return del.error.message;
      }
      if (rows.length > 0) {
        const ins = await supabase.from("unavailable").insert(rows);
        if (ins.error) return ins.error.message;
      }
    }
    return null;
  }

  async function addEvent() {
    if (!selectedDay || busy) return;
    const t = title.trim();
    if (!t) return setMsg("일정 이름을 입력해 주십시오.");
    if (slots.length === 0) return setMsg("시간대를 선택해 주십시오.");
    setBusy(true);
    setMsg("");
    try {
      const rows = Array.from(new Set(slots)).map((slot) => ({
        user_id: me,
        day: selectedDay,
        slot,
        title: t,
      }));
      const ins = await supabase.from("personal_events").insert(rows);
      if (ins.error) return setMsg(ins.error.message);
      if (addSheets.length > 0) {
        const err = await pushToSheets(
          rows.map((r) => ({ day: r.day, slot: r.slot, title: r.title })),
          addSheets
        );
        if (err) return setMsg(err);
      }
      setTitle("");
      setSlots([]);
      setAddSheets([]);
      setMsg(
        addSheets.length > 0
          ? `저장하고 ${addSheets.length}개 시트에 반영했습니다.`
          : "저장했습니다."
      );
      loadMonth();
    } finally {
      setBusy(false);
    }
  }

  async function removeEvent(id: string) {
    const { error } = await supabase.from("personal_events").delete().eq("id", id);
    if (error) return setMsg(error.message);
    setMsg("삭제했습니다. 시트에 이미 반영한 일정은 그대로 남습니다.");
    loadMonth();
  }

  async function exportEvent(e: PEvent) {
    if (exportSheets.length === 0) return setMsg("반영할 시트를 선택해 주십시오.");
    setBusy(true);
    setMsg("");
    const err = await pushToSheets([{ day: e.day, slot: e.slot, title: e.title }], exportSheets);
    setBusy(false);
    if (err) return setMsg(err);
    setMsg(`${exportSheets.length}개 시트에 반영했습니다.`);
    setExportId(null);
    setExportSheets([]);
    loadMonth();
  }

  const dayEvents = events.filter((e) => e.day === selectedDay);
  const dayUnav = unav.filter((x) => x.day === selectedDay && sheetById[x.sheet_id]);
  const daySheetIds = Array.from(new Set(dayUnav.map((x) => x.sheet_id)));

  const sheetChecks = (value: string[], set: (v: string[]) => void) => (
    <div className="p-checks">
      {sheets.length === 0 && <span className="muted text-sm">참여 중인 시트가 없습니다.</span>}
      {sheets.map((s) => (
        <label key={s.id} className="p-check">
          <input
            type="checkbox"
            checked={value.includes(s.id)}
            onChange={() => set(toggleIn(value, s.id))}
          />
          <SheetIcon icon={s.icon} color={s.color} size={20} />
          <span>{s.name}</span>
        </label>
      ))}
    </div>
  );

  return (
    <Shell>
      <div className="personal-grid">
        <section className="card p-cal">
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
          <div className="pcal-head">
            {WEEK.map((w, i) => (
              <div key={w} className={`wk ${i === 0 ? "wk-sun" : i === 6 ? "wk-sat" : ""}`}>
                {w}
              </div>
            ))}
          </div>
          <div className="pcal">
            {cells.map((d, i) => {
              if (d === null) return <div key={`e${i}`} />;
              const day = ymd(year, month, d);
              const items = itemsOf(day);
              return (
                <button
                  key={day}
                  className={`pcell ${day === selectedDay ? "selected" : ""}`}
                  onClick={() => {
                    setSelectedDay(day);
                    setMsg("");
                    setExportId(null);
                  }}
                >
                  <span className="day-num">{d}</span>
                  {items.slice(0, 3).map((it) => (
                    <span
                      key={it.key}
                      className="pchip"
                      style={{
                        background: it.personal
                          ? "var(--accent)"
                          : `color-mix(in srgb, ${it.color} 22%, var(--card))`,
                        color: it.personal ? "var(--accent-ink)" : "var(--ink)",
                        borderLeft: it.personal ? "none" : `3px solid ${it.color}`,
                      }}
                    >
                      {it.text}
                    </span>
                  ))}
                  {items.length > 3 && <span className="pmore">+{items.length - 3}</span>}
                </button>
              );
            })}
          </div>
        </section>

        <aside className="p-side">
          <section className="card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="card-title">표시할 일정</h2>
              <div className="flex gap-2">
                <button
                  className="btn-sm"
                  onClick={() => {
                    setShowPersonal(true);
                    setHidden([]);
                  }}
                >
                  전체 선택
                </button>
                <button
                  className="btn-sm"
                  onClick={() => {
                    setShowPersonal(false);
                    setHidden(sheets.map((x) => x.id));
                  }}
                >
                  전체 해제
                </button>
              </div>
            </div>
            <div className="p-checks mt-2">
              <label className="p-check">
                <input
                  type="checkbox"
                  checked={showPersonal}
                  onChange={() => setShowPersonal(!showPersonal)}
                />
                <span className="p-dot" style={{ background: "var(--accent)" }} />
                <span>개인 일정</span>
              </label>
              {sheets.map((s) => (
                <label key={s.id} className="p-check">
                  <input
                    type="checkbox"
                    checked={!hidden.includes(s.id)}
                    onChange={() => setHidden(toggleIn(hidden, s.id))}
                  />
                  <SheetIcon icon={s.icon} color={s.color} size={20} />
                  <span>{s.name}</span>
                </label>
              ))}
            </div>
            <p className="muted mt-2 text-xs">
              본인 일정만 표시됩니다.
            </p>
          </section>

          <section className="card">
            <h2 className="card-title">{selectedDay ?? "일정 입력"}</h2>
            {!selectedDay && (
              <p className="muted mt-1 text-sm">
                달력에서 날짜를 누르면 개인 일정을 입력하고 원하는 시트에 반영할 수
                있습니다.
              </p>
            )}
            {selectedDay && (
              <div className="mt-2">
                {daySheetIds.length > 0 && (
                  <ul className="p-list">
                    {daySheetIds.map((sid) => (
                      <li key={sid}>
                        <SheetIcon icon={sheetById[sid].icon} color={sheetById[sid].color} size={20} />
                        <b>{sheetById[sid].name}</b>
                        <span className="muted">
                          {slotsText(dayUnav.filter((x) => x.sheet_id === sid).map((x) => x.slot))} 불가
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {dayEvents.length > 0 && (
                  <ul className="p-list mt-2">
                    {dayEvents.map((e) => (
                      <li key={e.id} className="p-ev">
                        <div className="p-ev-row">
                          <span className="p-dot" style={{ background: "var(--accent)" }} />
                          <b>{e.title}</b>
                          <span className="muted">{slotLabel(e.slot)}</span>
                          <span className="grow" />
                          <button
                            className="btn-sm"
                            onClick={() => {
                              setExportId(exportId === e.id ? null : e.id);
                              setExportSheets([]);
                            }}
                          >
                            시트에 반영
                          </button>
                          <button className="btn-sm btn-danger" onClick={() => removeEvent(e.id)}>
                            삭제
                          </button>
                        </div>
                        {exportId === e.id && (
                          <div className="p-export">
                            {sheetChecks(exportSheets, setExportSheets)}
                            <button
                              className="btn-primary mt-2"
                              disabled={busy}
                              onClick={() => exportEvent(e)}
                            >
                              선택한 시트에 반영
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <p className="mt-4 text-sm font-bold">새 개인 일정</p>
                <input
                  className="mt-2 w-full"
                  placeholder="일정 이름 (예: 아르바이트)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={100}
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {SLOTS.map((s) => (
                    <button
                      key={s.key}
                      className={slots.includes(s.key) ? "on" : ""}
                      onClick={() => setSlots(nextSlots(slots, s.key))}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-sm font-bold">바로 반영할 시트 (선택)</p>
                <div className="mt-1">{sheetChecks(addSheets, setAddSheets)}</div>
                <div className="mt-3 flex items-center gap-3">
                  <button className="btn-primary" disabled={busy} onClick={addEvent}>
                    저장
                  </button>
                </div>
              </div>
            )}
            {msg && <p className="muted mt-2 text-sm">{msg}</p>}
          </section>
        </aside>
      </div>
    </Shell>
  );
}
