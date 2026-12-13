"use client";

import Shell from "@/components/Shell";

export default function PersonalPage() {
  return (
    <Shell>
      <section className="panel-flat">
        <h2 className="card-title">Personal</h2>
        <p className="muted mt-2 text-sm">
          내 모든 시트의 일정을 한 달력에서 보고, 여러 시트에 한 번에 일정을 넣는
          기능이 곧 추가됩니다.
        </p>
      </section>
    </Shell>
  );
}