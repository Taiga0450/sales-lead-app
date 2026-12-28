"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * 在宅医療機関情報のメモ欄。架電の結果ではなく、架電前に見ておきたい医療機関の情報
 * （在宅の体制・医師数・診療時間など）を書く。架電メモとは別の列に保存し、HubSpotには送らない。
 */
export default function MedicalInfoField({
  leadId,
  info,
  canEdit = true,
}: {
  leadId: string;
  info: string;
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(info);
  const [prevInfo, setPrevInfo] = useState(info);
  const [saving, setSaving] = useState(false);
  const [focused, setFocused] = useState(false);

  // 入力中に他の行の保存（router.refresh()）で文字が消えないよう、フォーカスが外れている間だけ同期する。
  if (info !== prevInfo) {
    setPrevInfo(info);
    if (!focused) setValue(info);
  }

  async function handleBlur() {
    setFocused(false);
    if (!canEdit || value === info) return;
    setSaving(true);
    const ok = await fetch(`/api/leads/${leadId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ medicalInfo: value }),
    }).then(
      (res) => res.ok,
      () => false,
    );
    setSaving(false);
    if (ok) {
      router.refresh();
    } else {
      // 長い文章を書くことがあるため、失敗しても入力した文字は消さずに残す。
      window.alert("在宅医療機関情報を保存できませんでした。入力した内容は残っています。もう一度お試しください。");
    }
  }

  return (
    <div>
      <span className="mb-0.5 inline-block rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700">
        在宅医療機関情報
      </span>
      <textarea
        aria-label="在宅医療機関情報"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        onFocus={() => setFocused(true)}
        onBlur={handleBlur}
        disabled={saving}
        readOnly={!canEdit}
        rows={3}
        placeholder={canEdit ? "在宅の体制・医師数・診療時間など" : ""}
        className="w-full resize-y rounded-lg border border-teal-200 bg-teal-50/30 px-2 py-1.5 text-xs outline-none focus:border-teal-400 disabled:opacity-50"
      />
    </div>
  );
}
