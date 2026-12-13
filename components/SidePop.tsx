"use client";

import { useState } from "react";

export type PopPos = { x: number; y: number } | null;

export function useSidePop() {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<PopPos>(null);

  function toggle(el: HTMLElement) {
    if (open) return setOpen(false);
    const row = el.closest(".info-actions") as HTMLElement | null;
    if (row && window.innerWidth >= 1100) {
      let right = 0;
      row.querySelectorAll("button").forEach((btn) => {
        right = Math.max(right, btn.getBoundingClientRect().right);
      });
      const b = el.getBoundingClientRect();
      setPos({
        x: right + 10,
        y: Math.max(8, Math.min(b.top, window.innerHeight - 220)),
      });
    } else {
      setPos(null);
    }
    setOpen(true);
  }

  return { open, pos, toggle, close: () => setOpen(false) };
}

export function PopBox({
  pos,
  onClose,
  children,
}: {
  pos: PopPos;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!pos) return <div className="picker mt-2 w-full basis-full">{children}</div>;
  return (
    <>
      <div className="pop-back" onClick={onClose} />
      <div
        className="pop-side"
        style={{
          left: pos.x,
          top: pos.y,
          maxHeight: `calc(100dvh - ${pos.y}px - 12px)`,
        }}
      >
        {children}
      </div>
    </>
  );
}
