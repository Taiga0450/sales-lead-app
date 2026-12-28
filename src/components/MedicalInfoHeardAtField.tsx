"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getActingAsName } from "@/lib/actingAs";
import { toDateTimeInput } from "@/lib/leads";

/** 今の日時を datetime-local の形（YYYY-MM-DDTHH:mm、端末の時刻）にする。 */
function nowInput(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 在宅医療機関情報を聞いた日時。「今」を押すと現在の日時が入り、入力者は架電日と同じく自動で下に出る。 */
export default function MedicalInfoHeardAtField({
  leadId,
  heardAt,
  enteredBy,
  canEdit = true,
}: {
  leadId: string;
  heardAt: string;
  /** 表示する入力者。内容も日時も無いときは空を渡す。 */
  enteredBy: string;
  canEdit?: boolean;
}) {
  const router = useRouter();
  const saved = toDateTimeInput(heardAt);
  const [value, setValue] = useState(saved);
  const [prevSaved, setPrevSaved] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [focused, setFocused] = useState(false);
  const [incomplete, setIncomplete] = useState(false);

  // 入力中に他の行の保存（router.refresh()）で消えないよう、フォーカスが外れている間だけ同期する。
  if (saved !== prevSaved) {
    setPrevSaved(saved);
    if (!focused) setValue(saved);
  }

  async function save(next: string) {
    if (next === saved) return;
    setSaving(true);
    const ok = await fetch(`/api/leads/${leadId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        medicalInfoHeardAt: next.replace("T", " "),
        onBehalfOfName: getActingAsName() || undefined,
      }),
    }).then(
      (res) => res.ok,
      () => false,
    );
    setSaving(false);
    if (ok) {
      router.refresh();
    } else {
      setValue(saved);
      window.alert("聞いた日時の更新に失敗しました。もう一度お試しください。");
    }
  }

  const enteredByLabel = enteredBy && (
    <span className="block truncate text-[10px] text-foreground/40" title={enteredBy}>
      {enteredBy}
    </span>
  );

  if (!canEdit) {
    if (!saved && !enteredBy) return null;
    return (
      <div className="mb-1">
        {saved && <p className="text-[11px] text-foreground/60">聞いた日時: {saved.replace("T", " ")}</p>}
        {enteredByLabel}
      </div>
    );
  }

  return (
    <div className="mb-1" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] text-foreground/50">聞いた日時</span>
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            const now = nowInput();
            setIncomplete(false);
            setValue(now);
            void save(now);
          }}
          title="今の日時を入れる"
          className="rounded border border-teal-200 px-1.5 text-[10px] text-teal-700 hover:bg-teal-50 disabled:opacity-50"
        >
          今
        </button>
      </div>
      <div className="flex items-center gap-1">
        <input
          type="datetime-local"
          aria-label="在宅医療機関情報を聞いた日時"
          value={value}
          max="9999-12-31T23:59"
          disabled={saving}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            setIncomplete(false);
            setValue(e.target.value);
          }}
          onBlur={(e) => {
            setFocused(false);
            // 日付だけ・時刻だけの途中の入力は値が空になる。空として保存して前の日時を消さないようにする。
            if (e.target.validity.badInput) {
              setIncomplete(true);
              return;
            }
            void save(e.target.value);
          }}
          className="w-full min-w-0 rounded-lg border border-teal-200 bg-surface px-1.5 py-1 text-[11px] outline-none focus:border-teal-400 disabled:opacity-50"
        />
        {value && (
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setIncomplete(false);
              setValue("");
              void save("");
            }}
            title="聞いた日時を取り消す"
            className="shrink-0 rounded-md border border-border px-1 py-1 text-[10px] text-foreground/50 hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
          >
            ×
          </button>
        )}
      </div>
      {enteredByLabel}
      {incomplete && <p className="text-[10px] text-red-600">日付と時刻の両方を入れてください（未保存）</p>}
    </div>
  );
}
