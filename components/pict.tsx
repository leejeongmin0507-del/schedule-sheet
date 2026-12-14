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

export type PUser = { id: string; lanes: Lane[]; color: string; idx: number };

export function cudColor(n: number) {
  return n >= 2 ? "rgb(0 65 255)" : "rgb(53 161 107)";
}

function assignCols(users: PUser[]): Record<string, number> {
  const out: Record<string, number> = {};
  const sorted = [...users].sort((x, y) => x.idx - y.idx);
  sorted.forEach((u, i) => {
    const used = new Set<number>();
    sorted.slice(0, i).forEach((o) => {
      if (o.lanes.some((l) => u.lanes.includes(l))) used.add(out[o.id]);
    });
    let c = (u.idx - 1 + 3000) % 3;
    for (let t = 0; t < 3 && used.has(c); t++) c = (c + 1) % 3;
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

export type FullRun = { col: number; span: number; colors: number[] };

export function fullRuns(perCol: string[][], colorOf: (u: string) => number): FullRun[] {
  const keyOf = (c: number) => perCol[c].map(colorOf).sort((x, y) => x - y).join(",");
  const out: FullRun[] = [];
  let c = 0;
  while (c < perCol.length) {
    if (perCol[c].length === 0) {
      c++;
      continue;
    }
    let e = c;
    while (e + 1 < perCol.length && perCol[e + 1].length > 0 && keyOf(e + 1) === keyOf(c)) e++;
    out.push({ col: c, span: e - c + 1, colors: perCol[c].map(colorOf).sort((x, y) => x - y) });
    c = e + 1;
  }
  return out;
}

export function fullRunNodes(runs: FullRun[], key: string) {
  const mix = (n: number) =>
    `color-mix(in srgb, rgb(var(--p${n})) calc(var(--fa) * 100%), var(--cell, var(--card)))`;
  return runs.map((r) => (
    <div
      key={`${key}-${r.col}`}
      className="fb"
      style={
        {
          gridColumn: `${r.col + 1} / span ${r.span}`,
          "--pn": `var(--p${r.colors[0]})`,
          background:
            r.colors.length === 1
              ? undefined
              : `repeating-linear-gradient(135deg, ${r.colors
                  .map((n, i) => `${mix(n)} ${i * 10}px ${(i + 1) * 10}px`)
                  .join(", ")})`,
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
        {lanes.map((l) => (
          <span key={l} className="cud-t" title={`${PICT_LABEL[l]} 불가`}>
            {PICT_LABEL[l]}
          </span>
        ))}
      </div>
    );
  }
  return out;
}
