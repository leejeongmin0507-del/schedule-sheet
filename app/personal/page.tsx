"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Shell from "@/components/Shell";
import { SHEET_COLORS, SheetIcon, prefFrom } from "@/components/sheetIcons";

type Slot = "dawn" | "day" | "night" | "allday";
type MySheet = { id: string; name: string; icon: string; color: number };
type Unav = { id: string; sheet_id: string; day: string; slot: Slot; memo: string | null };
type PEvent = { id: string; day: string; slot: Slot; title: string; color_idx: number };
type Item = { key: string; text: string; color: string; slots: Slot[]; personal: boolean };
type EvGroup = { key: string; title: string; color: number; slots: Slot[]; ids: string[] };
const PCOLORS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const pcolor = (n: number) => `rgb(var(--p${n}))`;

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
  const [selDays, setSelDays] = useState<string[]>([]);
  const [multi, setMulti] = useState(false);
  const [color, setColor] = useState(1);
  const [editKey, setEditKey] = useState<string | null>(null);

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
        .select("id, day, slot, title, color_idx")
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
    const out: Item[] = [];
    if (showPersonal) {
      const g: Record<string, Item> = {};
      events
        .filter((e) => e.day === day)
        .forEach((e) => {
          const k = `${e.title}|${e.color_idx}`;
          if (!g[k]) {
            g[k] = { key: `p${k}`, text: e.title, color: pcolor(e.color_idx || 1), slots: [], personal: true };
            out.push(g[k]);
          }
          g[k].slots.push(e.slot);
        });
      out.forEach((it) => (it.text = `${slotsText(it.slots) === "종일" ? "" : slotsText(it.slots) + " "}${it.text}`));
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
        slots: sl,
        personal: false,
      })
    );
    return out;
  }

  function covers(it: Item, s: Slot) {
    return it.slots.includes(s) || it.slots.includes("allday");
  }

  function pickDay(day: string) {
    setMsg("");
    setExportId(null);
    if (multi) {
      setEditKey(null);
      setSelDays((cur) => (cur.includes(day) ? cur.filter((x) => x !== day) : [...cur, day]));
    } else {
      setSelDays([day]);
      setEditKey(null);
    }
  }

  function resetForm() {
    setTitle("");
    setSlots([]);
    setAddSheets([]);
    setEditKey(null);
  }

  function moveMonth(delta: number) {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
    setSelDays([]);
    setMulti(false);
    resetForm();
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
    if (selDays.length === 0 || busy) return;
    const t = title.trim();
    if (!t) return setMsg("일정 이름을 입력해 주십시오.");
    if (slots.length === 0) return setMsg("시간대를 선택해 주십시오.");
    setBusy(true);
    setMsg("");
    try {
      const rows = selDays.flatMap((day) =>
        Array.from(new Set(slots)).map((slot) => ({
          user_id: me,
          day,
          slot,
          title: t,
          color_idx: color,
        }))
      );
      const ins = await supabase.from("personal_events").insert(rows);
      if (ins.error) return setMsg(ins.error.message);
      if (editKey) {
        const old = dayGroups.find((g) => g.key === editKey);
        if (old) {
          const del = await supabase.from("personal_events").delete().in("id", old.ids);
          if (del.error) return setMsg(del.error.message);
        }
      }
      let done = editKey ? "수정되었습니다." : "저장되었습니다.";
      if (addSheets.length > 0) {
        const err = await pushToSheets(
          rows.map((r) => ({ day: r.day, slot: r.slot, title: r.title })),
          addSheets
        );
        if (err) return setMsg(err);
        done = `${done} ${addSheets.length}개 시트에도 반영되었습니다.`;
      }
      resetForm();
      setMsg(done);
      loadMonth();
    } finally {
      setBusy(false);
    }
  }

  async function removeGroup(g: EvGroup) {
    const { error } = await supabase.from("personal_events").delete().in("id", g.ids);
    if (error) return setMsg(error.message);
    if (editKey === g.key) resetForm();
    setMsg("삭제되었습니다. 시트에 이미 반영된 일정은 그대로 남습니다.");
    loadMonth();
  }

  async function exportGroup(g: EvGroup) {
    if (exportSheets.length === 0) return setMsg("반영할 시트를 선택해 주십시오.");
    setBusy(true);
    setMsg("");
    const err = await pushToSheets(
      g.slots.map((slot) => ({ day: oneDay as string, slot, title: g.title })),
      exportSheets
    );
    setBusy(false);
    if (err) return setMsg(err);
    setMsg(`${exportSheets.length}개 시트에 반영되었습니다.`);
    setExportId(null);
    setExportSheets([]);
    loadMonth();
  }

  function startEdit(g: EvGroup) {
    setEditKey(g.key);
    setTitle(g.title);
    setSlots(g.slots);
    setColor(g.color);
    setAddSheets([]);
    setExportId(null);
    setMsg("");
  }

  const oneDay = selDays.length === 1 ? selDays[0] : null;
  const dayGroups: EvGroup[] = [];
  if (oneDay) {
    events
      .filter((e) => e.day === oneDay)
      .forEach((e) => {
        const key = `${e.title}|${e.color_idx}`;
        let g = dayGroups.find((x) => x.key === key);
        if (!g) {
          g = { key, title: e.title, color: e.color_idx || 1, slots: [], ids: [] };
          dayGroups.push(g);
        }
        g.slots.push(e.slot);
        g.ids.push(e.id);
      });
  }
  const dayUnav = unav.filter((x) => x.day === oneDay && sheetById[x.sheet_id]);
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
              const fill = items.find((it) => it.slots.includes("allday") || (["dawn", "day", "night"] as Slot[]).every((x) => it.slots.includes(x)));
              return (
                <button
                  key={day}
                  className={`pcell ${selDays.includes(day) ? "selected" : ""} ${fill ? "filled" : ""}`}
                  style={
                    fill
                      ? { background: `color-mix(in srgb, ${fill.color} 32%, var(--cell, var(--card)))` }
                      : undefined
                  }
                  onClick={() => pickDay(day)}
                >
                  <span className="phead">
                    <span className="day-num">{d}</span>
                    {items.length > 0 && (
                      <span className="pstrip">
                        {(["dawn", "day", "night"] as Slot[]).map((sl) => {
                          const it = items.find((x) => covers(x, sl));
                          return <i key={sl} style={it ? { background: it.color } : undefined} />;
                        })}
                      </span>
                    )}
                  </span>
                  {items.slice(0, 3).map((it) => {
                    const all = it.slots.includes("allday");
                    return (
                      <span
                        key={it.key}
                        className={`pchip ${all ? "pchip-all" : ""}`}
                        style={{
                          background: `color-mix(in srgb, ${it.color} ${all ? 55 : 24}%, var(--card))`,
                          borderLeft: `3px solid ${it.color}`,
                        }}
                      >
                        {it.text}
                      </span>
                    );
                  })}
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
            <div className="flex items-center justify-between gap-2">
              <h2 className="card-title">
                {selDays.length === 0 ? "일정 입력" : selDays.length === 1 ? selDays[0] : `${selDays.length}일 선택됨`}
              </h2>
              {!multi && (
                <button
                  className="btn-sm"
                  onClick={() => {
                    setMulti(true);
                    setEditKey(null);
                  }}
                >
                  여러 날짜 선택
                </button>
              )}
            </div>
            {multi && (
              <p className="muted mt-1 text-xs">
                달력에서 날짜를 눌러 선택하거나 해제할 수 있습니다.
              </p>
            )}
            {selDays.length === 0 && (
              <p className="muted mt-1 text-sm">
                달력에서 날짜를 누르면 개인 일정을 입력하고 원하는 시트에 반영할 수 있습니다.
              </p>
            )}
            {selDays.length > 0 && (
              <div className="mt-2">
                {oneDay && daySheetIds.length > 0 && (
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
                {oneDay && dayGroups.length > 0 && (
                  <ul className="p-list mt-2">
                    {dayGroups.map((g) => (
                      <li key={g.key} className="p-ev">
                        <div className="p-ev-row">
                          <span className="p-dot" style={{ background: pcolor(g.color) }} />
                          <b>{g.title}</b>
                          <span className="muted">{slotsText(g.slots)}</span>
                          <span className="grow" />
                          <button className="btn-sm" onClick={() => startEdit(g)}>
                            수정
                          </button>
                          <button
                            className="btn-sm"
                            onClick={() => {
                              setExportId(exportId === g.key ? null : g.key);
                              setExportSheets([]);
                            }}
                          >
                            시트에 반영
                          </button>
                          <button className="btn-sm btn-danger" onClick={() => removeGroup(g)}>
                            삭제
                          </button>
                        </div>
                        {exportId === g.key && (
                          <div className="p-export">
                            {sheetChecks(exportSheets, setExportSheets)}
                            <button
                              className="btn-primary mt-2"
                              disabled={busy}
                              onClick={() => exportGroup(g)}
                            >
                              선택한 시트에 반영
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <p className="mt-4 text-sm font-bold">{editKey ? "일정 수정" : "새 개인 일정"}</p>
                {selDays.length > 1 && (
                  <p className="muted text-xs">선택한 {selDays.length}일에 같은 일정이 저장됩니다.</p>
                )}
                <input
                  className="mt-2 w-full"
                  placeholder="(예: 아르바이트)"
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
                <p className="mt-3 text-sm font-bold">색</p>
                <div className="p-colors">
                  {PCOLORS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-label={`색 ${n}`}
                      className={color === n ? "on" : ""}
                      style={{ background: pcolor(n) }}
                      onClick={() => setColor(n)}
                    />
                  ))}
                </div>
                <p className="mt-3 text-sm font-bold">바로 반영할 시트 (선택)</p>
                <div className="mt-1">{sheetChecks(addSheets, setAddSheets)}</div>
                <div className="mt-3 flex items-center gap-3">
                  <button className="btn-primary" disabled={busy} onClick={addEvent}>
                    {editKey ? "수정 저장" : "저장"}
                  </button>
                  {editKey && (
                    <button className="btn-sm" onClick={resetForm}>
                      수정 취소
                    </button>
                  )}
                  {multi && (
                    <button
                      className="btn-sm"
                      onClick={() => {
                        setMulti(false);
                        setSelDays((c) => c.slice(-1));
                      }}
                    >
                      여러 날짜 선택 끝내기
                    </button>
                  )}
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
