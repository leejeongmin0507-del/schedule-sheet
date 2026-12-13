"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Shell, { Avatar } from "@/components/Shell";
import { SheetIcon, ViewIcon } from "@/components/sheetIcons";
import { LANES, cudNodes, fullRunNodes, fullRuns, pictRows, type Lane } from "@/components/pict";
import {
  DEFAULT_PROFILE,
  clearProfileCache,
  loadProfile,
  saveProfile,
  type Prefs,
  type Profile,
  type Theme,
} from "@/lib/profile";

const THEMES: { key: Theme; label: string }[] = [
  { key: "mono", label: "기본" },
  { key: "navy", label: "윈도우" },
  { key: "beige", label: "베이지" },
  { key: "retro", label: "레트로" },
  { key: "pop", label: "고대비" },
  { key: "ember", label: "레드 그레이" },
  { key: "dark", label: "다크" },
];
const THEME_SW: Record<Theme, string[]> = {
  mono: ["#eef2f5", "#c6d0dc", "#0a1017"],
  navy: ["#e9edef", "#5288f5", "#0a1a4a"],
  beige: ["#cbba9c", "#fbf6ef", "#6b4e3d"],
  retro: ["#b5c9f1", "#fdd6d4", "#4a3c00"],
  pop: ["#1b2743", "#9b332e", "#f6d768"],
  ember: ["#d53525", "#f8f6f1", "#8c8a88"],
  cream: ["#8c8a88", "#f8f6f1", "#d53525"],
  dark: ["#2a2c31", "#3e4147", "#4f8cff"],
};

type PDay = { day: number; full?: number[]; part?: { u: number; lanes: Lane[] }[] };
const PREVIEW: PDay[][] = [
  [
    { day: 1, full: [1] },
    { day: 2, full: [1] },
    { day: 3, full: [1, 2] },
    { day: 4, full: [2] },
    {
      day: 5,
      part: [
        { u: 3, lanes: ["dawn", "day"] },
        { u: 4, lanes: ["dawn", "night"] },
      ],
    },
    {
      day: 6,
      part: [
        { u: 1, lanes: ["day"] },
        { u: 2, lanes: ["day"] },
        { u: 3, lanes: ["day"] },
      ],
    },
    { day: 7 },
  ],
  [
    { day: 8, part: [{ u: 1, lanes: ["day"] }] },
    { day: 9, full: [3] },
    { day: 10, full: [3, 4] },
    { day: 11, full: [4] },
    { day: 12, part: [{ u: 2, lanes: ["night"] }] },
    { day: 13, part: [{ u: 1, lanes: ["dawn", "day"] }] },
    { day: 14 },
  ],
];

function ThemePreview({ prefs }: { prefs: Prefs }) {
  const [narrow, setNarrow] = useState(false);
  const cud = prefs.cud;
  const pict = prefs.marks === "pict";
  return (
    <div className="preview">
      <div className="set-prev-wrap">
        <p className="prev-cap">미리보기</p>
        <div className="seg">
          <button className={!narrow ? "active" : ""} onClick={() => setNarrow(false)}>
            넓은 화면
          </button>
          <button className={narrow ? "active" : ""} onClick={() => setNarrow(true)}>
            좁은 화면
          </button>
        </div>
      </div>
      <div className={`cal mini ${narrow ? "prev-narrow" : "prev-wide"}`}>
        {PREVIEW.map((week, wi) => {
          const bars: React.ReactNode[] = [];
          if (!cud)
            bars.push(
              ...fullRunNodes(
                fullRuns(
                  week.map((d) => (d.full ?? []).map(String)),
                  (u) => Number(u)
                ),
                `fr${wi}`
              )
            );
          week.forEach((d, c) => {
            const part = d.part ?? [];
            if (cud) {
              const lanes = LANES.filter((l) => part.some((x) => x.lanes.includes(l)));
              const n = new Set([...(d.full ?? []), ...part.map((x) => x.u)]).size;
              bars.push(...cudNodes(c, lanes, n, !!d.full?.length || lanes.length === 3, `c${wi}${c}`));
              return;
            }
            if (part.length === 0) return;
            if (pict) {
              bars.push(
                ...pictRows(
                  c,
                  part.map((x) => ({
                    id: String(x.u),
                    lanes: x.lanes,
                    color: `rgb(var(--p${x.u}))`,
                  })),
                  "var(--multi)",
                  `p${wi}${c}`
                )
              );
              return;
            }
            LANES.forEach((lane, li) => {
              const here = part.filter((x) => x.lanes.includes(lane));
              if (here.length === 0) return;
              const cs = here.map((x) => `rgb(var(--p${x.u}) / var(--ca))`);
              bars.push(
                <div
                  key={`b${wi}${c}${lane}`}
                  className="bar-chip"
                  style={{
                    gridColumn: `${c + 1} / span 1`,
                    gridRow: li + 2,
                    background:
                      cs.length === 1
                        ? cs[0]
                        : `repeating-linear-gradient(135deg, ${cs
                            .map((x, i) => `${x} ${i * 8}px ${(i + 1) * 8}px`)
                            .join(", ")})`,
                    marginLeft: 5,
                    marginRight: 5,
                    borderRadius: 999,
                  }}
                />
              );
            });
          });
          return (
            <div key={wi} className="week" style={{ marginBottom: 4 }}>
              <div className="week-cells">
                {week.map((d, c) => {
                  const users = new Set([...(d.full ?? []), ...(d.part ?? []).map((x) => x.u)]);
                  const fill =
                    cud &&
                    (!!d.full?.length || LANES.every((l) => (d.part ?? []).some((x) => x.lanes.includes(l))));
                  return (
                    <div
                      key={c}
                      className={`cal-cell ${d.day === 13 ? "picked" : ""} ${fill ? "cud-fill" : ""}`}
                      style={fill ? { backgroundColor: users.size >= 2 ? "rgb(0 65 255)" : "rgb(53 161 107)" } : undefined}
                    >
                      <span className="day-num">{d.day}</span>
                    </div>
                  );
                })}
              </div>
              <div className="week-bars">{bars}</div>
            </div>
          );
        })}
      </div>
      <ul className="muted mt-2 list-disc pl-5 text-xs">
        <li>1~4일: 같은 사람의 연속된 종일 불가는 이음새 없이 이어지고, 3일처럼 겹치면 위아래로 나뉩니다.</li>
        <li>5일: 두 사람이 새벽·낮·밤을 나눠 불가능한 날입니다.</li>
        <li>6일: 같은 시간대에 3명이 겹친 날입니다.</li>
        <li>9~11일: 종일 불가가 이어지다가 겹치는 구간입니다. 13일은 선택된 날입니다.</li>
      </ul>
    </div>
  );
}

const PALETTE_ORDER = [4, 6, 5, 3, 2, 1];
const PALETTE_NAMES: Record<number, string> = {
  4: "기본",
  6: "그레이",
  5: "봄",
  3: "여름",
  2: "가을",
  1: "겨울",
};

async function toSquareBlob(file: File, size = 256): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("이미지를 읽을 수 없습니다."));
      i.src = url;
    });
    const side = Math.min(img.width, img.height);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(
      img,
      (img.width - side) / 2,
      (img.height - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size
    );
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("이미지를 변환하지 못했습니다."))),
        "image/jpeg",
        0.85
      )
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function SettingsPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [me, setMe] = useState("");
  const [loginId, setLoginId] = useState("");
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [nick, setNick] = useState("");
  const [msg, setMsg] = useState<Record<string, string>>({});

  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [newPw2, setNewPw2] = useState("");

  function say(key: string, text: string) {
    setMsg((m) => ({ ...m, [key]: text }));
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/");
      const u = data.session.user;
      setMe(u.id);
      setEmail(u.email ?? "");
      setLoginId((u.email ?? "").split("@")[0]);
      const p = await loadProfile(u.id);
      setProfile(p);
      setNick(p.nickname ?? "");
    });
  }, [router]);

  async function patch(key: string, p: Partial<Profile>) {
    say(key, "");
    const r = await saveProfile(me, profile, p);
    setProfile(r.profile);
    if (r.error) say(key, r.error);
    return r;
  }

  async function setPref(p: Partial<Prefs>) {
    await patch("look", { prefs: { ...profile.prefs, ...p } });
  }

  async function saveNick() {
    const r = await patch("nick", { nickname: nick.trim() || null });
    if (!r.error) say("nick", "저장했습니다.");
  }

  async function uploadAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    say("avatar", "올리는 중...");
    try {
      const blob = await toSquareBlob(file);
      const path = `${me}/avatar.jpg`;
      const up = await supabase.storage
        .from("avatars")
        .upload(path, blob, { upsert: true, contentType: "image/jpeg" });
      if (up.error) return say("avatar", up.error.message);
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const r = await patch("avatar", { avatar_url: `${data.publicUrl}?v=${Date.now()}` });
      if (!r.error) say("avatar", "변경했습니다.");
    } catch (err) {
      say("avatar", err instanceof Error ? err.message : "올리지 못했습니다.");
    }
  }

  async function removeAvatar() {
    await supabase.storage.from("avatars").remove([`${me}/avatar.jpg`]);
    const r = await patch("avatar", { avatar_url: null });
    if (!r.error) say("avatar", "삭제했습니다.");
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    say("pw", "");
    if (newPw.length < 6) return say("pw", "새 비밀번호는 6자 이상이어야 합니다.");
    if (newPw !== newPw2) return say("pw", "새 비밀번호가 서로 다릅니다.");
    const check = await supabase.auth.signInWithPassword({ email, password: curPw });
    if (check.error) return say("pw", "현재 비밀번호가 틀립니다.");
    const { error } = await supabase.auth.updateUser({ password: newPw });
    if (error) return say("pw", error.message);
    setCurPw("");
    setNewPw("");
    setNewPw2("");
    say("pw", "비밀번호를 변경했습니다.");
  }

  async function logout() {
    await supabase.auth.signOut();
    clearProfileCache();
    router.replace("/");
  }

  return (
    <Shell>
      <div className="settings-grid">
        <section className="panel-flat set-profile">
          <h2 className="card-title">Profile</h2>
          <div className="mt-3 flex items-center gap-3">
            <Avatar profile={profile} name={loginId} size={64} />
            <div>
              <div className="font-bold">{loginId}</div>
              <div className="mt-1 flex flex-wrap gap-2">
                <button className="btn-sm" onClick={() => fileRef.current?.click()}>
                  사진 변경
                </button>
                {profile.avatar_url && (
                  <button className="btn-sm btn-danger" onClick={removeAvatar}>
                    사진 삭제
                  </button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={uploadAvatar}
              />
            </div>
          </div>
          <p className="muted mt-1 text-xs">{msg.avatar}</p>

          <div className="ctl">
            <span className="ctl-label">기본 닉네임</span>
            <div className="flex gap-2">
              <input
                className="w-full"
                placeholder="시트에 들어갈 때 기본으로 쓸 닉네임"
                value={nick}
                onChange={(e) => setNick(e.target.value)}
                maxLength={10}
              />
              <button className="btn-primary" onClick={saveNick}>
                저장
              </button>
            </div>
            <p className="muted mt-1 text-xs">
              {msg.nick}
            </p>
          </div>

          <div className="ctl">
            <span className="ctl-label">시트 초대</span>
            <div className="seg seg-wide">
              <button
                className={profile.allow_invites ? "active" : ""}
                onClick={() => patch("invite", { allow_invites: true })}
              >
                켜기
              </button>
              <button
                className={!profile.allow_invites ? "active" : ""}
                onClick={() => patch("invite", { allow_invites: false })}
              >
                끄기
              </button>
            </div>
            <p className="muted mt-1 text-xs">
              {msg.invite ||
                (profile.allow_invites
                  ? "같은 시트 이용자가 다른 시트에서 나를 초대할 수 있습니다."
                  : "다른 시트에서 초대를 받지 않고, 초대 목록에 내가 뜨지 않습니다.")}
            </p>
          </div>

        </section>

        <section className="panel-flat set-look">
          <h2 className="card-title">Appearance</h2>
          <div className="ctl">
            <span className="ctl-label">CUD</span>
            <div className="seg seg-wide">
              <button
                className={!profile.prefs.cud ? "active" : ""}
                onClick={() => setPref({ cud: false })}
              >
                끄기
              </button>
              <button
                className={profile.prefs.cud ? "active" : ""}
                onClick={() => setPref({ cud: true })}
              >
                켜기
              </button>
            </div>
            <p className="muted mt-1 text-xs">
              {profile.prefs.cud
                ? "고대비 화면과 색각 특성에 관계없이 구분되는 색이 사용됩니다. 테마와 블록 색은 이 모드에서 변경되지 않습니다."
                : "색각 특성과 관계없이 구분되도록 고대비 화면과 권장 색이 적용됩니다."}
            </p>
          </div>
          <div className="ctl">
            <span className="ctl-label">text size</span>
            <div className="seg seg-wide">
              {([100, 110, 120, 130] as const).map((n) => (
                <button
                  key={n}
                  className={profile.prefs.size === n ? "active" : ""}
                  disabled={profile.prefs.cud}
                  onClick={() => setPref({ size: n })}
                >
                  {n}%
                </button>
              ))}
            </div>
          </div>
          <div className="ctl">
            <span className="ctl-label">sheet icon</span>
            <div className="set-prev-wrap">
            <div className="seg seg-wide">
              <button
                disabled={profile.prefs.cud}
                className={profile.prefs.icon === "light" ? "active" : ""}
                onClick={() => setPref({ icon: "light" })}
              >
                옅은 배경
              </button>
              <button
                disabled={profile.prefs.cud}
                className={profile.prefs.icon === "solid" ? "active" : ""}
                onClick={() => setPref({ icon: "solid" })}
              >
                진한 배경
              </button>
            </div>
            <div className="icon-prev">
              <SheetIcon icon="calendar" color={2} size={36} />
              <SheetIcon icon="bolt" color={5} size={36} />
              <SheetIcon icon="home" color={4} size={36} />
            </div>
            </div>
          </div>
          <div className="ctl">
            <span className="ctl-label">theme</span>
            <div className="opt-grid">
              {THEMES.map((t) => (
                <button
                  key={t.key}
                  disabled={profile.prefs.cud}
                  className={`opt ${profile.theme === t.key ? "active" : ""}`}
                  onClick={() => patch("look", { theme: t.key })}
                >
                  <span className="swatch-row">
                    {THEME_SW[t.key].map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </span>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="ctl">
            <span className="ctl-label">block color</span>
            <div className="opt-grid">
              {PALETTE_ORDER.map((k) => (
                <button
                  key={k}
                  data-pal={k}
                  disabled={profile.prefs.cud}
                  className={`opt ${profile.palette === k ? "active" : ""}`}
                  onClick={() => patch("look", { palette: k })}
                >
                  <span className="swatch-row">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <i key={i} style={{ background: `rgb(var(--p${i}))` }} />
                    ))}
                  </span>
                  {PALETTE_NAMES[k]}
                </button>
              ))}
            </div>
          </div>
          <div className="ctl">
            <span className="ctl-label">calendar marks</span>
            <div className="seg seg-wide">
              <button
                disabled={profile.prefs.cud}
                className={profile.prefs.marks === "bar" ? "active" : ""}
                onClick={() => setPref({ marks: "bar" })}
              >
                막대
              </button>
              <button
                disabled={profile.prefs.cud}
                className={profile.prefs.marks === "pict" ? "active" : ""}
                onClick={() => setPref({ marks: "pict" })}
              >
                픽토그램
              </button>
            </div>
            <p className="muted mt-1 text-xs">
              {profile.prefs.marks === "pict"
                ? "새벽, 낮, 밤 불가가 작은 그림으로 표시됩니다. 둘 이상이 겹치면 가장 진한 색으로 표시됩니다."
                : "새벽, 낮, 밤 불가가 색 막대로 표시됩니다."}
            </p>
          </div>
          <div className="ctl">
            <span className="ctl-label">sheet list</span>
            <div className="seg">
              <button
                className={profile.list_view === "card" ? "active" : ""}
                onClick={() => patch("look", { list_view: "card" })}
                title="카드형"
              >
                <ViewIcon kind="card" />
              </button>
              <button
                className={profile.list_view === "list" ? "active" : ""}
                onClick={() => patch("look", { list_view: "list" })}
                title="목록형"
              >
                <ViewIcon kind="list" />
              </button>
            </div>
          </div>
          <p className="muted mt-2 text-xs">
            {msg.look || "누르면 바로 적용됩니다. 테마와 색은 내 화면에만 적용됩니다."}
          </p>
          <ThemePreview prefs={profile.prefs} />
        </section>

        <section className="panel-flat set-account">
          <h2 className="card-title">Account</h2>
          <form onSubmit={changePassword} className="mt-3 flex flex-col gap-2">
            <span className="ctl-label">비밀번호 변경</span>
            <input
              type="password"
              className="w-full"
              placeholder="현재 비밀번호"
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              required
            />
            <input
              type="password"
              className="w-full"
              placeholder="새 비밀번호 (6자 이상)"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              required
              minLength={6}
            />
            <input
              type="password"
              className="w-full"
              placeholder="새 비밀번호 확인"
              value={newPw2}
              onChange={(e) => setNewPw2(e.target.value)}
              required
              minLength={6}
            />
            <button className="btn-primary py-2">비밀번호 변경</button>
            {msg.pw && (
              <p className={msg.pw.includes("변경했") ? "muted text-sm" : "msg-err"}>
                {msg.pw}
              </p>
            )}
          </form>
          <button className="btn-danger mt-4" onClick={logout}>
            로그아웃
          </button>
        </section>
      </div>
    </Shell>
  );
}
