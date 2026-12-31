import { Clock, Settings, Package, Truck, Check, Calendar, Info, Eye, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  PRODUCTION_STAGES,
  type ProductionStageKey,
  formatTurkishDeliveryDate,
} from "@/lib/production-stage";

interface SchoolOrderTrackerProps {
  schoolName: string;
  city?: string | null;
  stage: ProductionStageKey;
  estimatedDeliveryDate?: string | null;
  isAdmin?: boolean;
  onAdminEnterPortal?: () => void;
}

const STAGE_STYLES: Record<
  ProductionStageKey,
  {
    icon: typeof Clock;
    activeCircle: string;
    completedCircle: string;
    activeText: string;
    activeBadge: string;
    connectorCompleted: string;
  }
> = {
  bekliyor: {
    icon: Clock,
    activeCircle:
      "bg-zinc-500/20 border-zinc-400 text-zinc-200 shadow-[0_0_24px_rgba(161,161,170,0.28)]",
    completedCircle: "bg-zinc-400 border-zinc-400 text-zinc-950",
    activeText: "text-zinc-200",
    activeBadge: "bg-zinc-500/20 text-zinc-200 border-zinc-400/40",
    connectorCompleted: "bg-zinc-400/70",
  },
  uretimde: {
    icon: Settings,
    activeCircle:
      "bg-indigo-500/20 border-indigo-400 text-indigo-300 shadow-[0_0_24px_rgba(129,140,248,0.35)]",
    completedCircle: "bg-indigo-500 border-indigo-400 text-white",
    activeText: "text-indigo-300",
    activeBadge: "bg-indigo-500/20 text-indigo-300 border-indigo-400/40",
    connectorCompleted: "bg-indigo-400/80",
  },
  kargoya_hazir: {
    icon: Package,
    activeCircle:
      "bg-amber-500/20 border-[#A67C52] text-amber-300 shadow-[0_0_24px_rgba(166,124,82,0.4)]",
    completedCircle: "bg-[#A67C52] border-[#A67C52] text-white",
    activeText: "text-amber-300",
    activeBadge: "bg-[#A67C52]/20 text-amber-300 border-[#A67C52]/50",
    connectorCompleted: "bg-[#A67C52]",
  },
  teslim_edildi: {
    icon: Truck,
    activeCircle:
      "bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.35)]",
    completedCircle: "bg-emerald-500 border-emerald-400 text-zinc-950",
    activeText: "text-emerald-300",
    activeBadge: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40",
    connectorCompleted: "bg-emerald-400",
  },
};

export function SchoolOrderTracker({
  schoolName,
  city,
  stage,
  estimatedDeliveryDate,
  isAdmin = false,
  onAdminEnterPortal,
}: SchoolOrderTrackerProps) {
  const currentIndex = Math.max(
    0,
    PRODUCTION_STAGES.findIndex((s) => s.key === stage),
  );
  const currentMeta = PRODUCTION_STAGES[currentIndex] || PRODUCTION_STAGES[0];
  const currentStyle = STAGE_STYLES[currentMeta.key];
  const formattedDate = formatTurkishDeliveryDate(estimatedDeliveryDate, false);
  const isDelivered = currentMeta.key === "teslim_edildi";

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#09090B] via-[#131214] to-[#09090B] text-white font-sans relative overflow-x-hidden flex flex-col">
      {isAdmin && (
        <div className="bg-red-500/90 backdrop-blur text-white py-2.5 px-4 text-sm font-medium z-[100] relative flex flex-wrap items-center justify-center gap-3 shadow-lg">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0" />
            <span>Admin Görünümü: Bu portal şu anda dış kullanıcılara PASİF durumdadır.</span>
          </div>
          {onAdminEnterPortal && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onAdminEnterPortal}
              className="h-7 px-3 text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-lg cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 mr-1.5" />
              Portala Gir / Seçimleri Önizle
            </Button>
          )}
        </div>
      )}

      {/* Ambient glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/4 w-[420px] h-[420px] bg-[#A67C52]/12 rounded-full blur-[130px]" />
        <div className="absolute bottom-0 right-1/4 w-[380px] h-[380px] bg-indigo-500/8 rounded-full blur-[130px]" />
      </div>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-12 sm:py-16">
        <div className="w-full max-w-4xl space-y-8">
          {/* Logo & School Header */}
          <div className="flex flex-col items-center text-center space-y-4">
            <img
              src="/logo-light.png"
              alt="ALBÜMEVİ"
              className="w-48 sm:w-56 h-auto object-contain opacity-95"
            />

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-white/75">
              <Lock className="w-3.5 h-3.5 text-[#A67C52]" />
              <span>Seçim Süreci Tamamlandı • Canlı Sipariş Takibi</span>
            </div>

            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                {schoolName}
              </h1>
              {city && <p className="text-sm text-white/50 font-medium">{city}</p>}
            </div>
          </div>

          {/* Main Tracking Card */}
          <div className="rounded-3xl bg-[#131316]/95 backdrop-blur-xl border border-white/10 p-6 sm:p-10 shadow-2xl space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 border-b border-white/10">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#A67C52]">
                  CANLI ÜRETİM HUNİSİ
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-white mt-1">
                  Sipariş Üretim & Teslimat Durumu
                </h2>
              </div>
              <span
                className={`inline-flex items-center gap-2 self-start sm:self-center px-3.5 py-1.5 rounded-xl border text-xs font-bold ${currentStyle.activeBadge}`}
              >
                <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
                {currentMeta.label}
              </span>
            </div>

            {/* 4-Step Responsive Stepper */}
            <div className="relative py-2">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 md:gap-0 relative">
                {PRODUCTION_STAGES.map((item, idx) => {
                  const style = STAGE_STYLES[item.key];
                  const Icon = style.icon;
                  const isActive = idx === currentIndex;
                  const isPast = idx < currentIndex;
                  const isCompleted = isPast || isActive;

                  return (
                    <div
                      key={item.key}
                      className="relative flex md:flex-col items-center md:text-center gap-4 md:gap-0"
                    >
                      {/* Desktop Horizontal Connector */}
                      {idx < PRODUCTION_STAGES.length - 1 && (
                        <div className="hidden md:block absolute top-7 left-[calc(50%+30px)] right-[calc(-50%+30px)] h-[2px] bg-white/10">
                          <div
                            className={`h-full transition-all duration-500 ${
                              isPast ? style.connectorCompleted : "w-0"
                            }`}
                          />
                        </div>
                      )}

                      {/* Mobile Vertical Connector */}
                      {idx < PRODUCTION_STAGES.length - 1 && (
                        <div className="md:hidden absolute left-7 top-14 -bottom-6 w-[2px] bg-white/10">
                          <div
                            className={`w-full transition-all duration-500 ${
                              isPast ? `h-full ${style.connectorCompleted}` : "h-0"
                            }`}
                          />
                        </div>
                      )}

                      {/* Step Circle */}
                      <div
                        className={`relative z-10 w-14 h-14 rounded-2xl border-2 flex items-center justify-center shrink-0 transition-all duration-300 ${
                          isActive
                            ? style.activeCircle
                            : isPast
                              ? style.completedCircle
                              : "bg-black/40 border-white/10 text-white/25"
                        }`}
                      >
                        {isPast ? (
                          <Check className="w-6 h-6 stroke-[2.75]" />
                        ) : (
                          <Icon
                            className={`w-6 h-6 ${isActive && item.key === "uretimde" ? "animate-spin" : ""}`}
                            style={
                              isActive && item.key === "uretimde"
                                ? { animationDuration: "8s" }
                                : undefined
                            }
                          />
                        )}
                      </div>

                      {/* Step Label */}
                      <div className="md:mt-4 text-left md:text-center">
                        <div
                          className={`text-sm sm:text-base font-bold transition-colors ${
                            isActive ? style.activeText : isPast ? "text-white/90" : "text-white/35"
                          }`}
                        >
                          {item.label}
                        </div>
                        <div className="text-[11px] font-medium mt-0.5 text-white/40">
                          {isActive ? "Güncel Aşama" : isPast ? "Tamamlandı" : `Adım ${idx + 1}`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Stage Description + Delivery Date */}
            <div className="pt-6 border-t border-white/10 space-y-4">
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 px-5 py-4 text-sm text-white/80 leading-relaxed text-center">
                {currentMeta.description}
              </div>

              {formattedDate && (
                <div
                  className={`rounded-2xl border px-5 py-4 flex flex-col sm:flex-row items-center justify-center gap-2.5 text-center ${
                    isDelivered
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      : "bg-[#A67C52]/10 border-[#A67C52]/35 text-[#E5C5A3]"
                  }`}
                >
                  <Calendar
                    className={`w-5 h-5 shrink-0 ${
                      isDelivered ? "text-emerald-400" : "text-[#A67C52]"
                    }`}
                  />
                  <span className="text-sm sm:text-base font-semibold">
                    {isDelivered ? "Teslim Edildi:" : "Tahmini Teslim Tarihi:"}{" "}
                    <strong className="text-white font-bold">{formattedDate}</strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Polite Informational Footer Note */}
          <p className="text-center text-xs sm:text-sm text-white/45 max-w-2xl mx-auto leading-relaxed">
            Sipariş seçim süreci sona ermiştir ve portal seçim girişine kapalıdır. Bu sayfa
            üzerinden okulunuzun üretim ve teslimat sürecini canlı olarak takip edebilirsiniz.
            Sorularınız için Albümevi ile iletişime geçebilirsiniz.
          </p>
        </div>
      </main>
    </div>
  );
}
