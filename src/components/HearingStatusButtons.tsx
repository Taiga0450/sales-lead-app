"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HEARING_STATUSES, type HearingStatus } from "@/lib/leads";

const SELECTED_STYLE: Record<HearingStatus, string> = {
  ヒアリング不可: "border-orange-300 bg-orange-100 text-orange-800",
  一部ヒアリング: "border-sky-300 bg-sky-100 text-sky-800",
  ヒアリング済み: "border-emerald-600 bg-emerald-600 text-white",
};

/**
 * 架電でどこまで情報を聞けたか。フェーズ（営業の進み具合）とは別に記録する。
 * 選択中のボタンをもう一度押すと未選択に戻る。
 */
export default function HearingStatusButtons({
  leadId,
  status,
  canEdit = true,
  layout = "vertical",
}: {
  leadId: string;
  status: string;
  canEdit?: boolean;
  /** 一覧はフェーズ列の幅に合わせて縦、詳細画面は横に並べる。 */
  layout?: "vertical" | "horizontal";
}) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [prevStatus, setPrevStatus] = useState(status);
  const [pending, setPending] = useState(false);

  // 他の担当者の更新がrouter.refresh()で届いたら表示も合わせる（PhaseSelectと同じ）。
  if (status !== prevStatus) {
    setPrevStatus(status);
    setValue(status);
  }

  async function handleClick(clicked: HearingStatus) {
    const previous = value;
    const next = value === clicked ? "" : clicked;
    setValue(next);
    setPending(true);
    const ok = await fetch(`/api/leads/${leadId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hearingStatus: next }),
    }).then(
      (res) => res.ok,
      () => false,
    );
    setPending(false);
    if (ok) {
      router.refresh();
    } else {
      setValue(previous);
      window.alert("ヒアリング状況の更新に失敗しました。もう一度お試しください。");
    }
  }

  // 閲覧専用のときは、記録があるものだけを表示する。
  const shown = canEdit ? HEARING_STATUSES : HEARING_STATUSES.filter((s) => s === value);
  if (shown.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="ヒアリング状況"
      className={layout === "vertical" ? "flex flex-col gap-1" : "flex flex-wrap gap-1.5"}
    >
      {shown.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={value === s}
          disabled={!canEdit || pending}
          onClick={() => handleClick(s)}
          className={`whitespace-nowrap rounded-md border font-medium transition ${pending ? "opacity-50" : ""} ${
            layout === "vertical" ? "px-1 py-0.5 text-[11px]" : "px-3 py-2 text-xs"
          } ${value === s ? SELECTED_STYLE[s] : "border-border bg-surface text-foreground/50 hover:bg-brand-light"}`}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
