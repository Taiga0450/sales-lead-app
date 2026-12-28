/**
 * Pure constants/types shared by server code and client components.
 * Kept separate from lib/google/sheets.ts, which pulls in `googleapis` —
 * importing that from a "use client" file would bundle Node-only deps for the browser.
 *
 * Column order is optimized for scanning during telemarketing (架電) and email
 * outreach — name/phone/region/status up front, less-frequently-needed fields at the end.
 */
export const LEAD_HEADERS = [
  "医療機関名",
  "種別",
  "電話番号",
  "地域",
  "地域特徴",
  "住所",
  "メールアドレス",
  "担当者",
  "ステータス",
  "総合スコア",
  "適合度スコア",
  "規模スコア",
  "地域スコア",
  "事業内容メモ",
  "メモ",
  "送信日",
  "架電日",
  "架電者",
  "登録日",
  "情報ソースURL",
  "件名",
  "本文",
  "下書きID",
  "id",
  "シェアレジメモ",
  // アプリ→HubSpotの反映結果。一致する医療機関がHubSpotに無く反映できなかった場合に「未反映」が入る
  "HubSpot連携",
  // 架電でどこまで聞けたか（HEARING_STATUSES）。空欄は未選択。HubSpotには送らない
  "ヒアリング状況",
  // 架電前に見る医療機関の情報（在宅の体制など）の自由記入。HubSpotには送らない
  "在宅医療機関情報",
  // 在宅医療機関情報を聞いた日時（YYYY-MM-DD HH:mm）
  "在宅医療機関情報_聞いた日時",
  // 在宅医療機関情報（内容か日時）を最後に入力した人。架電者と同じ決め方で自動で入る
  "在宅医療機関情報_入力者",
] as const;

export type LeadField = (typeof LEAD_HEADERS)[number];
export type LeadRow = Record<LeadField, string>;

/** 一覧・詳細の「基本情報を編集」で書き換えられる項目。 */
export const EDITABLE_INFO_FIELDS = ["医療機関名", "種別", "電話番号", "地域", "住所", "メールアドレス"] as const;
export type EditableInfoField = (typeof EDITABLE_INFO_FIELDS)[number];

/**
 * フェーズは営業の進行段階を表す。架電の有無は独立した「架電日」で管理する。
 */
export const LEAD_STATUSES = [
  "未活動",
  "対象外",
  "受付NG",
  "不在",
  "キーマンNG",
  // 他社の夜間・休日往診代行をすでに使っている医療機関（2026-10 追加）
  "他社利用（ファストドクター）",
  "他社利用（当直連携基盤）",
  "他社利用（その他）",
  "資料送付",
  "商談獲得",
  "契約医療機関",
] as const;

/**
 * ヒアリング状況。フェーズ（営業の進み具合）とは別に、架電でどこまで情報を聞けたかを表す。
 * フェーズの「受付NG」と紛らわしくならないよう、聞けなかった場合は「ヒアリング不可」とする。
 */
export const HEARING_STATUSES = ["ヒアリング不可", "一部ヒアリング", "ヒアリング済み"] as const;
export type HearingStatus = (typeof HEARING_STATUSES)[number];

/**
 * シートの日時を datetime-local の形（YYYY-MM-DDTHH:mm）にする。シート側で日時として扱われると
 * 「2026/12/28 9:05:00」のような表記に変わることがあるため、区切りや桁数の違いを吸収する。
 * 日時として読めない値は空にする。
 */
export function toDateTimeInput(value: string): string {
  const m = value.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[T ]+(\d{1,2}):(\d{2})/);
  if (!m) return "";
  const p = (s: string) => s.padStart(2, "0");
  return `${m[1]}-${p(m[2])}-${p(m[3])}T${p(m[4])}:${m[5]}`;
}

/** 在宅医療機関情報が空のときに、入力欄へあらかじめ入れておくヒアリング項目。 */
export const MEDICAL_INFO_TEMPLATE = ["・カルテ：", "・患者人数：", "・代行の利用：", "・担当者名："].join("\n");

/** 在宅医療機関情報の入力欄に表示する文字。まだ記入が無いリードにはテンプレートを出す。 */
export function toMedicalInfoInput(info: string): string {
  return info.trim() === "" ? MEDICAL_INFO_TEMPLATE : info;
}

/**
 * 入力欄の文字を保存用に直す。テンプレートのまま何も書かれていなければ空として扱い、
 * 欄を開いただけのリードに空のテンプレートが保存されないようにする。
 */
export function fromMedicalInfoInput(value: string): string {
  return value.trim() === MEDICAL_INFO_TEMPLATE ? "" : value;
}

/**
 * 「誰が何日に架電したか」で絞り込むための担当者一覧。担当者を管理するマスタが無いため、
 * 実際に使われている担当者（担当者欄）・架電者（架電時にログイン中のGoogleアカウントが
 * 自動で入る欄）の値をリードから集めて選択肢にする。
 */
export function deriveAssigneeOptions(leads: LeadRow[]): string[] {
  const values = new Set<string>();
  for (const lead of leads) {
    if (lead.担当者) values.add(lead.担当者);
    if (lead.架電者) values.add(lead.架電者);
  }
  return [...values].sort();
}
