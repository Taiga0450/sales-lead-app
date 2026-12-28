import { NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { updateLead, LEAD_STATUSES } from "@/lib/google/sheets";
import { EDITABLE_INFO_FIELDS, HEARING_STATUSES, type EditableInfoField } from "@/lib/leads";
import { syncLeadToHubSpot } from "@/lib/hubspot";
import { getSharedAccountKey, isSharedAccountEmail } from "@/lib/actingAs";
import { appendShareRegiCall } from "@/lib/google/serviceSheets";
import { isSupervisorEmail } from "@/lib/callShifts";

export async function POST(request: Request, ctx: RouteContext<"/api/leads/[id]/status">) {
  const { id } = await ctx.params;

  let accessToken: string;
  let callerEmail: string | undefined;
  try {
    const session = await requireSession();
    accessToken = session.accessToken!;
    callerEmail = session.user?.email ?? undefined;
  } catch {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    status?: string;
    /** ヒアリング状況。空文字は未選択に戻す。 */
    hearingStatus?: string;
    memo?: string;
    shareRegiMemo?: string;
    /** 在宅医療機関情報。 */
    medicalInfo?: string;
    /** 在宅医療機関情報を聞いた日時（YYYY-MM-DD HH:mm）。空文字で消す。 */
    medicalInfoHeardAt?: string;
    calledAt?: string;
    assignee?: string;
    name?: string;
    info?: Partial<Record<EditableInfoField, unknown>>;
    onBehalfOfName?: string;
  };

  // 基本情報（医療機関名・種別・電話番号・地域・住所・メール）の書き換え。他の項目とは別の
  // リクエストとして扱い、ここで保存して返す。医療機関名は空欄不可。シェアレジ担当者は
  // オンコール側の記録を編集しない方針のため不可。名前を変えただけではHubSpotへは送らない
  // （HubSpot同期はフェーズ・架電メモ・架電日の変更時のみ。次の同期で新しい名前で探し直す）。
  if (body.info !== undefined || body.name !== undefined) {
    if (getSharedAccountKey(callerEmail ?? "") === "shareregi") {
      return NextResponse.json({ error: "基本情報を変更する権限がありません" }, { status: 403 });
    }
    const raw: Partial<Record<EditableInfoField, unknown>> = { ...(body.info ?? {}) };
    if (body.name !== undefined) raw.医療機関名 = body.name;

    const infoPatch: Partial<Record<EditableInfoField, string>> = {};
    for (const field of EDITABLE_INFO_FIELDS) {
      if (raw[field] === undefined) continue;
      if (typeof raw[field] !== "string") {
        return NextResponse.json({ error: `${field}の値が不正です` }, { status: 400 });
      }
      const value = (raw[field] as string).trim();
      if (value.length > 200) {
        return NextResponse.json({ error: `${field}は200文字以内で入力してください` }, { status: 400 });
      }
      infoPatch[field] = value;
    }
    if (infoPatch.医療機関名 !== undefined && !infoPatch.医療機関名) {
      return NextResponse.json({ error: "医療機関名を入力してください" }, { status: 400 });
    }
    if (Object.keys(infoPatch).length === 0) {
      return NextResponse.json({ error: "変更する項目がありません" }, { status: 400 });
    }

    try {
      // RAWで書き込む：電話番号の先頭の0が消えたり、「=」で始まる文字が数式になったりしないように。
      const updated = await updateLead(accessToken, id, infoPatch, { raw: true });
      return NextResponse.json({ lead: updated });
    } catch (error) {
      console.error(error);
      return NextResponse.json({ error: "更新に失敗しました" }, { status: 500 });
    }
  }

  if (body.status && !LEAD_STATUSES.includes(body.status as (typeof LEAD_STATUSES)[number])) {
    return NextResponse.json({ error: "不正なステータスです" }, { status: 400 });
  }
  if (body.hearingStatus && !HEARING_STATUSES.includes(body.hearingStatus as (typeof HEARING_STATUSES)[number])) {
    return NextResponse.json({ error: "不正なヒアリング状況です" }, { status: 400 });
  }
  if (body.medicalInfoHeardAt && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(body.medicalInfoHeardAt)) {
    return NextResponse.json({ error: "聞いた日時の形式が不正です" }, { status: 400 });
  }

  // シェアレジの共有アカウントでは、シェアレジメモの保存＝架電として「誰が」架電したかを記録する。
  // 名前が無いと件数を集計できないため、画面上部のバナーで架電者を選ぶまで保存させない。
  const isShareRegiAccount = getSharedAccountKey(callerEmail ?? "") === "shareregi";
  const shareRegiCaller = body.onBehalfOfName?.trim() ?? "";
  if (isShareRegiAccount && body.shareRegiMemo !== undefined && !shareRegiCaller) {
    return NextResponse.json(
      { error: "架電した人の名前が選ばれていません。画面上部で名前を選んでから保存してください。" },
      { status: 400 },
    );
  }

  try {
    const patch: Record<string, string> = {};
    if (body.status) patch.ステータス = body.status;
    if (body.hearingStatus !== undefined) patch.ヒアリング状況 = body.hearingStatus;
    if (body.memo !== undefined) patch.メモ = body.memo;
    if (body.shareRegiMemo !== undefined) patch.シェアレジメモ = body.shareRegiMemo;
    if (body.medicalInfo !== undefined) patch.在宅医療機関情報 = body.medicalInfo;
    if (body.medicalInfoHeardAt !== undefined) patch.在宅医療機関情報_聞いた日時 = body.medicalInfoHeardAt;
    // バイトメンバーは全員contact-sales@oncall-japan.comという共有アカウントでログインしているため、
    // 記録者をセッションのメールアドレスのままにすると誰が入力したか分からなくなる。共有アカウント
    // （または代理入力できる統括担当者）からの場合は、クライアントが申告した名前(onBehalfOfName)を
    // 代わりに使う。
    const onBehalfOfName = body.onBehalfOfName?.trim();
    const useOnBehalfOf =
      onBehalfOfName && (isSharedAccountEmail(callerEmail ?? "") || isSupervisorEmail(callerEmail ?? ""));
    const recordedBy = useOnBehalfOf ? onBehalfOfName : (callerEmail ?? "");
    if (body.calledAt !== undefined) {
      patch.架電日 = body.calledAt;
      patch.架電者 = body.calledAt ? recordedBy : "";
    }
    // 日時や内容を消しただけのときは、もう一方がまだ残っている場合があるため入力者は変えない。
    if (body.medicalInfo?.trim() || body.medicalInfoHeardAt) patch.在宅医療機関情報_入力者 = recordedBy;
    if (body.assignee !== undefined) patch.担当者 = body.assignee;

    const updated = await updateLead(accessToken, id, patch);

    if (isShareRegiAccount && body.shareRegiMemo !== undefined) {
      try {
        await appendShareRegiCall({
          leadId: id,
          leadName: updated.医療機関名,
          callerName: shareRegiCaller,
          calledAt: new Date().toISOString(),
        });
      } catch (error) {
        // メモ自体は保存済み。記録の失敗でメモ保存までエラー扱いにしない
        console.error("shareregi call log failed", error);
      }
    }

    if (body.status !== undefined || body.memo !== undefined || body.calledAt !== undefined) {
      // HubSpotに一致する医療機関が無い（新規作成はしない）・反映エラーの場合は、リードに印を付けて
      // アプリ上で「HubSpot未反映」と分かるようにする。反映できたら印を消す。
      let syncMark = updated.HubSpot連携;
      try {
        const result = await syncLeadToHubSpot(updated);
        if (result === "synced") syncMark = "";
        if (result === "not_found") syncMark = "未反映";
      } catch (error) {
        console.error("HubSpot sync failed", error);
        syncMark = "未反映（エラー）";
      }
      if (syncMark !== updated.HubSpot連携) {
        try {
          const marked = await updateLead(accessToken, id, { HubSpot連携: syncMark });
          return NextResponse.json({ lead: marked });
        } catch (error) {
          console.error("HubSpot sync mark failed", error);
        }
      }
    }

    return NextResponse.json({ lead: updated });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "更新に失敗しました" }, { status: 500 });
  }
}
