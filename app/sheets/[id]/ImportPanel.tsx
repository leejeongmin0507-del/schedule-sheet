"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { PopBox, useSidePop } from "@/components/SidePop";

type Source = {
  sheet_id: string;
  sheets: { name: string; max_members: number } | null;
};
type Row = { day: string; slot: string; memo: string | null };
type NoteRow = { month: string; content: string };

const p = (n: number) => String(n).padStart(2, "0");
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function monthStr() {
  const d = new Date();
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}`;
}

export default function ImportPanel({
  sheetId,
  me,
  onDone,
}: {
  sheetId: string;
  me: string;
  onDone: () => void;
}) {
  const pop = useSidePop();
  const open = pop.open;
  const [sources, setSources] = useState<Source[]>([]);
  const [srcId, setSrcId] = useState("");
  const [futureOnly, setFutureOnly] = useState(true);
  const [withNotes, setWithNotes] = useState(true);
  const [rows, setRows] = useState<Row[]>([]);
  const [noteRows, setNoteRows] = useState<NoteRow[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // 내가 참여한 다른 시트 목록
  useEffect(() => {
    if (!open || !me) return;
    supabase
      .from("members")
      .select("sheet_id, sheets(name, max_members)")
      .eq("user_id", me)
      .neq("sheet_id", sheetId)
      .then(({ data }) => {
        const list = (data as unknown as Source[]) ?? [];
        setSources(list);
        setSrcId((prev) => prev || (list[0]?.sheet_id ?? ""));
      });
  }, [open, me, sheetId]);

  // 고른 시트의 내 불가 일정 미리 보기
  useEffect(() => {
    if (!open || !srcId || !me) return;
    let q = supabase
      .from("unavailable")
      .select("day, slot, memo")
      .eq("sheet_id", srcId)
      .eq("user_id", me)
      .order("day");
    if (futureOnly) q = q.gte("day", todayStr());
    q.then(({ data }) => setRows((data as Row[]) ?? []));
  }, [open, srcId, futureOnly, me]);

  // 고른 시트의 내 월 메모 미리 보기
  useEffect(() => {
    if (!open || !srcId || !me) return;
    let q = supabase
      .from("month_notes_personal")
      .select("month, content")
      .eq("sheet_id", srcId)
      .eq("user_id", me)
      .order("month");
    if (futureOnly) q = q.gte("month", monthStr());
    q.then(({ data }) =>
      setNoteRows(((data as NoteRow[]) ?? []).filter((n) => n.content.trim()))
    );
  }, [open, srcId, futureOnly, me]);

  async function doImport() {
    setBusy(true);
    setMsg("");

    // 1) 불가 일정 가져오기
    const { data: mine, error: e1 } = await supabase
      .from("unavailable")
      .select("day")
      .eq("sheet_id", sheetId)
      .eq("user_id", me);
    if (e1) {
      setBusy(false);
      return setMsg(e1.message);
    }

    const have = new Set((mine ?? []).map((r) => r.day));
    const toAdd = rows.filter((r) => !have.has(r.day));
    const skippedDays = Array.from(
      new Set(rows.filter((r) => have.has(r.day)).map((r) => String(r.day)))
    ).sort();
    const skipped = skippedDays.length;

    if (toAdd.length > 0) {
      const { error } = await supabase.from("unavailable").insert(
        toAdd.map((r) => ({
          sheet_id: sheetId,
          user_id: me,
          day: r.day,
          slot: r.slot,
          memo: r.memo,
        }))
      );
      if (error) {
        setBusy(false);
        return setMsg(error.message);
      }
    }

    // 2) 내 월 메모 가져오기 (이미 쓴 달은 건너뜀)
    let notesAdded = 0;
    let notesSkipped = 0;
    if (withNotes && noteRows.length > 0) {
      const { data: exist, error: e2 } = await supabase
        .from("month_notes_personal")
        .select("month, content")
        .eq("sheet_id", sheetId)
        .eq("user_id", me);
      if (e2) {
        setBusy(false);
        return setMsg(e2.message);
      }
      const filled = new Set(
        (exist ?? []).filter((n) => n.content.trim()).map((n) => n.month)
      );
      const addNotes = noteRows.filter((n) => !filled.has(n.month));
      notesSkipped = noteRows.length - addNotes.length;

      if (addNotes.length > 0) {
        const { error } = await supabase.from("month_notes_personal").upsert(
          addNotes.map((n) => ({
            sheet_id: sheetId,
            user_id: me,
            month: n.month,
            content: n.content,
          })),
          { onConflict: "sheet_id,user_id,month" }
        );
        if (error) {
          setBusy(false);
          return setMsg(error.message);
        }
      }
      notesAdded = addNotes.length;
    }

    const parts = [`등록된 일정 ${toAdd.length}건`];
    if (withNotes) parts.push(`월간 메모 ${notesAdded}개`);
    const skipText = [
      skipped > 0
        ? `건너뛴 날짜 ${skippedDays.slice(0, 5).join(", ")}${skipped > 5 ? ` 외 ${skipped - 5}일` : ""}`
        : "",
      notesSkipped > 0 ? `건너뛴 월간 메모 ${notesSkipped}개` : "",
    ]
      .filter(Boolean)
      .join(", ");
    setMsg(
      `${parts.join(", ")}${withNotes ? "를" : "을"} 가져왔습니다.` +
        (skipText ? ` (${skipText})` : "")
    );
    setBusy(false);
    onDone();
  }

  const dayCount = new Set(rows.map((r) => r.day)).size;
  const nothing = rows.length === 0 && (!withNotes || noteRows.length === 0);

  return (
    <>
      <button
        onClick={(e) => pop.toggle(e.currentTarget)}
        className="btn-sm"
      >
        {open ? "닫기" : "일정 가져오기"}
      </button>

      {open && (
        <PopBox pos={pop.pos} onClose={pop.close}>
          {sources.length === 0 ? (
            <p className="text-sm text-gray-500">
              가져올 다른 시트가 없습니다. 1인 시트를 하나 만들어 평소 불가
              날짜를 입력해 두면 여기서 가져올 수 있습니다.
            </p>
          ) : (
            <>
              <p className="text-sm font-semibold">가져올 시트</p>
              <select
                className="mt-2 w-full rounded border border-gray-400 bg-transparent p-2"
                value={srcId}
                onChange={(e) => {
                  setSrcId(e.target.value);
                  setMsg("");
                }}
              >
                {sources.map((s) => (
                  <option
                    key={s.sheet_id}
                    value={s.sheet_id}
                    className="text-black"
                  >
                    {s.sheets?.name}
                    {s.sheets?.max_members === 1
                      ? " · 1인 시트"
                      : ` · 최대 ${s.sheets?.max_members}명`}
                  </option>
                ))}
              </select>

              <label className="mt-3 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={futureOnly}
                  onChange={(e) => setFutureOnly(e.target.checked)}
                />
                오늘 이후 일정만 가져오기
              </label>
              <label className="mt-2 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={withNotes}
                  onChange={(e) => setWithNotes(e.target.checked)}
                />
                월간 메모 포함하기
              </label>

              <p className="mt-3 text-sm text-gray-500">
                불러올 일정 {rows.length}건 ({dayCount}일)
                {withNotes && ` · 월간 메모 ${noteRows.length}건`}
              </p>

              <div className="mt-3 flex items-center gap-3">
                <button
                  onClick={doImport}
                  disabled={busy || nothing}
                  className="rounded bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "가져오는 중..." : "가져오기"}
                </button>
                <span className="text-sm text-gray-500">{msg}</span>
              </div>
              <p className="mt-2 text-xs text-gray-400">
                이미 입력된 날짜, 작성된 월간 메모는 건너뜁니다.
              </p>
            </>
          )}
        </PopBox>
      )}
    </>
  );
}