"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * リード詳細の見出し（医療機関名）。鉛筆ボタンでその場で書き換えられる。
 * 空欄では保存できない。readOnly のとき（シェアレジ担当者）は見出しの表示だけ。
 */
export default function LeadNameField({
  leadId,
  name,
  readOnly = false,
}: {
  leadId: string;
  name: string;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const trimmed = value.trim();
  const canSave = trimmed.length > 0 && trimmed !== name && !saving;

  function startEdit() {
    setValue(name);
    setError("");
    setEditing(true);
  }

  function cancel() {
    setValue(name);
    setError("");
    setEditing(false);
  }

  async function handleSave() {
    if (!trimmed) {
      setError("医療機関名を入力してください");
      return;
    }
    if (trimmed === name) {
      setEditing(false);
      return;
    }
    setSaving(true);
    setError("");
    const res = await fetch(`/api/leads/${leadId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed }),
    });
    setSaving(false);
    if (res.ok) {
      setEditing(false);
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "名前の変更に失敗しました。もう一度お試しください。");
    }
  }

  if (!editing) {
    return (
      <div className="flex items-start gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{name}</h1>
        {!readOnly && (
          <button
            type="button"
            onClick={startEdit}
            aria-label="医療機関名を変更"
            title="医療機関名を変更"
            className="mt-1 shrink-0 rounded-lg border border-border px-2 py-1 text-xs font-medium text-foreground/60 hover:bg-zinc-50 hover:text-brand"
          >
            ✎ 名前を変更
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (canSave) handleSave();
            } else if (e.key === "Escape") {
              cancel();
            }
          }}
          autoFocus
          maxLength={100}
          disabled={saving}
          aria-label="医療機関名"
          className="w-full max-w-md rounded-lg border border-border px-3 py-1.5 text-lg font-bold outline-none focus:border-brand disabled:opacity-50"
        />
        <button
          type="button"
          onClick={handleSave}
          disabled={!canSave}
          className="rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
        >
          {saving ? "保存中..." : "保存"}
        </button>
        <button
          type="button"
          onClick={cancel}
          disabled={saving}
          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground/70 hover:bg-zinc-50 disabled:opacity-50"
        >
          キャンセル
        </button>
      </div>
      {!trimmed && !error && <p className="text-xs text-red-600">医療機関名を入力してください</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
