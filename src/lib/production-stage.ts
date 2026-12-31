export type ProductionStageKey = "bekliyor" | "uretimde" | "kargoya_hazir" | "teslim_edildi";

export interface ProductionStageMeta {
  key: ProductionStageKey;
  label: string;
  description: string;
}

export const PRODUCTION_STAGES: ProductionStageMeta[] = [
  {
    key: "bekliyor",
    label: "Bekliyor",
    description: "Siparişiniz sıraya alındı ve üretim planlaması bekleniyor.",
  },
  {
    key: "uretimde",
    label: "Üretimde",
    description: "Albüm ve baskı ürünleriniz atölyemizde özenle hazırlanıyor.",
  },
  {
    key: "kargoya_hazir",
    label: "Kargoya Hazır",
    description: "Ürünleriniz kalite kontrolünden geçti ve teslimata hazırlanıyor.",
  },
  {
    key: "teslim_edildi",
    label: "Teslim Edildi",
    description: "Siparişiniz okulunuza teslim edilmiştir.",
  },
];

export function normalizeProductionStage(raw?: string | null): ProductionStageKey {
  const val = String(raw || "")
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/\s+/g, "_");

  if (!val) return "bekliyor";
  if (val === "uretimde" || val === "üretimde" || val === "processing") return "uretimde";
  if (val === "kargoya_hazir" || val === "kargoya_hazır" || val === "shipped") {
    return "kargoya_hazir";
  }
  if (val === "teslim_edildi" || val === "completed" || val === "delivered") {
    return "teslim_edildi";
  }
  return "bekliyor";
}

export function stageKeyToLegacyLabel(stage: ProductionStageKey): string {
  const found = PRODUCTION_STAGES.find((s) => s.key === stage);
  return found ? found.label : "Bekliyor";
}

export function getSchoolProductionStage(school: any): ProductionStageKey {
  return normalizeProductionStage(
    school?.production_stage ??
      school?.package_statuses?.production_stage ??
      school?.package_statuses?.global_status ??
      "bekliyor",
  );
}

export function getSchoolEstimatedDeliveryDate(school: any): string | null {
  const raw =
    school?.estimated_delivery_date ?? school?.package_statuses?.estimated_delivery_date ?? null;
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  return isoMatch ? isoMatch[1] : trimmed;
}

export function formatTurkishDeliveryDate(rawDate?: string | null, short = false): string | null {
  if (!rawDate || typeof rawDate !== "string") return null;
  const trimmed = rawDate.trim();
  if (!trimmed) return null;

  const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  let dateObj: Date;
  if (ymd) {
    dateObj = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0);
  } else {
    dateObj = new Date(trimmed);
  }

  if (Number.isNaN(dateObj.getTime())) return trimmed;

  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: short ? "short" : "long",
    year: "numeric",
  }).format(dateObj);
}

export async function updateSchoolProductionTracking(
  supabaseClient: any,
  school: any,
  updates: {
    production_stage: ProductionStageKey;
    estimated_delivery_date: string | null;
    extraFields?: Record<string, any>;
  },
) {
  const basePkgStatuses =
    school?.package_statuses && typeof school.package_statuses === "object"
      ? school.package_statuses
      : {};

  const legacyLabel = stageKeyToLegacyLabel(updates.production_stage);
  const cleanDate = updates.estimated_delivery_date?.trim() || null;

  const nextPackageStatuses = {
    ...basePkgStatuses,
    ...(updates.extraFields?.package_statuses || {}),
    production_stage: updates.production_stage,
    global_status: legacyLabel,
    estimated_delivery_date: cleanDate,
  };

  const basePayload: Record<string, any> = {
    ...(updates.extraFields || {}),
    package_statuses: nextPackageStatuses,
  };

  const primaryRes = await supabaseClient
    .from("schools")
    .update({
      ...basePayload,
      production_stage: updates.production_stage,
      estimated_delivery_date: cleanDate,
    })
    .eq("id", school.id);

  if (primaryRes.error) {
    const errMsg = String(primaryRes.error.message || "").toLowerCase();
    const errCode = String(primaryRes.error.code || "");
    const isMissingColumn =
      errCode === "42703" ||
      errCode === "PGRST204" ||
      ((errMsg.includes("production_stage") || errMsg.includes("estimated_delivery_date")) &&
        (errMsg.includes("column") || errMsg.includes("schema cache")));

    if (!isMissingColumn) {
      throw new Error(primaryRes.error.message);
    }

    const fallbackRes = await supabaseClient
      .from("schools")
      .update(basePayload)
      .eq("id", school.id);

    if (fallbackRes.error) {
      throw new Error(fallbackRes.error.message);
    }
  }

  return {
    production_stage: updates.production_stage,
    estimated_delivery_date: cleanDate,
    package_statuses: nextPackageStatuses,
  };
}
