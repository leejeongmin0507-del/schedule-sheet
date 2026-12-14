"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Shell from "@/components/Shell";
import { IconPicker, SheetIcon, prefFrom, type SheetPref } from "@/components/sheetIcons";
import ImportPanel from "./ImportPanel";
import InvitePanel from "@/components/InvitePanel";
import { createPortal } from "react-dom";
import { usePrefs } from "@/lib/profile";
import {
  LANES,
  cudColor,
  cudNodes,
  fullRunNodes,
  fullRuns,
  pictRows,
  type Lane as PLane,
} from "@/components/pict";

type Slot = "dawn" | "day" | "night" | "allday";
type Lane = PLane;
type Theme = "soft" | "mono" | "beige" | "dark";
type Sheet = {
  name: string;
  code: string;
  max_members: number;
  owner_id: string;
  theme: Theme;
  palette: number;
  icon: string | null;
  color: number | null;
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
type UserDay = { full: boolean; lanes: Lane[] };
type DayInfo = {
  blocked: boolean;
  anyFull: boolean;
  users: string[];
  perUser: Record<string, UserDay>;
};
type Bar = {
  key: string;
  kind: "gray" | "full" | "slot";
  col: number;
  span: number;
  row?: number;
  user?: string;
  users?: string[];
  capL?: boolean;
  capR?: boolean;
};

const SLOTS: { key: Slot; label: string; short: string }[] = [
  { key: "dawn", label: "새벽", short: "새벽" },
  { key: "day", label: "낮", short: "낮" },
  { key: "night", label: "밤", short: "밤" },
  { key: "allday", label: "하루종일 불가", short: "종일" },
];
const GROUP_ORDER: Slot[] = ["allday", "dawn", "day", "night"];
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

type Ev = { id: string; day: string; title: string; start_time: string | null; icon: string };
const EV_ICONS: { k: string; label: string }[] = [
  { k: "flag", label: "깃발" },
  { k: "pushpin", label: "압정" },
  { k: "mappin", label: "위치" },
  { k: "dog", label: "강아지" },
];
const evTimeText = (t: string | null) => (t ? t.slice(0, 5) : "");

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const slotShort = (s: Slot) => SLOTS.find((x) => x.key === s)?.short ?? "";
const blockText = (s: Slot) => `${slotShort(s)} 불가`;

export default function SheetPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [avatars, setAvatars] = useState<Record<string, string>>({});
  const [me, setMe] = useState("");
  const [error, setError] = useState("");
  const [pageMsg, setPageMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [iconOpen, setIconOpen] = useState(false);

  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const [entries, setEntries] = useState<Entry[]>([]);
  const savingRef = useRef(false);

  const prefs = usePrefs();
  const cud = prefs.cud;
  const pict = prefs.marks === "pict";
  const [addMode, setAddMode] = useState(false);
  const [multiDays, setMultiDays] = useState<string[]>([]);
  const [draft, setDraft] = useState<Record<string, Lane[]>>({});
  const [draftMemo, setDraftMemo] = useState<Record<string, string>>({});
  const [navSlot, setNavSlot] = useState<HTMLElement | null>(null);
  const [memoMode, setMemoMode] = useState<"keep" | "append" | "replace">("keep");
  const [bulkMemo, setBulkMemo] = useState("");
  const [bulkMsg, setBulkMsg] = useState("");
  useEffect(() => {
    setNavSlot(document.getElementById("nav-slot"));
  }, []);
  useEffect(() => {
    if (multiDays.length === 0) return;
    const h = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || !t.closest) return;
      if (t.closest(".cal-cell,.area-day,.ev-card,.pop-side,button,input,textarea,select,a,label,.nav")) return;
      setMultiDays([]);
      setDraft({});
      setDraftMemo({});
      setBulkMemo("");
      setAddMode(false);
    };
    document.addEventListener("click", h);
    return () => document.removeEventListener("click", h);
  }, [multiDays.length]);

  const [events, setEvents] = useState<Ev[]>([]);
  const [evEdit, setEvEdit] = useState<string | null>(null);
  const [evIcon, setEvIcon] = useState("pushpin");
  const [evTitle, setEvTitle] = useState("");
  const [evTime, setEvTime] = useState("");
  const [evMsg, setEvMsg] = useState("");

  const [personalNote, setPersonalNote] = useState("");
  const [personalMsg, setPersonalMsg] = useState("");
  const [otherNotes, setOtherNotes] = useState<Note[]>([]);

  const monthKey = `${year}-${pad(month + 1)}`;

  const loadEvents = useCallback(async () => {
    const { data } = await supabase
      .from("confirmed_events")
      .select("id, day, title, start_time, icon")
      .eq("sheet_id", id)
      .order("day")
      .order("start_time", { nullsFirst: true });
    setEvents((data as Ev[]) ?? []);
  }, [id]);

  const loadMembers = useCallback(async () => {
    const { data: m } = await supabase
      .from("members")
      .select("user_id, nickname, color_idx")
      .eq("sheet_id", id)
      .order("joined_at");
    const list = (m as Member[]) ?? [];
    setMembers(list);
    if (list.length > 0) {
      const { data: ps } = await supabase
        .from("profiles")
        .select("user_id, avatar_url")
        .in(
          "user_id",
          list.map((x) => x.user_id)
        );
      const map: Record<string, string> = {};
      (ps ?? []).forEach((r: { user_id: string; avatar_url: string | null }) => {
        if (r.avatar_url) map[r.user_id] = r.avatar_url;
      });
      setAvatars(map);
    }
  }, [id]);

  async function renameSheet() {
    if (!sheet) return;
    const input = window.prompt("새 시트 이름을 입력하십시오", sheet.name);
    if (input === null) return;
    const newName = input.trim();
    if (!newName || newName === sheet.name) return;
    setPageMsg("");
    const { data, error } = await supabase
      .from("sheets")
      .update({ name: newName })
      .eq("id", id)
      .select();
    if (error) return setPageMsg(error.message);
    if (!data || data.length === 0)
      return setPageMsg("이름을 변경하지 못했습니다. 방장만 변경할 수 있습니다.");
    setSheet({ ...sheet, name: newName });
  }

  async function renameMe() {
    const cur = members.find((m) => m.user_id === me)?.nickname ?? "";
    const input = window.prompt("새 닉네임을 입력하십시오 (최대 10자)", cur);
    if (input === null) return;
    const nick = input.trim();
    if (!nick || nick === cur) return;
    if (nick.length > 10) return setPageMsg("닉네임은 10자 이하로 입력해 주십시오.");
    setPageMsg("");
    const { error } = await supabase.rpc("rename_member", { p_sheet: id, p_nickname: nick });
    if (error) {
      return setPageMsg(
        error.message.includes("duplicate_nick")
          ? "이미 이 시트에서 사용 중인 닉네임입니다."
          : error.message
      );
    }
    setMembers((list) => list.map((m) => (m.user_id === me ? { ...m, nickname: nick } : m)));
  }

  async function changeIcon(p: SheetPref) {
    if (!sheet) return;
    setSheet({ ...sheet, icon: p.icon, color: p.color });
    const { error } = await supabase
      .from("sheets")
      .update({ icon: p.icon, color: p.color })
      .eq("id", id);
    if (error) setPageMsg("아이콘을 저장하지 못했습니다.");
  }

  function mark(uid: string, idx: number, size = 18) {
    const url = avatars[uid];
    const ringColor = cud ? "#000" : `rgb(var(--p${idx}))`;
    if (url)
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          className="avatar-img"
          style={{
            width: size,
            height: size,
            boxShadow: `0 0 0 2px ${ringColor}`,
          }}
        />
      );
    return <span className="dot" style={{ background: ringColor }} />;
  }

  useEffect(() => {
    async function init() {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return router.replace("/");
      setMe(s.session.user.id);

      const { data, error } = await supabase
        .from("sheets")
        .select("name, code, max_members, owner_id, theme, palette, icon, color")
        .eq("id", id)
        .single();
      if (error || !data) return setError("시트를 찾을 수 없습니다.");
      setSheet(data as Sheet);
      await loadMembers();
      await loadEvents();
    }
    init();
  }, [id, router, loadMembers, loadEvents]);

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

  // 색 번호 순서로 정렬
  function byColor(users: string[]) {
    return [...users].sort((a, b) => (colorOf[a] ?? 9) - (colorOf[b] ?? 9));
  }

  // 하루 단위 정보
  function dayInfo(day: string): DayInfo {
    const list = byDay[day] ?? [];
    const perUser: Record<string, UserDay> = {};
    list.forEach((e) => {
      if (!perUser[e.user_id]) perUser[e.user_id] = { full: false, lanes: [] };
      const p = perUser[e.user_id];
      if (e.slot === "allday") p.full = true;
      else if (!p.lanes.includes(e.slot)) p.lanes.push(e.slot);
    });
    // 새벽·낮·밤을 한 사람이 모두 고르면 그 사람은 종일 불가
    Object.values(perUser).forEach((p) => {
      if (LANES.every((l) => p.lanes.includes(l))) p.full = true;
    });
    const users = byColor(Object.keys(perUser));
    const anyFull = users.some((u) => perUser[u].full);
    // 누구 한 명이라도 종일 불가이거나, 새벽·낮·밤이 각각 누군가에게 불가능하면 종일 불가
    const blocked =
      anyFull ||
      LANES.every((l) => users.some((u) => perUser[u].lanes.includes(l)));
    return { blocked, anyFull, users, perUser };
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

  // 한 주(7칸)에서 색 층 만들기: 사람마다 따로 이어져요
  function weekBars(week: (number | null)[]): Bar[] {
    const infos: (DayInfo | null)[] = week.map((d) =>
      d === null ? null : dayInfo(ymd(year, month, d))
    );
    const bars: Bar[] = [];

    const run = (
      test: (inf: DayInfo) => boolean,
      make: (col: number, span: number) => void
    ) => {
      let c = 0;
      while (c < 7) {
        const inf = infos[c];
        if (inf && test(inf)) {
          let end = c;
          while (end + 1 < 7) {
            const nx = infos[end + 1];
            if (nx && test(nx)) end++;
            else break;
          }
          make(c, end - c + 1);
          c = end + 1;
        } else c++;
      }
    };

    const order = byColor(members.map((m) => m.user_id));

    // 1) 여러 명이 시간대를 나눠 채워서 종일 불가가 된 날: 회색
    run(
      (inf) => inf.blocked && !inf.anyFull,
      (col, span) => bars.push({ key: `gray-${col}`, kind: "gray", col, span })
    );

    // 2) 종일 불가인 사람: 그 사람 색으로 칸을 꽉 채움
    order.forEach((u) =>
      run(
        (inf) => !!inf.perUser[u] && inf.perUser[u].full,
        (col, span) =>
          bars.push({ key: `full-${u}-${col}`, kind: "full", col, span, user: u })
      )
    );

    // 3) 새벽 / 낮 / 밤 불가 막대 (종일 불가인 날에도 보여요)
    //    같은 시간대에 같은 사람이 이어지면 막대가 칸을 뚫고 이어져요.
    //    겹치는 사람이 없으면 (예: 9일은 A, 10일은 B) 이어지지 않아요.
    //    같은 날 둘 이상이 겹치면 색이 크게 섞이고, 전원이면 회색이에요.
    LANES.forEach((lane, li) => {
      const sets: string[][] = infos.map((inf) =>
        !inf
          ? []
          : order.filter((u) => {
              const p = inf.perUser[u];
              return !!p && !p.full && p.lanes.includes(lane);
            })
      );
      const linked = (c: number) =>
        c > 0 &&
        sets[c].length > 0 &&
        sets[c - 1].length > 0 &&
        sets[c].some((u) => sets[c - 1].includes(u));

      let c = 0;
      while (c < 7) {
        if (sets[c].length === 0) {
          c++;
          continue;
        }
        // 이어지는 한 덩어리(chain) 찾기
        let chainEnd = c;
        while (chainEnd + 1 < 7 && linked(chainEnd + 1)) chainEnd++;
        // 덩어리 안에서 같은 사람들끼리 묶어 막대 조각 만들기
        let k = c;
        while (k <= chainEnd) {
          let e = k;
          while (e + 1 <= chainEnd && sets[e + 1].join(",") === sets[k].join(","))
            e++;
          bars.push({
            key: `${lane}-${k}`,
            kind: "slot",
            col: k,
            span: e - k + 1,
            row: li + 2,
            users: sets[k],
            capL: k === c,
            capR: e === chainEnd,
          });
          k = e + 1;
        }
        c = chainEnd + 1;
      }
    });

    return bars;
  }

  function cudMarks(week: (number | null)[]) {
    const out: React.ReactNode[] = [];
    week.forEach((d, c) => {
      if (d === null) return;
      const info = dayInfo(ymd(year, month, d));
      const n = info.users.length;
      if (n === 0) return;
      const lanes = LANES.filter((l) =>
        info.users.some((u) => !info.perUser[u].full && info.perUser[u].lanes.includes(l))
      );
      out.push(...cudNodes(c, lanes, n, info.blocked, `c${c}`));
    });
    return out;
  }

  function fullMarks(week: (number | null)[]) {
    const perCol = week.map((d) => {
      if (d === null) return [] as string[];
      const info = dayInfo(ymd(year, month, d));
      return info.users.filter((u) => info.perUser[u].full);
    });
    return fullRunNodes(
      fullRuns(perCol, (u) => colorOf[u] ?? 1),
      "fr"
    );
  }

  function pictMarks(week: (number | null)[]) {
    const out: React.ReactNode[] = [];
    week.forEach((d, c) => {
      if (d === null) return;
      const info = dayInfo(ymd(year, month, d));
      const users = info.users
        .filter((u) => !info.perUser[u].full && info.perUser[u].lanes.length > 0)
        .map((u) => ({
          id: u,
          idx: colorOf[u] ?? 1,
          lanes: info.perUser[u].lanes,
          color: `rgb(var(--p${colorOf[u] ?? 1}))`,
        }));
      if (users.length === 0) return;
      out.push(...pictRows(c, users, "var(--multi)", `p${c}`));
    });
    return out;
  }

  function moveMonth(delta: number) {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }

  const bulkDays = [...multiDays].sort();

  function slotStatus(slot: Slot): "all" | "none" | "some" {
    const need: Lane[] = slot === "allday" ? LANES : [slot];
    let have = 0;
    let total = 0;
    bulkDays.forEach((d) => {
      need.forEach((l) => {
        total++;
        if ((draft[d] ?? []).includes(l)) have++;
      });
    });
    if (total === 0 || have === 0) return "none";
    return have === total ? "all" : "some";
  }

  function toggleBulkSlot(slot: Slot) {
    const need: Lane[] = slot === "allday" ? LANES : [slot];
    const remove = slotStatus(slot) === "all";
    setBulkMsg("");
    setDraft((prev) => {
      const next = { ...prev };
      bulkDays.forEach((d) => {
        const cur = next[d] ?? [];
        next[d] = remove
          ? cur.filter((l) => !need.includes(l))
          : Array.from(new Set([...cur, ...need]));
      });
      return next;
    });
  }

  function mineOn(day: string) {
    const mine = (byDay[day] ?? []).filter((e) => e.user_id === me);
    const lanes: Lane[] = [];
    mine.forEach((e) => {
      if (e.slot === "allday") lanes.push(...LANES);
      else lanes.push(e.slot);
    });
    return { lanes: Array.from(new Set(lanes)), memo: mine.find((e) => e.memo)?.memo ?? "" };
  }

  async function selectDays(next: string[]) {
    setMultiDays(next);
    const keepD: Record<string, Lane[]> = {};
    const keepM: Record<string, string> = {};
    const need: string[] = [];
    next.forEach((d) => {
      if (draft[d]) {
        keepD[d] = draft[d];
        keepM[d] = draftMemo[d] ?? "";
      } else if (d.startsWith(monthKey)) {
        const m = mineOn(d);
        keepD[d] = m.lanes;
        keepM[d] = m.memo;
      } else need.push(d);
    });
    setDraft(keepD);
    setDraftMemo(keepM);
    setBulkMemo(next.length === 1 ? (keepM[next[0]] ?? "") : "");
    if (need.length > 0) {
      const got = await supabase
        .from("unavailable")
        .select("day, slot, memo")
        .eq("sheet_id", id)
        .eq("user_id", me)
        .in("day", need);
      const dd: Record<string, Lane[]> = {};
      const mm: Record<string, string> = {};
      need.forEach((d) => {
        dd[d] = [];
        mm[d] = "";
      });
      (got.data ?? []).forEach((r: { day: string; slot: Slot; memo: string | null }) => {
        if (r.slot === "allday") dd[r.day] = Array.from(new Set([...dd[r.day], ...LANES]));
        else dd[r.day] = Array.from(new Set([...dd[r.day], r.slot]));
        if (r.memo) mm[r.day] = r.memo;
      });
      setDraft((p) => ({ ...p, ...dd }));
      setDraftMemo((p) => ({ ...p, ...mm }));
      if (next.length === 1) setBulkMemo(mm[next[0]] ?? "");
    }
  }

  function clearSelection() {
    setMultiDays([]);
    setDraft({});
    setDraftMemo({});
    setBulkMemo("");
    setAddMode(false);
  }

  function onDayClick(day: string) {
    setBulkMsg("");
    if (addMode) {
      const next = multiDays.includes(day)
        ? multiDays.filter((x) => x !== day)
        : [...multiDays, day];
      if (next.length === 0) return clearSelection();
      selectDays(next);
    } else {
      if (multiDays.length === 1 && multiDays[0] === day) return clearSelection();
      selectDaysFresh([day]);
    }
    if (multiDays.length === 0) {
      setTimeout(() => {
        document
          .getElementById("day-panel")
          ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 60);
    }
  }

  function selectDaysFresh(next: string[]) {
    const m = next[0].startsWith(monthKey) ? mineOn(next[0]) : null;
    setMultiDays(next);
    if (m) {
      setDraft({ [next[0]]: m.lanes });
      setDraftMemo({ [next[0]]: m.memo });
      setBulkMemo(m.memo);
    } else {
      setDraft({});
      setDraftMemo({});
      selectDays(next);
    }
  }

  async function applyBulk(remove: boolean) {
    if (savingRef.current) return;
    if (bulkDays.length === 0)
      return setBulkMsg("달력에서 날짜를 선택해 주십시오.");
    if (
      remove &&
      !window.confirm(bulkDays.length === 1
          ? `선택한 날짜(${Number(bulkDays[0].slice(8))}일)의 일정을 모두 삭제하시겠습니까?`
          : `선택한 날짜(${bulkDays.length}일)의 일정을 모두 삭제하시겠습니까?`)
    )
      return;
    savingRef.current = true;
    setBulkMsg("");
    try {
      const typed = bulkMemo.trim();
      const rows: { sheet_id: string; user_id: string; day: string; slot: Slot; memo: string | null }[] = [];
      const finals: Record<string, Lane[]> = {};
      bulkDays.forEach((day) => {
        const lanes = remove ? [] : LANES.filter((l) => (draft[day] ?? []).includes(l));
        finals[day] = lanes;
        if (lanes.length === 0) return;
        const ex = (draftMemo[day] ?? "").trim();
        let text = typed;
        if (bulkDays.length > 1) {
          if (!typed) text = ex;
          else if (memoMode === "keep") text = ex || typed;
          else if (memoMode === "append")
            text = ex ? (ex.split(", ").includes(typed) ? ex : `${ex}, ${typed}`) : typed;
        }
        const memo = text || null;
        const slots: Slot[] = lanes.length === 3 ? ["allday"] : lanes;
        slots.forEach((slot) => rows.push({ sheet_id: id, user_id: me, day, slot, memo }));
      });
      for (let i = 0; i < bulkDays.length; i += 100) {
        const del = await supabase
          .from("unavailable")
          .delete()
          .eq("sheet_id", id)
          .eq("user_id", me)
          .in("day", bulkDays.slice(i, i + 100));
        if (del.error) return setBulkMsg(del.error.message);
      }
      for (let i = 0; i < rows.length; i += 200) {
        const ins = await supabase.from("unavailable").insert(rows.slice(i, i + 200));
        if (ins.error) return setBulkMsg(ins.error.message);
      }
      const count = bulkDays.length;
      await loadMonth();
      if (count > 1) {
        clearSelection();
        setBulkMsg(remove ? `${count}일의 일정이 삭제되었습니다.` : `${count}일의 일정이 저장되었습니다.`);
      } else {
        setDraft(finals);
        setDraftMemo({ [bulkDays[0]]: typed });
        setBulkMsg(remove ? "삭제되었습니다." : "저장되었습니다.");
      }
    } finally {
      savingRef.current = false;
    }
  }

  async function resetMine() {
    if (!sheet) return;
    const ok = window.confirm(
      `[${sheet.name}] 시트에 입력한 일정과 메모를 모두 초기화하시겠습니까?`
    );
    if (!ok) return;
    setPageMsg("");
    const { error } = await supabase
      .from("unavailable")
      .delete()
      .eq("sheet_id", id)
      .eq("user_id", me);
    if (error) return setPageMsg(error.message);
    clearSelection();
    loadMonth();
  }

  async function savePersonal() {
    const { error } = await supabase
      .from("month_notes_personal")
      .upsert(
        { sheet_id: id, user_id: me, month: monthKey, content: personalNote },
        { onConflict: "sheet_id,user_id,month" }
      );
    setPersonalMsg(error ? error.message : "저장됨");
  }

  async function kickMember(userId: string, nickname: string) {
    const ok = window.confirm(
      `"${nickname}" 님을 시트에서 내보내시겠습니까?\n\n이 사용자가 입력한 불가 날짜와 메모가 모두 삭제됩니다.`
    );
    if (!ok) return;
    setPageMsg("");
    const { error } = await supabase.rpc("kick_member", {
      p_sheet: id,
      p_user: userId,
    });
    if (error) return setPageMsg(error.message);
    await loadMembers();
    loadMonth();
  }

  function resetEvForm() {
    setEvEdit(null);
    setEvTitle("");
    setEvTime("");
    setEvIcon("pushpin");
  }

  async function saveEvent() {
    const day = evEdit ? (events.find((e) => e.id === evEdit)?.day ?? "") : bulkDays.length === 1 ? bulkDays[0] : "";
    if (!day) return setEvMsg("달력에서 날짜를 하나 선택해 주십시오.");
    setEvMsg("");
    const row = {
      day,
      title: evTitle.trim(),
      start_time: evTime || null,
      icon: evIcon,
    };
    const { error } = evEdit
      ? await supabase.from("confirmed_events").update(row).eq("id", evEdit)
      : await supabase.from("confirmed_events").insert({ ...row, sheet_id: id });
    if (error) return setEvMsg(error.message);
    resetEvForm();
    await loadEvents();
  }

  function editEvent(e: Ev) {
    setEvEdit(e.id);
    setEvTitle(e.title);
    setEvTime(evTimeText(e.start_time));
    setEvIcon(e.icon);
    setEvMsg("");
  }

  async function deleteEvent(e: Ev) {
    if (!window.confirm("이 확정 일정을 삭제하시겠습니까?")) return;
    const { error } = await supabase.from("confirmed_events").delete().eq("id", e.id);
    if (error) return setEvMsg(error.message);
    if (evEdit === e.id) resetEvForm();
    await loadEvents();
  }

  async function copyInvite() {
    if (!sheet) return;
    const link = `${window.location.origin}/join/${sheet.code}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("이 링크를 복사하여 공유하십시오", link);
    }
  }

  async function leaveSheet() {
    if (!sheet) return;
    const owner = sheet.owner_id === me;
    const extra = owner
      ? members.length > 1
        ? "방장 자리는 가장 먼저 들어온 참여자에게 넘어갑니다.\n"
        : "혼자 남은 시트이므로 나가면 시트가 삭제됩니다.\n"
      : "";
    const ok = window.confirm(
      `[${sheet.name}] 시트에서 나가시겠습니까?\n\n${extra}퇴장 시 등록된 일정과 메모가 모두 삭제됩니다.`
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

  const selectedGroups = bulkDays.length === 1 ? groupsOf(bulkDays[0]) : [];

  return (
    <Shell>
      <div className="sheet-grid">
        {/* 시트 정보 */}
        <section className="card area-info">
          <div className="sheet-head mt-1">
            {isOwner ? (
              <button
                type="button"
                className="sicon-btn"
                title="눌러서 아이콘 변경"
                onClick={() => setIconOpen((v) => !v)}
              >
                <SheetIcon {...prefFrom(id, sheet.icon, sheet.color)} size={40} />
              </button>
            ) : (
              <SheetIcon {...prefFrom(id, sheet.icon, sheet.color)} size={40} />
            )}
            <h1 className="sheet-title" title={sheet.name}>
              {sheet.name}
            </h1>
          </div>
          {isOwner && iconOpen && (
            <div className="mt-2">
              <IconPicker value={prefFrom(id, sheet.icon, sheet.color)} onChange={changeIcon} />
            </div>
          )}
          <p className="info-meta flex flex-wrap items-center gap-2">
            <span>
              공유 코드 <span className="font-mono">{sheet.code}</span>
            </span>
            {isOwner && (
              <button className="btn-sm" onClick={renameSheet}>
                이름 변경
              </button>
            )}
          </p>

          <h3 className="info-h">
            멤버 ({members.length}/{sheet.max_members})
          </h3>
          <ul>
            {members.map((m) => (
              <li key={m.user_id} className="member-row">
                {mark(m.user_id, m.color_idx)}
                <span className="grow truncate">
                  {m.nickname}
                  {m.user_id === sheet.owner_id && (
                    <span className="muted ml-1 text-xs">(방장)</span>
                  )}
                </span>
                {m.user_id === me && (
                  <button onClick={renameMe} className="btn-sm">
                    닉네임 변경
                  </button>
                )}
                {isOwner && m.user_id !== me && (
                  <button
                    onClick={() => kickMember(m.user_id, m.nickname)}
                    className="btn-sm btn-danger"
                  >
                    내보내기
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="info-actions">
            <button className="btn-sm" onClick={copyInvite}>
              {copied ? "복사됨!" : "초대 링크 복사"}
            </button>
            <InvitePanel sheetId={id} />
            <ImportPanel sheetId={id} me={me} onDone={loadMonth} />
          </div>

          {pageMsg && <p className="msg-err mt-2">{pageMsg}</p>}

          <div className="info-foot">
            <button className="btn-sm" onClick={resetMine}>
              내 일정 초기화
            </button>
            <button className="btn-sm btn-danger push-right" onClick={leaveSheet}>
              나가기
            </button>
          </div>
        </section>

        {/* 달력 */}
        <section className="card area-cal">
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
                    const isPicked = multiDays.includes(day);

                    // 마우스를 올리면 보이는 설명 (누가 불가능한지)
                    const dayEvs = events.filter((e) => e.day === day);
                    const tip = [
                      ...dayEvs.map(
                        (e) => `[확정] ${[evTimeText(e.start_time), e.title].filter(Boolean).join(" ")}`.trim()
                      ),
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
                        onClick={() => onDayClick(day)}
                        title={tip || undefined}
                        className={`cal-cell ${isPicked ? "picked" : ""} ${
                          cud && info.blocked ? "cud-fill" : ""
                        }`}
                        style={
                          cud && info.blocked
                            ? { backgroundColor: cudColor(info.users.length) }
                            : undefined
                        }
                      >
                        <span className="day-num">{d}</span>
                        {dayEvs.some((e) => e.icon !== "dog") && (
                          <span className="cell-pins">
                            {dayEvs
                              .filter((e) => e.icon !== "dog")
                              .slice(0, 3)
                              .map((e) => (
                                <i key={e.id} className={`evpin ev-${e.icon}`} />
                              ))}
                            {dayEvs.filter((e) => e.icon !== "dog").length > 3 && (
                              <b>+{dayEvs.filter((e) => e.icon !== "dog").length - 3}</b>
                            )}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="week-bars">
                  {week.map((d, c) =>
                    d !== null && events.some((e) => e.day === ymd(year, month, d) && e.icon === "dog") ? (
                      <div key={`dog${c}`} className="ev-dogbig" style={{ gridColumn: c + 1 }} />
                    ) : null
                  )}
                  {cud && cudMarks(week)}
                  {!cud && fullMarks(week)}
                  {!cud && pict && pictMarks(week)}
                  {!cud &&
                    weekBars(week)
                      .filter((b) => b.kind !== "full" && (!pict || b.kind !== "slot"))
                      .map((b) => {
                    const colStyle = {
                      gridColumn: `${b.col + 1} / span ${b.span}`,
                    };
                    if (b.kind === "gray")
                      return (
                        <div
                          key={b.key}
                          className="bar-full bar-gray"
                          style={colStyle}
                        />
                      );
                    const idx = colorOf[b.user ?? ""] ?? 1;
                    if (b.kind === "full")
                      return (
                        <div
                          key={b.key}
                          className="bar-full"
                          style={{
                            ...colStyle,
                            backgroundColor: `rgb(var(--p${idx}) / var(--fa))`,
                          }}
                        />
                      );
                    const who = b.users ?? [];
                    const everyone = members.length > 1 && who.length === members.length;
                    const cols = who.map(
                      (u) => `rgb(var(--p${colorOf[u] ?? 1}) / var(--ca))`
                    );
                    const bg = everyone
                      ? "rgb(120 124 132 / 0.9)"
                      : cols.length <= 1
                        ? cols[0]
                        : `repeating-linear-gradient(135deg, ${cols
                            .map((c, i) => `${c} ${i * 10}px ${(i + 1) * 10}px`)
                            .join(", ")})`;
                    const r = (on?: boolean) => (on ? "999px" : "0");
                    return (
                      <div
                        key={b.key}
                        className="bar-chip"
                        style={{
                          ...colStyle,
                          gridRow: b.row,
                          background: bg,
                          marginLeft: b.capL ? 5 : 0,
                          marginRight: b.capR ? 5 : "calc(var(--gap) * -1)",
                          borderRadius: `${r(b.capL)} ${r(b.capR)} ${r(b.capR)} ${r(b.capL)}`,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {cud &&
            navSlot &&
            createPortal(
              <span className="cud-legend-nav">
                <i className="sq" style={{ background: cudColor(1) }} />
                1명
                <i className="gap" />
                <i className="sq" style={{ background: cudColor(2) }} />
                2명 이상
              </span>,
              navSlot
            )}
        </section>

        {/* 내 일정 입력 */}
        <section className="card area-day">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="card-title">
              내 일정
              {bulkDays.length === 1 ? ` · ${bulkDays[0]}` : ""}
              {bulkDays.length > 1 ? ` · ${bulkDays.length}일 선택` : ""}
            </h2>
            {bulkDays.length > 0 && (
              <button
                className={`btn-sm ${addMode ? "add-on" : ""}`}
                onClick={() => setAddMode((v) => !v)}
              >
                {addMode ? "날짜 추가 끝내기" : "날짜 추가"}
              </button>
            )}
          </div>
          {bulkDays.length === 0 && (
            <p className="muted mt-1 text-sm">
              {bulkMsg || "달력에서 날짜 우선 선택."}
            </p>
          )}
          {bulkDays.length > 0 && (
            <div id="day-panel" className="mt-2">
              {bulkDays.length > 1 && (
                <p className="text-sm font-bold">
                  {bulkDays.map((d) => Number(d.slice(8))).join(", ")}일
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

              <p className="mt-4 text-sm font-bold">불가능한 시간을 체크</p>
              {bulkDays.length > 1 && (
                <p className="muted mt-1 text-xs">
                  일부 날짜에만 있는 시간대는 점선으로 표시되며, 누르면 모두 선택됩니다.
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                {SLOTS.map((sl) => (
                  <button
                    key={sl.key}
                    onClick={() => toggleBulkSlot(sl.key)}
                    className={
                      slotStatus(sl.key) === "all"
                        ? "on"
                        : slotStatus(sl.key) === "some"
                          ? "mix"
                          : ""
                    }
                  >
                    {sl.label}
                  </button>
                ))}
              </div>
              <input
                className="mt-3 w-full"
                placeholder={
                  bulkDays.length > 1
                    ? "사유 메모 (입력하면 선택한 날짜에 모두 적용)"
                    : "사유 메모 (선택 사항)"
                }
                value={bulkMemo}
                onChange={(e) => setBulkMemo(e.target.value)}
                maxLength={100}
              />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button onClick={() => applyBulk(false)} className="btn-primary">
                  저장
                </button>
                <button className="btn-sm btn-danger" onClick={() => applyBulk(true)}>
                  일정 삭제
                </button>
                <button
                  className="btn-sm"
                  onClick={() => {
                    clearSelection();
                    setBulkMsg("");
                  }}
                >
                  선택 해제
                </button>
              </div>
              {bulkDays.length > 1 &&
                bulkMemo.trim() &&
                bulkDays.some((d) => (draftMemo[d] ?? "").trim()) && (
                  <div className="memo-mode">
                    {(
                      [
                        ["keep", "기존 메모 유지 (메모 없는 날에만 입력)"],
                        ["append", "기존 메모에 추가 (쉼표로 구분)"],
                        ["replace", "기존 메모 덮어쓰기"],
                      ] as const
                    ).map(([k, label]) => (
                      <label key={k}>
                        <input
                          type="radio"
                          name="memo-mode"
                          checked={memoMode === k}
                          onChange={() => setMemoMode(k)}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                )}
              {bulkMsg && <p className="muted mt-2 text-sm">{bulkMsg}</p>}
            </div>
          )}
        </section>

        {/* 메모: 시트 목록 순서대로, 내 칸만 수정 가능 */}
        <aside className="area-memo">
          <section className="card ev-card">
            <div className="flex items-center justify-between">
              <h2 className="card-title">확정 일정</h2>
              <span className="muted text-xs">{evMsg}</span>
            </div>
            <p className="muted mt-1 text-xs">
              {evEdit
                ? "수정할 내용을 입력한 뒤 저장해 주십시오."
                : bulkDays.length === 1
                  ? `선택한 날짜(${Number(bulkDays[0].slice(5, 7))}월 ${Number(bulkDays[0].slice(8))}일)에 확정 일정이 등록됩니다.`
                  : "달력에서 날짜를 하나 선택하면 확정 일정을 등록할 수 있습니다."}
            </p>
            <div className="ev-icons mt-2">
              {EV_ICONS.map((i) => (
                <button
                  key={i.k}
                  type="button"
                  title={i.label}
                  className={evIcon === i.k ? "active" : ""}
                  onClick={() => setEvIcon(i.k)}
                >
                  <i className={`evpin ev-${i.k}`} />
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                className="min-w-0 grow"
                placeholder="제목 (선택 사항)"
                maxLength={30}
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
              />
              <input
                type="time"
                aria-label="시작 시간"
                value={evTime}
                onChange={(e) => setEvTime(e.target.value)}
              />
            </div>
            <div className="mt-2 flex gap-2">
              <button
                className="btn-sm btn-primary"
                disabled={!evEdit && bulkDays.length !== 1}
                onClick={saveEvent}
              >
                {evEdit ? "저장" : "일정 확정"}
              </button>
              {evEdit && (
                <button className="btn-sm" onClick={resetEvForm}>
                  취소
                </button>
              )}
            </div>
            {events.filter((e) => e.day.startsWith(monthKey)).length > 0 && (
              <ul className="ev-list mt-3">
                {events
                  .filter((e) => e.day.startsWith(monthKey))
                  .map((e) => (
                    <li key={e.id}>
                      <i className={`evpin ev-${e.icon}`} />
                      <span className="grow truncate text-sm">
                        <b>{Number(e.day.slice(8))}일</b>{" "}
                        {[evTimeText(e.start_time), e.title].filter(Boolean).join(" ")}
                      </span>
                      <button className="btn-sm" onClick={() => editEvent(e)}>
                        수정
                      </button>
                      <button className="btn-sm btn-danger" onClick={() => deleteEvent(e)}>
                        삭제
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </section>
          <section className="card">
            <div className="flex items-center justify-between">
              <h2 className="card-title">{month + 1}월 메모</h2>
              <span className="muted text-xs">{personalMsg}</span>
            </div>
            <ul className="memo-list mt-3">
              {members.map((m) => {
                const mine = m.user_id === me;
                const text = mine
                  ? personalNote
                  : (otherNotes.find((n) => n.user_id === m.user_id)?.content ?? "");
                return (
                  <li key={m.user_id}>
                    <div className="mb-1 flex items-center gap-2 text-sm font-bold">
                      {mark(m.user_id, m.color_idx, 20)}
                      {m.nickname}
                    </div>
                    <textarea
                      className={`memo-box ${mine ? "mine" : ""}`}
                      readOnly={!mine}
                      placeholder={mine ? "내 메모" : ""}
                      value={text}
                      onChange={
                        mine ? (e) => setPersonalNote(e.target.value) : undefined
                      }
                      onBlur={mine ? savePersonal : undefined}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>
    </Shell>
  );
}
