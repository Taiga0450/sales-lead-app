"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { EditableInfoField, LeadRow } from "@/lib/leads";

const FIELDS: { key: EditableInfoField; label: string; placeholder?: string; type?: string }[] = [
  { key: "医療機関名", label: "医療機関名" },
  { key: "種別", label: "種別" },
  { key: "地域", label: "地域", placeholder: "例：東京都葛飾区" },
  { key: "電話番号", label: "電話番号", placeholder: "例：03-1234-5678", type: "tel" },
  { key: "住所", label: "住所" },
  { key: "メールアドレス", label: "メール", type: "email" },
];

const FACILITY_TYPES = ["クリニック", "病院"];

function pick(lead: Pick<LeadRow, EditableInfoField>): Record<EditableInfoField, string> {
  return {
    医療機関名: lead.医療機関名 ?? "",
    種別: lead.種別 ?? "",
    地域: lead.地域 ?? "",
    電話番号: lead.電話番号 ?? "",
    住所: lead.住所 ?? "",
    メールアドレス: lead.メールアドレス ?? "",
  };
}

/**
 * リードの基本情報（医療機関名・種別・地域・電話番号・住所・メール）をまとめて書き換えるフォーム。
 * 「✎ 基本情報を編集」で開き、変更した項目だけを保存する。医療機関名は空欄では保存できない。
 * editing / onEditingChange を渡すと開閉を親から操作できる（一覧の行の鉛筆ボタン用）。
 */
export default function LeadInfoEditor({
  lead,
  editing: editingProp,
  onEditingChange,
}: {
  lead: Pick<LeadRow, "id" | EditableInfoField>;
  editing?: boolean;
  onEditingChange?: (editing: boolean) => void;
}) {
  const router = useRouter();
  const [editingState, setEditingState] = useState(false);
  const editing = editingProp ?? editingState;
  const setEditing = (v: boolean) => {
    setEditingState(v);
    onEditingChange?.(v);
  };

  const original = pick(lead);
  const [values, setValues] = useState(original);
  const [wasEditing, setWasEditing] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // 開くたびに最新の値から編集を始める
  if (editing !== wasEditing) {
    setWasEditing(editing);
    if (editing) {
      setValues(original);
      setError("");
    }
  }

  const nameEmpty = !values.医療機関名.trim();
  const changed = (Object.keys(values) as EditableInfoField[]).filter(
    (key) => values[key].trim() !== original[key].trim(),
  );

  async function handleSave() {
    if (nameEmpty) {
      setError("医療機関名を入力してください");
      return;
    }
    if (changed.length === 0) {
      setEditing(false);
      return;
    }
    setSaving(true);
    setError("");
    const info = Object.fromEntries(changed.map((key) => [key, values[key].trim()]));
    const res = await fetch(`/api/leads/${lead.id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ info }),
    });
    setSaving(false);
    if (res.ok) {
      setEditing(false);
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "保存に失敗しました。もう一度お試しください。");
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="self-start rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground/70 hover:bg-zinc-50 hover:text-brand"
      >
        ✎ 基本情報を編集
      </button>
    );
  }

  const typeOptions = values.種別 && !FACILITY_TYPES.includes(values.種別) ? [values.種別, ...FACILITY_TYPES] : FACILITY_TYPES;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-brand/40 bg-surface p-3">
      <h4 className="text-sm font-bold text-foreground/70">基本情報を編集</h4>
      {FIELDS.map(({ key, label, placeholder, type }) => (
        <label key={key} className="flex flex-col gap-0.5 text-xs">
          <span className="text-foreground/50">
            {label}
            {key === "医療機関名" && <span className="ml-0.5 text-red-500">*</span>}
          </span>
          {key === "種別" ? (
            <select
              value={values.種別}
              onChange={(e) => setValues((v) => ({ ...v, 種別: e.target.value }))}
              disabled={saving}
              className="rounded-lg border border-border px-2.5 py-1.5 text-sm outline-none focus:border-brand disabled:opacity-50"
            >
              {!values.種別 && <option value="">未設定</option>}
              {typeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={type ?? "text"}
              value={values[key]}
              onChange={(e) => {
                const next = e.target.value;
                setValues((v) => ({ ...v, [key]: next }));
                setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSave();
                } else if (e.key === "Escape") {
                  setEditing(false);
                }
              }}
              placeholder={placeholder}
              maxLength={200}
              disabled={saving}
              className={`rounded-lg border px-2.5 py-1.5 text-sm outline-none focus:border-brand disabled:opacity-50 ${
                key === "医療機関名" && nameEmpty ? "border-red-400" : "border-border"
              }`}
            />
          )}
          {key === "医療機関名" && nameEmpty && <span className="text-red-600">医療機関名を入力してください</span>}
        </label>
      ))}
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="mt-1 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setEditing(false)}
          disabled={saving}
          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground/70 hover:bg-zinc-50 disabled:opacity-50"
        >
          キャンセル
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || nameEmpty || changed.length === 0}
          className="rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
        >
          {saving ? "保存中..." : "保存"}
        </button>
      </div>
    </div>
  );
}
