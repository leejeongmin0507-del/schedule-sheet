"use client";

export const SHEET_COLORS = [
  "#4f8cff",
  "#14b8a6",
  "#4caf50",
  "#e0a100",
  "#f97316",
  "#ec4899",
  "#8b5cf6",
  "#6b7280",
  "#e5484d",
  "#0ea5e9",
  "#84cc16",
  "#8b5e3c",
  "#c026d3",
  "#334155",
];

type IconDef = { label: string; body: React.ReactNode };

export const SHEET_ICONS: Record<string, IconDef> = {
  calendar: {
    label: "달력",
    body: (
      <>
        <rect x="3.5" y="5" width="17" height="15" rx="3" />
        <path d="M8 3v4M16 3v4M3.5 10h17" />
      </>
    ),
  },
  star: {
    label: "별",
    body: <path d="M12 3.5l2.6 5.5 5.9.7-4.4 4.1 1.2 5.9L12 16.8l-5.3 2.9 1.2-5.9L3.5 9.7l5.9-.7z" />,
  },
  heart: {
    label: "하트",
    body: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z" />,
  },
  moon: {
    label: "달",
    body: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  },
  sun: {
    label: "해",
    body: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
      </>
    ),
  },
  bolt: {
    label: "번개",
    body: <path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" />,
  },
  flag: {
    label: "깃발",
    body: <path d="M6 21V4M6 4.5h11l-2 4 2 4H6" />,
  },
  book: {
    label: "책",
    body: (
      <>
        <path d="M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z" />
        <path d="M5 17a3 3 0 0 1 3-3h10" />
      </>
    ),
  },
  music: {
    label: "음악",
    body: (
      <>
        <path d="M9 18V5l10-2v13" />
        <circle cx="6.5" cy="18" r="2.5" />
        <circle cx="16.5" cy="16" r="2.5" />
      </>
    ),
  },
  dice: {
    label: "주사위",
    body: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="4" />
        <circle cx="9" cy="9" r="1" fill="currentColor" />
        <circle cx="15" cy="15" r="1" fill="currentColor" />
        <circle cx="12" cy="12" r="1" fill="currentColor" />
      </>
    ),
  },
  users: {
    label: "사람들",
    body: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M16.5 14c2.5 0 4 1.7 4 4" />
      </>
    ),
  },
  home: {
    label: "집",
    body: <path d="M4 11l8-7 8 7v8.5a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />,
  },
  flame: {
    label: "불꽃",
    body: <path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.5 1 2 1.5 2C10.5 8 11 5.5 12 3z" />,
  },
  leaf: {
    label: "잎",
    body: <path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15M5 19l7-7" />,
  },
  gem: {
    label: "보석",
    body: <path d="M7 4h10l4 5-9 11L3 9zM3 9h18M9.5 4L8 9l4 11 4-11-1.5-5" />,
  },
  ghost: {
    label: "유령",
    body: (
      <>
        <path d="M6 20V11a6 6 0 0 1 12 0v9l-3-2-3 2-3-2z" />
        <circle cx="10" cy="11" r="1" fill="currentColor" />
        <circle cx="14" cy="11" r="1" fill="currentColor" />
      </>
    ),
  },
  clock: {
    label: "시계",
    body: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
  },
  pin: {
    label: "위치",
    body: (
      <>
        <path d="M12 21s6-5.5 6-11a6 6 0 0 0-12 0c0 5.5 6 11 6 11z" />
        <circle cx="12" cy="10" r="2" />
      </>
    ),
  },
  bell: {
    label: "알림",
    body: (
      <>
        <path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z" />
        <path d="M10 20.5a2 2 0 0 0 4 0" />
      </>
    ),
  },
  crown: {
    label: "왕관",
    body: <path d="M3.5 8l4.5 4 4-7 4 7 4.5-4-1.5 10h-14z" />,
  },
  coffee: {
    label: "커피",
    body: (
      <>
        <path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" />
        <path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v2M12 3v2" />
      </>
    ),
  },
  gamepad: {
    label: "게임",
    body: (
      <>
        <rect x="3" y="7" width="18" height="11" rx="5" />
        <path d="M8 10.5v4M6 12.5h4" />
        <circle cx="15.5" cy="11.5" r="0.9" fill="currentColor" />
        <circle cx="18" cy="14" r="0.9" fill="currentColor" />
      </>
    ),
  },
  cloud: {
    label: "구름",
    body: <path d="M7 18a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 8.5 4.8 4.8 0 0 1 17.5 18z" />,
  },
};

export const ICON_KEYS = Object.keys(SHEET_ICONS);

export type SheetPref = { icon: string; color: number };

export function defaultPref(sheetId: string): SheetPref {
  let h = 0;
  for (let i = 0; i < sheetId.length; i++) h = (h * 31 + sheetId.charCodeAt(i)) >>> 0;
  return { icon: "calendar", color: h % 8 };
}

export function prefFrom(
  sheetId: string,
  icon?: string | null,
  color?: number | null
): SheetPref {
  const d = defaultPref(sheetId);
  return {
    icon: icon && SHEET_ICONS[icon] ? icon : d.icon,
    color: typeof color === "number" ? color : d.color,
  };
}

export function SheetIcon({
  icon,
  color,
  size = 40,
}: {
  icon: string;
  color: number;
  size?: number;
}) {
  const c = SHEET_COLORS[color] ?? SHEET_COLORS[0];
  const def = SHEET_ICONS[icon] ?? SHEET_ICONS.calendar;
  const lum = (h: string) => {
    const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const f = (x: number) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(v[0]) + 0.7152 * f(v[1]) + 0.0722 * f(v[2]);
  };
  const on = lum(c) > 0.35 ? "#111111" : "#ffffff";
  return (
    <span
      className="sicon"
      style={
        {
          width: size,
          height: size,
          background: `${c}52`,
          color: c,
          "--ic": c,
          "--ic-on": on,
        } as React.CSSProperties
      }
    >
      <svg
        width={size * 0.58}
        height={size * 0.58}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {def.body}
      </svg>
    </span>
  );
}

export function IconPicker({
  value,
  onChange,
}: {
  value: SheetPref;
  onChange: (p: SheetPref) => void;
}) {
  return (
    <div className="picker">
      <div className="picker-icons">
        {ICON_KEYS.map((k) => (
          <button
            key={k}
            type="button"
            title={SHEET_ICONS[k].label}
            className={value.icon === k ? "on" : ""}
            onClick={() => onChange({ ...value, icon: k })}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {SHEET_ICONS[k].body}
            </svg>
          </button>
        ))}
      </div>
      <div className="picker-colors">
        {SHEET_COLORS.map((c, i) => (
          <button
            key={c}
            type="button"
            aria-label={`색 ${i + 1}`}
            className={value.color === i ? "on" : ""}
            style={{ background: c }}
            onClick={() => onChange({ ...value, color: i })}
          />
        ))}
      </div>
    </div>
  );
}

export function ViewIcon({ kind }: { kind: "card" | "list" }) {
  return (
    <svg
      className="vicon"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      {kind === "card" ? (
        <>
          <rect x="1.5" y="1.5" width="13" height="13" rx="2" />
          <path d="M1.5 8h13M8 1.5v13" />
        </>
      ) : (
        <path d="M2 3.5h12M2 8h12M2 12.5h12" />
      )}
    </svg>
  );
}
