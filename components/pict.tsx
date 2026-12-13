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
  LANES.forEach((lane, li) => {
    const here = users.filter((u) => u.lanes.includes(lane));
    if (here.length === 0) return;
    out.push(
      <div
        key={`${key}-${lane}`}
        className="pict3"
        style={{ gridColumn: col + 1, gridRow: li + 2 }}
        title={`${PICT_LABEL[lane]} 불가`}
      >
        {here.length >= 3 ? (
          <>
            <i className="pg" style={{ ...imgStyle(lane, multi), gridColumn: 1 }} />
            <i className="pbar" />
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
    );
  });
  return out;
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
        className={`pict-cud ${blocked ? "onfill" : ""}`}
        style={{ gridColumn: col + 1 }}
      >
        {lanes.map((l) => (
          <i
            key={l}
            className="pg orig"
            title={`${PICT_LABEL[l]} 불가`}
            style={{ "--pimg": `url(${PICT_IMG[l]})` } as React.CSSProperties}
          />
        ))}
      </div>
    );
  }
  return out;
}
