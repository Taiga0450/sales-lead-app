"use client";

import { ReorderModal } from "@/components/ListTabs";

/** リストの並び替え画面の見た目・ドラッグ操作の確認用（サンプルデータのみ・閲覧にはログインが必要。保存はできない）。 */
const SAMPLE = [
  { name: "【サンプルエリアA】", category: "往診代行" },
  { name: "【サンプルエリアB】", category: "往診代行" },
  { name: "【サンプルエリアC】", category: "往診代行" },
  { name: "【サンプルエリアD】", category: "往診代行" },
  { name: "シェアレジ : サンプル1", category: "シェアレジ" },
  { name: "シェアレジ : サンプル2", category: "シェアレジ" },
].map((l, i) => ({ ...l, id: `s${i}`, region: "", status: "all", keyword: "", call: "all", assignee: "", sortOrder: String(i + 1) }));

export default function ListsPreviewPage() {
  return <ReorderModal lists={SAMPLE} onClose={() => {}} onSaved={() => {}} />;
}
