"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HEARING_STATUSES } from "@/lib/leads";

const SELECT_STYLE: Record<string, string> = {
  ヒアリング不可: "bg-orange-50 text-orange-700",
  一部ヒアリング: "bg-sky-50 text-sky-700",
  ヒアリング済み: "bg-emerald-600 text-white",
};
const UNSELECTED_STYLE = "bg-zinc-100 text-zinc-500";

/** 架電でどこまで情報を聞けたか。フェーズ（営業の進み具合）とは別に記録する。空欄は未選択。 */
export default function HearingStatusSelect({
  leadId,
  status,
  canEdit = true,
  variant = "list",
}: {
  leadId: string;
  status: string;
  canEdit?: boolean;
  /** 隣に並ぶフェーズ欄と見た目をそろえる（一覧は丸い色付き、詳細画面は枠線付き）。 */
  variant?: "list" | "detail";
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

  async function handleChange(next: string) {
    const previous = value;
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

  const color = SELECT_STYLE[value] ?? UNSELECTED_STYLE;

  // 閲覧専用のときは、記録があるものだけを表示する。
  if (!canEdit) {
    if (!value) return null;
    return (
      <span className={`inline-block truncate rounded-full px-2.5 py-1 text-center text-xs font-medium ${color}`}>
        {value}
      </span>
    );
  }

  return (
    <select
      aria-label="ヒアリング状況"
      value={value}
      disabled={pending}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => handleChange(e.target.value)}
      className={
        variant === "list"
          ? `w-full rounded-full border-0 px-2.5 py-1 text-xs font-medium outline-none disabled:opacity-50 ${color}`
          : "rounded-lg border border-border px-3 py-2 text-sm font-medium outline-none focus:border-brand disabled:opacity-50"
      }
    >
      <option value="">ヒアリング未選択</option>
      {HEARING_STATUSES.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}
