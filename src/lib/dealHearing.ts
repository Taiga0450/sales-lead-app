/**
 * Pure constants/types for the "dealHearing" Google Sheets tab — kept separate from
 * lib/google/sheets.ts (pulls in googleapis) and lib/hubspot.ts (needs HUBSPOT_ACCESS_TOKEN),
 * same reasoning as lib/leads.ts: importing either from a "use client" file would bundle
 * server-only code/secrets into the browser.
 *
 * This tab holds 商談報告×Hubspot hearing-content rows that are NOT (yet) backed by a real
 * HubSpot Deal — e.g. bulk-imported from a spreadsheet where HubSpot writes were skipped on
 * purpose. Rows with a hubspotDealId are shown merged with live HubSpot data; rows without one
 * are sheet-only until someone links/creates the HubSpot side.
 */
export const DEAL_HEARING_HEADERS = [
  "id",
  "dealname",
  "hubspotDealId",
  "ownerName",
  "category",
  "probability",
  "plan",
  "product",
  "chart",
  "chartTranscribed",
  "expectedRevenue",
  "area",
  "firstMeetingDate",
  "patientsPerMonth",
  "callsPerMonth",
  "visitsPerMonth",
  "hearingNotes",
  "status",
  "dealStage",
  "contractDate",
  "createdAt",
  // 後から追加した列（既存行の列位置を変えないよう末尾に足す）
  "dealType",
] as const;

export type DealHearingField = (typeof DEAL_HEARING_HEADERS)[number];
export type DealHearingRow = Record<DealHearingField, string>;

/** UI上はこの4値のみ選択させる（HubSpot側のcategory enumは6値だが、この画面では4値に統合する）。 */
export const HEARING_CATEGORIES = ["TC案件", "FD案件", "自院完結", "その他"] as const;
export type HearingCategory = (typeof HEARING_CATEGORIES)[number];

/**
 * 取引ステージ。進行4段階はHubSpotの実パイプラインステージとラベルが一致している
 * （appointmentscheduled=初回商談, qualifiedtobuy=見積提出, contractsent=口頭受注, closedwon=クローズ済み）。
 * 「失注」は進行バーには乗せない別枠の状態で、HubSpotのclosedlostには反映しない方針
 * （売上ダッシュボードの受注率計算に影響を与えないため）。
 */
export const DEAL_STAGES = ["初回商談", "見積提出", "口頭受注", "クローズ済み"] as const;
export type DealStage = (typeof DEAL_STAGES)[number];
export const LOST_STAGE = "失注" as const;
export type DealStageOrLost = DealStage | typeof LOST_STAGE | "";

/** 商談タイプ。HubSpotの`keiyakutaipu`（ラベル「商談タイプ」）のenum値と同じ。 */
export const DEAL_TYPES = ["新規", "アップセル"] as const;
export type DealType = (typeof DEAL_TYPES)[number];

/** 営業の地域。担当者ごとにどちらかに属する。 */
export const SALES_REGIONS = ["関東", "大阪"] as const;
export type SalesRegion = (typeof SALES_REGIONS)[number];

/** 商談報告×Hubspot画面の「取引担当者」選択肢と、その担当者の地域（関東：森・富田、大阪：松本・松長）。 */
export const OWNER_REGION = {
  森: "関東",
  富田: "関東",
  松本: "大阪",
  松長: "大阪",
} as const satisfies Record<string, SalesRegion>;
export type DealOwner = keyof typeof OWNER_REGION;
export const DEAL_OWNERS = Object.keys(OWNER_REGION) as DealOwner[];

/** 指定した地域の担当者。 */
export function ownersOf(region: SalesRegion): DealOwner[] {
  return DEAL_OWNERS.filter((o) => OWNER_REGION[o] === region);
}

/** 担当者名（シート上の短い表記）の地域。担当者が未設定・一覧にない場合はnull。 */
export function regionOfOwner(ownerName: string): SalesRegion | null {
  return ownerName in OWNER_REGION ? OWNER_REGION[ownerName as DealOwner] : null;
}

/**
 * ログインした人のメールアドレス → 地域。商談報告などで最初に表示する地域に使う
 * （切り替えれば誰でも両方の地域を見られる）。ここに載っていない人は関東で表示する。
 */
const REGION_BY_EMAIL: Record<string, SalesRegion> = {
  "t.mori@oncall-japan.com": "関東",
};

export function regionOfEmail(email: string | null | undefined): SalesRegion {
  return REGION_BY_EMAIL[(email ?? "").toLowerCase()] ?? "関東";
}

/**
 * 商談報告×Hubspot画面の一覧に表示する1件分。HubSpotの実データ（source: "hubspot"）と、
 * まだHubSpotに反映していないシート上だけのデータ（source: "sheet"）を同じ形にそろえてマージする。
 */
export interface HearingListItem {
  id: string;
  source: "hubspot" | "sheet";
  dealname: string;
  ownerName: string;
  category: HearingCategory | "";
  probability: string;
  plan: string;
  product: string;
  chart: string;
  chartTranscribed: boolean | null;
  expectedRevenue: number | null;
  area: string;
  firstMeetingDate: string;
  patientsPerMonth: number | null;
  callsPerMonth: number | null;
  visitsPerMonth: number | null;
  hearingNotes: string;
  dealStage: DealStageOrLost;
  contractDate: string;
  dealType: DealType | "";
}

export interface FiscalHalf {
  fiscalYear: number;
  half: "上半期" | "下半期";
}

/**
 * 会計年度（4月始まり）の上半期(4/1〜9/30)・下半期(10/1〜翌3/31)。指定した日付がどちらに属するかを判定する。
 * 商談報告×Hubspot画面（期間フィルタ）と売上ダッシュボード（目標設定）の両方で同じ定義を使う。
 */
export function fiscalHalfOf(dateStr: string): FiscalHalf | null {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = d.getMonth(); // 0-11
  if (m >= 3 && m <= 8) return { fiscalYear: y, half: "上半期" }; // 4-9月
  if (m >= 9) return { fiscalYear: y, half: "下半期" }; // 10-12月
  return { fiscalYear: y - 1, half: "下半期" }; // 1-3月は前年度の下半期
}

/** 指定した日時が属する上半期/下半期の実際の開始日・終了日（YYYY-MM-DD）を返す（「今期」の判定に使う）。 */
export function fiscalHalfRange(now: Date): FiscalHalf & { startDate: string; endDate: string } {
  const y = now.getFullYear();
  const m = now.getMonth();
  if (m >= 3 && m <= 8) return { fiscalYear: y, half: "上半期", startDate: `${y}-04-01`, endDate: `${y}-09-30` };
  if (m >= 9) return { fiscalYear: y, half: "下半期", startDate: `${y}-10-01`, endDate: `${y + 1}-03-31` };
  return { fiscalYear: y - 1, half: "下半期", startDate: `${y - 1}-10-01`, endDate: `${y}-03-31` };
}

export function dealHearingRowToListItem(row: DealHearingRow): HearingListItem {
  // シートは人が直接編集することもあるため、数値のつもりで空白や全角混じりの文字が入る場合がある。
  // Number()がNaNを返すと、そのままではreduce()の合計全体がNaNに化けてしまうため、
  // 数値として読めない値は「未入力」と同じ扱い（null）にする。
  const num = (v: string) => {
    if (v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const category = row.category as HearingCategory | "";
  return {
    id: row.id,
    source: "sheet",
    dealname: row.dealname,
    ownerName: row.ownerName,
    category: HEARING_CATEGORIES.includes(category as HearingCategory) ? category : "",
    probability: row.probability,
    plan: row.plan,
    product: row.product,
    chart: row.chart,
    chartTranscribed: !row.chartTranscribed ? null : row.chartTranscribed.toLowerCase() === "true",
    expectedRevenue: num(row.expectedRevenue),
    area: row.area,
    firstMeetingDate: row.firstMeetingDate,
    patientsPerMonth: num(row.patientsPerMonth),
    callsPerMonth: num(row.callsPerMonth),
    visitsPerMonth: num(row.visitsPerMonth),
    hearingNotes: row.hearingNotes,
    dealStage: (row.dealStage as DealStageOrLost) || "",
    contractDate: row.contractDate,
    dealType: DEAL_TYPES.includes(row.dealType as DealType) ? (row.dealType as DealType) : "",
  };
}
