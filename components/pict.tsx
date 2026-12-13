"use client";

import type React from "react";

export type Lane = "dawn" | "day" | "night";
export const LANES: Lane[] = ["dawn", "day", "night"];
export const PICT_IMG: Record<Lane, string> = {
  dawn: "/icons/dawn.png",
  day: "/icons/sun.png",
  night: "/icons/moon.png",
};
export const PICT_LABEL: Record<Lane, string> = { dawn: "새벽", day: "낮", night: "밤" };

export type PUser = { id: string; lanes: Lane[]; color: string };

export function cudColor(n: number) {
  return n >= 2 ? "rgb(0 65 255)" : "rgb(53 161 107)";
}

function assignCols(users: PUser[]): Record<string, number> {
  const out: Record<string, number> = {};
  if (users.length <= 3) {
    users.forEach((u, i) => (out[u.id] = i));
    return out;
  }
  users.forEach((u, i) => {
    const used = new Set<number>();
    users.slice(0, i).forEach((o) => {
      if (o.lanes.some((l) => u.lanes.includes(l))) used.add(out[o.id]);
    });
    let c = 0;
    while (used.has(c) && c < 2) c++;
    out[u.id] = c;
  });
  return out;
}

const imgStyle = (lane: Lane, color: string) =>
  ({ "--pimg": `url(${PICT_IMG[lane]})`, "--pc": color }) as React.CSSProperties;

export function pictRows(col: number, users: PUser[], multi: string, key: string) {
  const cols = assignCols(users);
  const out: React.ReactNode[] = [];
  const dot = (c: string, k: string) => (
    <i key={k} className="pdot" style={{ "--pc": c } as React.CSSProperties} />
  );
  LANES.forEach((lane, li) => {
    const here = users.filter((u) => u.lanes.includes(lane));
    if (here.length === 0) return;
    const many = here.length >= 3;
    out.push(
      <div
        key={`${key}-${lane}`}
        className="pict3"
        style={{ gridColumn: col + 1, gridRow: li + 2 }}
        title={`${PICT_LABEL[lane]} 불가`}
      >
        <div className="pf">
          {many ? (
            <>
              <i className="pbar" />
              <i className="pg" style={{ ...imgStyle(lane, multi), gridColumn: 1 }} />
              <i className="pg" style={{ ...imgStyle(lane, multi), gridColumn: 3 }} />
            </>
          ) : (
            here.map((u) => (
              <i
                key={u.id}
                className="pg"
                style={{ ...imgStyle(lane, u.color), gridColumn: (cols[u.id] ?? 0) + 1 }}
              />
            ))
          )}
        </div>
        <div className="pc">
          <i className="pg" style={imgStyle(lane, many ? multi : here[0].color)} />
          {many ? (
            <>
              <i className="pbar" />
              {dot(multi, "d")}
            </>
          ) : (
            here.slice(1).map((u) => dot(u.color, u.id))
          )}
        </div>
      </div>
    );
  });
  return out;
}

export type FullRun = { user: string; color: number; col: number; span: number; lane: number; lanes: number };

export function fullRuns(perCol: string[][], colorOf: (u: string) => number): FullRun[] {
  const users = Array.from(new Set(perCol.flat()));
  const base: { user: string; color: number; col: number; span: number }[] = [];
  users.forEach((u) => {
    let c = 0;
    while (c < perCol.length) {
      if (perCol[c].includes(u)) {
        let e = c;
        while (e + 1 < perCol.length && perCol[e + 1].includes(u)) e++;
        base.push({ user: u, color: colorOf(u), col: c, span: e - c + 1 });
        c = e + 1;
      } else c++;
    }
  });
  base.sort((a, b) => a.col - b.col || b.span - a.span || a.color - b.color);
  const laneEnd: number[] = [];
  const placed = base.map((r) => {
    let l = 0;
    while (laneEnd[l] !== undefined && laneEnd[l] >= r.col) l++;
    laneEnd[l] = r.col + r.span - 1;
    return { ...r, lane: l, lanes: 0 };
  });
  const total = laneEnd.length;
  placed.forEach((r) => {
    const alone = !placed.some(
      (o) => o !== r && o.col <= r.col + r.span - 1 && r.col <= o.col + o.span - 1
    );
    if (alone) {
      r.lane = 0;
      r.lanes = 1;
    } else r.lanes = total;
  });
  return placed;
}

export function fullRunNodes(runs: FullRun[], key: string) {
  return runs.map((r) => (
    <div
      key={`${key}-${r.user}-${r.col}`}
      className="fb"
      style={
        {
          gridColumn: `${r.col + 1} / span ${r.span}`,
          "--pn": `var(--p${r.color})`,
          top: r.lanes === 1 ? 0 : `calc(${r.lane} * 100% / ${r.lanes} + 1px)`,
          height: r.lanes === 1 ? "100%" : `calc(100% / ${r.lanes} - 2px)`,
        } as React.CSSProperties
      }
    />
  ));
}

export function cudNodes(col: number, lanes: Lane[], n: number, blocked: boolean, key: string) {
  const out: React.ReactNode[] = [];
  if (n > 0 && !blocked) {
    out.push(
      <svg
        key={`${key}-x`}
        className="cud-x"
        style={{ gridColumn: col + 1 }}
        width="46"
        height="46"
        viewBox="0 0 34 34"
        fill="none"
        stroke={cudColor(n)}
        strokeWidth="4"
        strokeLinecap="round"
      >
        <circle cx="17" cy="17" r="14" />
        <path d="M11 11l12 12M23 11L11 23" />
      </svg>
    );
  }
  if (lanes.length > 0) {
    out.push(
      <div
        key={`${key}-p`}
        className={`pict-cud ${blocked ? "onfill" : ""} ${n > 0 && !blocked ? "hasx" : ""}`}
        style={{ gridColumn: col + 1 }}
      >
        {lanes.map((l, k) => (
          <i
            key={l}
            className="pg orig"
            title={`${PICT_LABEL[l]} 불가`}
            style={
              {
                "--pimg": `url(${PICT_IMG[l]})`,
                "--k": k,
                "--m": lanes.length,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    );
  }
  return out;
}
