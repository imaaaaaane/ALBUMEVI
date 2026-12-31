import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useMemo } from "react";
import {
  Plus,
  Link2,
  Copy,
  Check,
  Loader2,
  School as SchoolIcon,
  Package,
  FileWarning,
  Info,
  X,
  UploadCloud,
  FileText,
  ChevronRight,
  ChevronDown,
  Search,
  MapPin,
  ArrowUpDown,
  StickyNote,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Clock,
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Calendar,
  Truck,
} from "lucide-react";
import {
  PRODUCTION_STAGES,
  type ProductionStageKey,
  getSchoolProductionStage,
  getSchoolEstimatedDeliveryDate,
  formatTurkishDeliveryDate,
  stageKeyToLegacyLabel,
  updateSchoolProductionTracking,
} from "@/lib/production-stage";
import { uploadFileToR2, getR2FileUrl, getR2PublicUrl } from "../lib/r2";
import {
  fetchAllRows,
  fetchAllRowsSafe,
  parseSelectionTokens,
  resolveNoteForPackage,
} from "@/lib/supabase-fetch-all";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth-context";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { OrderActions } from "@/components/order-actions";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/dashboard/schools")({
  component: ManageSchools,
});

interface ClassOrderItem {
  id: string;
  package_id: string;
  name: string;
  image_code: string;
  image_url: string;
  class_name: string;
  note: string | null;
}

interface ClassBreakdownItem {
  class_name: string;
  count: number;
  notes_count: number;
  orders: ClassOrderItem[];
}

interface ClassOrdersModalState {
  schoolName: string;
  packageId: string;
  packageName: string;
  className: string;
  orders: ClassOrderItem[];
}

type SectionSortOption = "orders_desc" | "orders_asc" | "alpha_asc" | "alpha_desc";

interface SectionHeaderToolbarProps {
  search: string;
  onSearchChange: (val: string) => void;
  cityFilter: string;
  onCityFilterChange: (val: string) => void;
  cities: string[];
  sort: SectionSortOption;
  onSortChange: (val: SectionSortOption) => void;
  statusFilter?: string;
  onStatusFilterChange?: (val: string) => void;
}

function SectionHeaderToolbar({
  search,
  onSearchChange,
  cityFilter,
  onCityFilterChange,
  cities,
  sort,
  onSortChange,
  statusFilter,
  onStatusFilterChange,
}: SectionHeaderToolbarProps) {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-white/10"
    >
      <div className="relative flex-1 min-w-[200px]">
        <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Okul ara..."
          className="h-9 pl-9 pr-8 bg-[#131316] border-white/10 text-white text-xs rounded-xl focus-visible:ring-1 focus-visible:ring-[#A67C52] focus-visible:border-[#A67C52] placeholder:text-white/40"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <Select value={cityFilter} onValueChange={onCityFilterChange}>
        <SelectTrigger className="w-[160px] h-9 bg-[#131316] border-white/10 text-white text-xs rounded-xl focus:ring-1 focus:ring-[#A67C52]">
          <div className="flex items-center gap-1.5 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#A67C52] shrink-0" />
            <SelectValue placeholder="Tüm Şehirler" />
          </div>
        </SelectTrigger>
        <SelectContent className="bg-[#131316] border-white/10 text-white">
          <SelectItem value="all">Tüm Şehirler</SelectItem>
          {cities.map((city) => (
            <SelectItem key={city} value={city}>
              {city}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {statusFilter !== undefined && onStatusFilterChange && (
        <Select value={statusFilter} onValueChange={onStatusFilterChange}>
          <SelectTrigger className="w-[130px] h-9 bg-[#131316] border-white/10 text-white text-xs rounded-xl focus:ring-1 focus:ring-[#A67C52]">
            <SelectValue placeholder="Durum" />
          </SelectTrigger>
          <SelectContent className="bg-[#131316] border-white/10 text-white">
            <SelectItem value="all">Tümü</SelectItem>
            <SelectItem value="Aktif" className="text-emerald-400">
              Aktif
            </SelectItem>
            <SelectItem value="Pasif" className="text-red-400">
              Pasif
            </SelectItem>
          </SelectContent>
        </Select>
      )}

      <Select value={sort} onValueChange={(v) => onSortChange(v as SectionSortOption)}>
        <SelectTrigger className="w-[225px] h-9 bg-[#131316] border-white/10 text-white text-xs rounded-xl focus:ring-1 focus:ring-[#A67C52]">
          <div className="flex items-center gap-1.5 truncate">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#A67C52] shrink-0" />
            <SelectValue placeholder="Sıralama" />
          </div>
        </SelectTrigger>
        <SelectContent className="bg-[#131316] border-white/10 text-white">
          <SelectItem value="orders_desc">Sipariş Sayısı (Çoktan Aza)</SelectItem>
          <SelectItem value="orders_asc">Sipariş Sayısı (Azdan Çoğa)</SelectItem>
          <SelectItem value="alpha_asc">Alfabetik (A-Z)</SelectItem>
          <SelectItem value="alpha_desc">Alfabetik (Z-A)</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

function usePersistedSectionOpen(sectionKey: string, defaultOpen = false) {
  const storageKey = `albumevi_schools_section_collapsed_${sectionKey}`;
  const [isOpen, setIsOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return defaultOpen;
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored === "true") return false;
      if (stored === "false") return true;
    } catch {
      // Ignore localStorage access errors
    }
    return defaultOpen;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(storageKey, String(!isOpen));
    } catch {
      // Ignore localStorage write errors
    }
  }, [storageKey, isOpen]);

  return [isOpen, setIsOpen] as const;
}

function formatStudentImageCode(student: {
  image_code?: string | null;
  name?: string | null;
  image_url?: string | null;
}): string {
  if (student.image_code && String(student.image_code).trim()) {
    return String(student.image_code).trim();
  }

  const rawName = (student.name || "").trim();
  const urlWithoutQuery = (student.image_url || "").split("?")[0];
  const urlFileName = urlWithoutQuery.split("/").pop() || "";
  const dotIdx = urlFileName.lastIndexOf(".");
  const rawExt = dotIdx !== -1 ? urlFileName.substring(dotIdx + 1).trim() : "";
  const ext = rawExt && /^[a-zA-Z0-9]{2,5}$/.test(rawExt) ? rawExt : "JPG";

  if (!rawName) {
    return urlFileName || `IMG.${ext}`;
  }

  const hasExtension = /\.[a-zA-Z0-9]{2,5}$/.test(rawName);
  const baseName = hasExtension ? rawName.replace(/\.[a-zA-Z0-9]{2,5}$/, "") : rawName;
  const finalExt = hasExtension ? rawName.substring(rawName.lastIndexOf(".") + 1) : ext;

  // Restore camera filename underscore if parseStudentName replaced "_" with " " (e.g. "SER 7010" -> "SER_7010")
  const normalizedBase = /^_*[A-Za-z]{1,6}\s+\d+/.test(baseName)
    ? baseName.replace(/\s+/g, "_")
    : baseName;

  return `${normalizedBase}.${finalExt}`;
}

function buildClassBreakdown(
  students: ClassOrderItem[] = [],
  targetPackageId?: string,
): ClassBreakdownItem[] {
  const classGroups = new Map<string, ClassOrderItem[]>();

  students.forEach((student) => {
    if (targetPackageId && student.package_id !== targetPackageId) {
      return;
    }
    const cName = student.class_name || "Bilinmeyen Şube";
    if (!classGroups.has(cName)) {
      classGroups.set(cName, []);
    }
    classGroups.get(cName)!.push(student);
  });

  return Array.from(classGroups.entries())
    .map(([className, classOrders]) => {
      const sortedOrders = [...classOrders].sort((a, b) =>
        a.image_code.localeCompare(b.image_code, undefined, {
          numeric: true,
          sensitivity: "base",
        }),
      );
      const notesCount = sortedOrders.filter((o) => Boolean(o.note && o.note.trim() !== "")).length;
      return {
        class_name: className,
        count: sortedOrders.length,
        notes_count: notesCount,
        orders: sortedOrders,
      };
    })
    .filter((item) => item.count > 0)
    .sort((a, b) =>
      a.class_name.localeCompare(b.class_name, undefined, {
        numeric: true,
        sensitivity: "base",
      }),
    );
}

interface Student {
  id: string;
  name: string;
  packageSelection: string | null;
  image_url: string;
}

interface SchoolClass {
  id: string;
  className: string;
  studentCount: number;
  students: Student[];
}

function ClassPhotoPreview({ src, alt }: { src: string; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!src) return;
    if (src.startsWith("http") || src.startsWith("blob:") || src.startsWith("data:")) {
      setUrl(src);
    } else {
      getR2FileUrl(src)
        .then((signedUrl) => {
          if (active) setUrl(signedUrl);
        })
        .catch(() => {
          if (active) setUrl(getR2PublicUrl(src));
        });
    }
    return () => {
      active = false;
    };
  }, [src]);

  if (!url) {
    return <div className="w-full h-full animate-pulse bg-white/10 rounded-lg" />;
  }
  return <img src={url} alt={alt} className="w-full h-full object-cover rounded-lg" />;
}

function LocalFilePreview({ file }: { file: File }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  if (!previewUrl) {
    return <div className="w-full h-full animate-pulse bg-white/10 rounded-lg" />;
  }
  return <img src={previewUrl} alt={file.name} className="w-full h-full object-cover rounded-lg" />;
}

function ManageClassesModal({ schoolSlug }: { schoolSlug: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [existingStudents, setExistingStudents] = useState<
    Array<{ id: string; name: string; image_url: string }>
  >([]);
  const [removedStudents, setRemovedStudents] = useState<
    Array<{ id: string; name: string; image_url: string }>
  >([]);
  const [isLoadingPhotos, setIsLoadingPhotos] = useState(false);

  const resetForm = () => {
    setIsEditing(false);
    setEditingClassId(null);
    setNewClassName("");
    setSelectedFiles([]);
    setExistingStudents([]);
    setRemovedStudents([]);
  };

  const { data: classes = [], refetch } = useQuery({
    queryKey: ["classes", schoolSlug],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("classes")
        .select("id, name, students(id, name, image_url)")
        .eq("school_id", schoolSlug)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data.map((c: any) => ({
        id: c.id,
        className: c.name,
        studentCount: c.students?.length ?? 0,
        students: c.students ?? [],
      }));
    },
    enabled: open,
  });

  const handleEditClass = async (classItem: any) => {
    setIsEditing(true);
    setEditingClassId(classItem.id);
    setNewClassName(classItem.className);
    setSelectedFiles([]);
    setRemovedStudents([]);
    setExistingStudents(classItem.students || []);

    setIsLoadingPhotos(true);
    try {
      const { data, error } = await (supabase as any)
        .from("students")
        .select("id, name, image_url")
        .eq("class_id", classItem.id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      setExistingStudents(data || []);
    } catch (err: any) {
      toast.error("Sınıf fotoğrafları yüklenirken bir hata oluştu.");
    } finally {
      setIsLoadingPhotos(false);
    }
  };

  const handleRemoveExistingPhoto = (student: { id: string; name: string; image_url: string }) => {
    setExistingStudents((prev) => prev.filter((s) => s.id !== student.id));
    setRemovedStudents((prev) => [...prev, student]);
  };

  const handleRemoveSelectedFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const parseStudentName = (fileName: string, fallbackIndex: number) => {
    let originalName = fileName;
    const lastDotIdx = originalName.lastIndexOf(".");
    const fileExt = lastDotIdx !== -1 ? originalName.substring(lastDotIdx + 1) : "jpg";
    if (lastDotIdx !== -1) {
      originalName = originalName.substring(0, lastDotIdx);
    }
    originalName = originalName.replace(/[_-]/g, " ").trim();
    if (!originalName) {
      originalName = `Öğrenci ${fallbackIndex}`;
    }
    return { originalName, fileExt };
  };

  const updateClassMutation = useMutation({
    mutationFn: async () => {
      if (!editingClassId || !newClassName.trim()) return;

      // 1. Update class name in DB without duplicating
      const { error: classError } = await (supabase as any)
        .from("classes")
        .update({ name: newClassName.trim() })
        .eq("id", editingClassId);
      if (classError) throw classError;

      // 2. Hard-deletion of existing student records is disabled to protect order selections and notes

      // 3. Upload newly added photos and insert student records
      if (selectedFiles.length > 0) {
        const studentInserts = [];
        for (let i = 0; i < selectedFiles.length; i++) {
          const file = selectedFiles[i];
          const { originalName, fileExt } = parseStudentName(
            file.name,
            existingStudents.length + i + 1,
          );

          const fileName = `${Math.random().toString(36).substring(2, 10)}-${Date.now()}.${fileExt}`;
          const filePath = `${schoolSlug}/${editingClassId}/${fileName}`;

          await uploadFileToR2(file, filePath);

          studentInserts.push({
            class_id: editingClassId,
            name: originalName,
            image_url: filePath,
          });
        }

        const { error: insertStudentsErr } = await (supabase as any)
          .from("students")
          .insert(studentInserts);
        if (insertStudentsErr) throw insertStudentsErr;
      }
    },
    onSuccess: () => {
      const updatedName = newClassName.trim();
      resetForm();
      refetch();
      qc.invalidateQueries({ queryKey: ["orders"] });
      toast.success(`${updatedName} sınıfı başarıyla güncellendi.`);
    },
    onError: (error: any) => {
      toast.error(error.message || "Sınıf güncellenirken bir hata oluştu.");
    },
  });

  const handleAddClass = async () => {
    if (!newClassName.trim() || selectedFiles.length === 0) return;

    setIsProcessing(true);

    try {
      const { data: newClass, error: classError } = await (supabase as any)
        .from("classes")
        .insert({ school_id: schoolSlug, name: newClassName.trim() })
        .select()
        .single();

      if (classError) throw classError;

      const newClassId = newClass.id;
      const studentInserts = [];

      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        const { originalName, fileExt } = parseStudentName(file.name, i + 1);

        const fileName = `${Math.random().toString(36).substring(2, 10)}-${Date.now()}.${fileExt}`;
        const filePath = `${schoolSlug}/${newClassId}/${fileName}`;

        await uploadFileToR2(file, filePath);

        studentInserts.push({
          class_id: newClassId,
          name: originalName,
          image_url: filePath,
        });
      }

      const { error: studentsError } = await (supabase as any)
        .from("students")
        .insert(studentInserts);
      if (studentsError) throw studentsError;

      const createdName = newClassName.trim();
      resetForm();
      refetch();
      qc.invalidateQueries({ queryKey: ["orders"] });
      toast.success(`${createdName} sınıfı ve ${studentInserts.length} öğrenci oluşturuldu.`);
    } catch (error: any) {
      toast.error(error.message || "Fotoğraflar işlenirken bir hata oluştu.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSubmit = () => {
    if (isEditing) {
      updateClassMutation.mutate();
    } else {
      handleAddClass();
    }
  };

  const handleDeleteClass = async (_id: string) => {
    // Hard-deleting classes is disabled to protect all class and student order data
    toast.info("Veri koruma aktif: Şube silme işlemi devre dışı bırakıldı.");
  };

  const isBusy = isProcessing || updateClassMutation.isPending;
  const totalPhotosCount = existingStudents.length + selectedFiles.length;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          resetForm();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 bg-transparent border-white/10 text-white hover:bg-white/5 hover:text-white"
        >
          Şubeleri Yönet
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto bg-[#131316] border border-white/10 text-white">
        <DialogHeader>
          <DialogTitle className="text-white">Şubeleri Yönet</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-white/70">Şube Adı</Label>
              <Input
                placeholder="Örn: 1/A"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                className="bg-white/5 border-white/10 text-white rounded-xl focus-visible:ring-[#A67C52]"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-white/70">Öğrenci Fotoğrafları (VSK)</Label>
                {totalPhotosCount > 0 && (
                  <span className="text-xs text-[#A67C52] font-medium">
                    Toplam {totalPhotosCount} fotoğraf
                  </span>
                )}
              </div>
              <div className="relative group border-2 border-dashed border-white/20 hover:border-[#A67C52] rounded-xl p-5 text-center transition-colors bg-white/5">
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      const filesArray = Array.from(e.target.files);
                      setSelectedFiles((prev) => [...prev, ...filesArray]);
                      e.target.value = "";
                    }
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="pointer-events-none flex flex-col items-center gap-1.5">
                  <UploadCloud className="w-7 h-7 text-[#A67C52]" />
                  <p className="text-white font-medium text-sm">
                    {isEditing
                      ? "Yeni fotoğraf eklemek için sürükleyin veya seçin"
                      : "Fotoğrafları sürükleyin veya seçin"}
                  </p>
                  <p className="text-white/50 text-xs">
                    Aynı anda birden fazla fotoğraf seçebilirsiniz.
                  </p>
                </div>
              </div>

              {/* Photo Preview Area */}
              {(isLoadingPhotos || existingStudents.length > 0 || selectedFiles.length > 0) && (
                <div className="border border-white/10 rounded-xl p-3 bg-black/30 max-h-[220px] overflow-y-auto">
                  {isLoadingPhotos ? (
                    <div className="flex items-center justify-center py-6 text-white/50 text-xs gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-[#A67C52]" />
                      Fotoğraflar yükleniyor...
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                      {existingStudents.map((student) => (
                        <div
                          key={student.id}
                          className="relative group rounded-lg border border-white/10 bg-white/5 p-1.5 flex flex-col items-center"
                        >
                          <div className="w-full aspect-square overflow-hidden rounded-md bg-black/40">
                            <ClassPhotoPreview src={student.image_url} alt={student.name} />
                          </div>
                          <span
                            className="mt-1 text-[11px] text-white/80 truncate w-full text-center"
                            title={student.name}
                          >
                            {student.name}
                          </span>
                        </div>
                      ))}

                      {selectedFiles.map((file, idx) => {
                        const { originalName } = parseStudentName(file.name, idx + 1);
                        return (
                          <div
                            key={`${file.name}-${idx}`}
                            className="relative group rounded-lg border border-[#A67C52]/40 bg-[#A67C52]/10 p-1.5 flex flex-col items-center"
                          >
                            <div className="w-full aspect-square overflow-hidden rounded-md bg-black/40">
                              <LocalFilePreview file={file} />
                            </div>
                            <span
                              className="mt-1 text-[11px] text-white truncate w-full text-center"
                              title={originalName}
                            >
                              {originalName}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSelectedFile(idx)}
                              title="Fotoğrafı Kaldır"
                              className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-500 text-white flex items-center justify-center shadow-md hover:bg-red-600 transition-colors cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isEditing && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetForm}
                  disabled={isBusy}
                  className="h-10 px-4 bg-transparent border-white/10 text-white/70 hover:bg-white/5 hover:text-white rounded-xl"
                >
                  İptal
                </Button>
              )}
              <Button
                onClick={handleSubmit}
                disabled={
                  isBusy || !newClassName.trim() || (!isEditing && selectedFiles.length === 0)
                }
                className="flex-1 h-10 px-0 bg-[#A67C52] hover:bg-[#A67C52]/90 text-white font-bold rounded-xl"
              >
                {isBusy ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : isEditing ? (
                  "Güncelle"
                ) : (
                  "Sınıfı Ekle"
                )}
              </Button>
            </div>
          </div>

          <div className="border border-white/10 rounded-xl mt-4 max-h-[260px] overflow-y-auto">
            <Table>
              <TableHeader className="bg-white/5">
                <TableRow className="border-white/10 hover:bg-transparent">
                  <TableHead className="text-white/70">Şube</TableHead>
                  <TableHead className="text-right text-white/70">Öğr. Sayısı</TableHead>
                  <TableHead className="w-[90px] text-right text-white/70">İşlem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classes.length === 0 ? (
                  <TableRow className="border-white/10 hover:bg-transparent">
                    <TableCell colSpan={3} className="text-center text-white/40 py-8">
                      Kayıtlı sınıf yok.
                    </TableCell>
                  </TableRow>
                ) : (
                  classes.map((c: any) => (
                    <TableRow
                      key={c.id}
                      className={`border-white/10 hover:bg-white/5 transition-colors ${
                        isEditing && editingClassId === c.id ? "bg-[#A67C52]/10" : ""
                      }`}
                    >
                      <TableCell className="font-medium text-white">{c.className}</TableCell>
                      <TableCell className="text-right text-white/70">{c.studentCount}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Düzenle"
                            className="h-8 w-8 text-white/40 hover:text-[#A67C52] hover:bg-[#A67C52]/10 rounded-lg"
                            onClick={() => handleEditClass(c)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type PortalDurationPreset = "keep" | "7" | "10" | "15" | "unlimited" | "custom";

interface SchoolExpirationInfo {
  hasExpiration: boolean;
  expiresAtIso: string | null;
  expiresAtMs: number | null;
  remainingMs: number | null;
  isExpired: boolean;
  isUrgent: boolean;
  remainingDays: number;
  remainingHours: number;
  badgeText: string;
  formattedExpiryDate: string | null;
}

const TRACKING_STAGE_BADGE_CLASS: Record<ProductionStageKey, string> = {
  bekliyor: "bg-zinc-500/15 text-zinc-300 border-zinc-400/30 hover:bg-zinc-500/25",
  uretimde: "bg-indigo-500/15 text-indigo-300 border-indigo-400/35 hover:bg-indigo-500/25",
  kargoya_hazir: "bg-amber-500/15 text-amber-300 border-[#A67C52]/50 hover:bg-amber-500/25",
  teslim_edildi: "bg-emerald-500/15 text-emerald-300 border-emerald-400/35 hover:bg-emerald-500/25",
};

function isSchoolArchived(school: any): boolean {
  return Boolean(school?.is_archived === true || school?.package_statuses?.is_archived === true);
}

function getSchoolExpirationInfo(school: any, nowMs: number = Date.now()): SchoolExpirationInfo {
  const rawExpires = school?.package_statuses?.portal_expires_at;
  if (!rawExpires || typeof rawExpires !== "string") {
    return {
      hasExpiration: false,
      expiresAtIso: null,
      expiresAtMs: null,
      remainingMs: null,
      isExpired: false,
      isUrgent: false,
      remainingDays: 0,
      remainingHours: 0,
      badgeText: "Süresiz",
      formattedExpiryDate: null,
    };
  }

  const parsedMs = new Date(rawExpires).getTime();
  if (Number.isNaN(parsedMs)) {
    return {
      hasExpiration: false,
      expiresAtIso: null,
      expiresAtMs: null,
      remainingMs: null,
      isExpired: false,
      isUrgent: false,
      remainingDays: 0,
      remainingHours: 0,
      badgeText: "Süresiz",
      formattedExpiryDate: null,
    };
  }

  const remainingMs = parsedMs - nowMs;
  const isExpired = remainingMs <= 0;
  const isUrgent = !isExpired && remainingMs <= 72 * 60 * 60 * 1000;
  const remainingDays = isExpired ? 0 : Math.ceil(remainingMs / (1000 * 60 * 60 * 24));
  const remainingHours = isExpired ? 0 : Math.max(1, Math.ceil(remainingMs / (1000 * 60 * 60)));

  let badgeText = "Süresi doldu";
  if (!isExpired) {
    if (remainingMs < 24 * 60 * 60 * 1000) {
      badgeText = `${remainingHours} saat kaldı`;
    } else {
      badgeText = `${remainingDays} gün kaldı`;
    }
  }

  const dt = new Date(parsedMs);
  const formattedExpiryDate = `${String(dt.getDate()).padStart(2, "0")}.${String(
    dt.getMonth() + 1,
  ).padStart(2, "0")}.${dt.getFullYear()} ${String(dt.getHours()).padStart(2, "0")}:${String(
    dt.getMinutes(),
  ).padStart(2, "0")}`;

  return {
    hasExpiration: true,
    expiresAtIso: rawExpires,
    expiresAtMs: parsedMs,
    remainingMs,
    isExpired,
    isUrgent,
    remainingDays,
    remainingHours,
    badgeText,
    formattedExpiryDate,
  };
}

function resolveDurationToPayload(
  preset: PortalDurationPreset,
  customDays: string,
  existingPackageStatuses?: Record<string, any> | null,
): {
  portal_expires_at: string | null;
  portal_duration_days: number | null;
} {
  if (preset === "keep" && existingPackageStatuses?.portal_expires_at) {
    return {
      portal_expires_at: existingPackageStatuses.portal_expires_at,
      portal_duration_days: existingPackageStatuses.portal_duration_days ?? null,
    };
  }

  if (preset === "unlimited") {
    return {
      portal_expires_at: null,
      portal_duration_days: null,
    };
  }

  const daysNum =
    preset === "custom" ? Math.max(1, Math.round(Number(customDays) || 1)) : Number(preset) || 10;

  const expiresAtIso = new Date(Date.now() + daysNum * 24 * 60 * 60 * 1000).toISOString();
  return {
    portal_expires_at: expiresAtIso,
    portal_duration_days: daysNum,
  };
}

interface PortalDurationSelectorProps {
  preset: PortalDurationPreset;
  onPresetChange: (val: PortalDurationPreset) => void;
  customDays: string;
  onCustomDaysChange: (val: string) => void;
  existingSchool?: any;
  allowKeepExisting?: boolean;
}

function PortalDurationSelector({
  preset,
  onPresetChange,
  customDays,
  onCustomDaysChange,
  existingSchool,
  allowKeepExisting = false,
}: PortalDurationSelectorProps) {
  const existingInfo = existingSchool ? getSchoolExpirationInfo(existingSchool) : null;
  const canKeep = Boolean(
    allowKeepExisting && existingInfo?.hasExpiration && !existingInfo.isExpired,
  );

  const previewPayload = resolveDurationToPayload(
    preset,
    customDays,
    existingSchool?.package_statuses,
  );
  const previewDate = previewPayload.portal_expires_at
    ? new Date(previewPayload.portal_expires_at)
    : null;
  const formattedPreview = previewDate
    ? `${String(previewDate.getDate()).padStart(2, "0")}.${String(
        previewDate.getMonth() + 1,
      ).padStart(2, "0")}.${previewDate.getFullYear()} ${String(previewDate.getHours()).padStart(
        2,
        "0",
      )}:${String(previewDate.getMinutes()).padStart(2, "0")}`
    : null;

  const options: Array<{ id: PortalDurationPreset; label: string }> = [
    ...(canKeep
      ? [{ id: "keep" as PortalDurationPreset, label: `Mevcut (${existingInfo?.badgeText})` }]
      : []),
    { id: "7", label: "7 Gün" },
    { id: "10", label: "10 Gün" },
    { id: "15", label: "15 Gün" },
    { id: "unlimited", label: "Süresiz" },
    { id: "custom", label: "Özel Gün" },
  ];

  return (
    <div className="space-y-2.5 rounded-xl border border-[#A67C52]/25 bg-[#A67C52]/[0.06] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-white/90 text-xs font-semibold flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#A67C52]" />
          Portal Seçim Süreci (Gün)
        </Label>
        {formattedPreview ? (
          <span className="text-[11px] font-medium text-[#A67C52] bg-[#A67C52]/15 px-2 py-0.5 rounded-md">
            Bitiş: {formattedPreview}
          </span>
        ) : (
          <span className="text-[11px] font-medium text-white/50 bg-white/5 px-2 py-0.5 rounded-md">
            Süresiz Açık
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = preset === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onPresetChange(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                active
                  ? "bg-[#A67C52] text-white border-[#A67C52] shadow-md shadow-[#A67C52]/25"
                  : "bg-[#131316] text-white/70 border-white/10 hover:border-[#A67C52]/50 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {preset === "custom" && (
        <div className="flex items-center gap-2 pt-1">
          <Input
            type="number"
            min="1"
            max="365"
            value={customDays}
            onChange={(e) => onCustomDaysChange(e.target.value)}
            placeholder="Gün sayısı girin (Örn: 5)"
            className="h-9 bg-[#131316] border-white/15 text-white text-xs rounded-lg focus-visible:ring-1 focus-visible:ring-[#A67C52] w-44 font-mono"
          />
          <span className="text-xs text-white/60">gün sonra otomatik Pasif durumuna geçer</span>
        </div>
      )}

      <p className="text-[11px] text-white/45 leading-relaxed">
        Süre dolduğunda okul otomatik olarak <strong className="text-white/70">Pasif</strong> duruma
        geçer ve son 3 gün kala öğretmen portalında acil uyarı gösterilir.
      </p>
    </div>
  );
}

interface EditSchoolPackageLine {
  key: string;
  schoolProductId?: string | null;
  productId: string;
  name: string;
  price: string;
}

interface EditSchoolDialogProps {
  school: any;
  catalogProducts: any[];
  uniqueCities?: string[];
}

function EditSchoolDialog({ school, catalogProducts, uniqueCities = [] }: EditSchoolDialogProps) {
  const { teamId } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingPackages, setIsLoadingPackages] = useState(false);

  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState("Aktif");
  const [durationPreset, setDurationPreset] = useState<PortalDurationPreset>("unlimited");
  const [customDays, setCustomDays] = useState("10");
  const [productionStage, setProductionStage] = useState<ProductionStageKey>("bekliyor");
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState("");
  const [packageLines, setPackageLines] = useState<EditSchoolPackageLine[]>([]);

  useEffect(() => {
    if (!open) return;

    setName(school.name || "");
    setCity(school.city || "");
    setUsername(school.login_username || "");
    setPassword(school.login_password || "");
    const isCurrentlyActive = String(school.status).toLowerCase() === "aktif";
    setStatus(isCurrentlyActive ? "Aktif" : "Pasif");
    setProductionStage(getSchoolProductionStage(school));
    setEstimatedDeliveryDate(getSchoolEstimatedDeliveryDate(school) || "");
    setShowPassword(false);

    const expInfo = getSchoolExpirationInfo(school);
    const savedDuration = school?.package_statuses?.portal_duration_days;
    if (isCurrentlyActive && expInfo.hasExpiration && !expInfo.isExpired) {
      setDurationPreset("keep");
      setCustomDays(savedDuration ? String(savedDuration) : String(expInfo.remainingDays || 10));
    } else if (savedDuration === 7 || savedDuration === 10 || savedDuration === 15) {
      setDurationPreset(String(savedDuration) as PortalDurationPreset);
      setCustomDays(String(savedDuration));
    } else if (savedDuration && Number(savedDuration) > 0) {
      setDurationPreset("custom");
      setCustomDays(String(savedDuration));
    } else {
      setDurationPreset("unlimited");
      setCustomDays("10");
    }

    let isMounted = true;
    setIsLoadingPackages(true);

    (async () => {
      try {
        const { data, error } = await (supabase as any)
          .from("school_products")
          .select("id, product_id, custom_price, products(id, name, base_price)")
          .eq("school_id", school.id)
          .order("created_at", { ascending: true });

        if (!isMounted) return;

        if (error) {
          console.error("Failed to load school packages:", error);
        }

        if (data && data.length > 0) {
          setPackageLines(
            data.map((sp: any, idx: number) => ({
              key: sp.id || `sp-${idx}`,
              schoolProductId: sp.id,
              productId: sp.product_id,
              name: sp.products?.name || "Paket",
              price: sp.custom_price != null ? String(sp.custom_price) : "",
            })),
          );
        } else {
          const defaultProd = catalogProducts[0];
          setPackageLines([
            {
              key: Math.random().toString(),
              schoolProductId: null,
              productId: defaultProd?.id || "",
              name: defaultProd?.name || "Paket 1",
              price: defaultProd?.base_price != null ? String(defaultProd.base_price) : "150",
            },
          ]);
        }
      } catch (err) {
        console.error("Error fetching school packages:", err);
      } finally {
        if (isMounted) {
          setIsLoadingPackages(false);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [open, school, catalogProducts]);

  const handleCatalogSelect = (key: string, selectedProductId: string) => {
    setPackageLines((prev) =>
      prev.map((line) => {
        if (line.key !== key) return line;
        const prod = catalogProducts.find((p: any) => p.id === selectedProductId);
        return {
          ...line,
          productId: selectedProductId,
          name: prod?.name || line.name,
          price:
            line.price && Number(line.price) > 0
              ? line.price
              : prod?.base_price != null
                ? String(prod.base_price)
                : line.price,
        };
      }),
    );
  };

  const handlePackageNameChange = (key: string, newName: string) => {
    setPackageLines((prev) =>
      prev.map((line) => {
        if (line.key !== key) return line;
        // Check if the newly typed name matches an existing catalog product
        const matched = catalogProducts.find(
          (p: any) =>
            p.name?.trim().toLocaleLowerCase("tr-TR") === newName.trim().toLocaleLowerCase("tr-TR"),
        );
        return {
          ...line,
          name: newName,
          productId: matched ? matched.id : line.productId,
        };
      }),
    );
  };

  const handlePackagePriceChange = (key: string, newPrice: string) => {
    setPackageLines((prev) =>
      prev.map((line) => (line.key === key ? { ...line, price: newPrice } : line)),
    );
  };

  const handleAddPackageLine = () => {
    const nextIndex = packageLines.length + 1;
    const defaultProd = catalogProducts[Math.min(packageLines.length, catalogProducts.length - 1)];
    setPackageLines((prev) => [
      ...prev,
      {
        key: Math.random().toString(),
        schoolProductId: null,
        productId: defaultProd?.id || "",
        name: defaultProd?.name || `Paket ${nextIndex}`,
        price: defaultProd?.base_price != null ? String(defaultProd.base_price) : "200",
      },
    ]);
  };

  const handleRemovePackage = (key: string) => {
    setPackageLines((prev) => prev.filter((line) => line.key !== key));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Lütfen okul adını girin.");
      return;
    }
    if (!username.trim()) {
      toast.error("Lütfen portal kullanıcı adını girin.");
      return;
    }

    for (let i = 0; i < packageLines.length; i++) {
      const line = packageLines[i];
      if (!line.name.trim()) {
        toast.error(`Lütfen ${i + 1}. paketin adını doldurun.`);
        return;
      }
      if (line.price === "" || isNaN(Number(line.price))) {
        toast.error(`Lütfen ${i + 1}. paketin geçerli bir fiyatını girin.`);
        return;
      }
    }

    setIsSaving(true);
    try {
      // 1. Ensure active Supabase session
      await supabase.auth.getSession();

      // 2. Update schools table (preserving existing package_statuses keys)
      const currentPackageStatuses =
        school.package_statuses && typeof school.package_statuses === "object"
          ? school.package_statuses
          : {};
      const durationPayload =
        status === "Aktif"
          ? resolveDurationToPayload(durationPreset, customDays, currentPackageStatuses)
          : { portal_expires_at: null, portal_duration_days: null };

      const updatedPackageStatuses = {
        ...currentPackageStatuses,
        ...durationPayload,
      };

      await updateSchoolProductionTracking(supabase, school, {
        production_stage: productionStage,
        estimated_delivery_date: estimatedDeliveryDate.trim() || null,
        extraFields: {
          name: name.trim(),
          city: city.trim() || null,
          login_username: username.trim(),
          login_password: password.trim(),
          status: status,
          is_active: status === "Aktif",
          package_statuses: updatedPackageStatuses,
        },
      });

      // 3. Resolve product IDs for all packages
      const resolvedPackages: Array<{
        schoolProductId?: string | null;
        productId: string;
        price: number;
        name: string;
      }> = [];

      for (const line of packageLines) {
        let finalPid = line.productId;
        const trimmedName = line.name.trim();

        if (!finalPid) {
          const match = catalogProducts.find(
            (p: any) =>
              p.name?.trim().toLocaleLowerCase("tr-TR") === trimmedName.toLocaleLowerCase("tr-TR"),
          );
          if (match) {
            finalPid = match.id;
          } else {
            const { data: newProd, error: prodErr } = await (supabase as any)
              .from("products")
              .insert({
                name: trimmedName,
                category: "Okul İşleri",
                base_price: Number(line.price) || 0,
                team_id: teamId === "all" ? null : teamId,
              })
              .select("id")
              .single();
            if (prodErr) throw new Error(prodErr.message);
            finalPid = newProd.id;
          }
        }

        resolvedPackages.push({
          schoolProductId: line.schoolProductId,
          productId: finalPid,
          price: Number(line.price) || 0,
          name: trimmedName,
        });
      }

      // 4. Sync school_products in Supabase
      const { data: currentSp } = await (supabase as any)
        .from("school_products")
        .select("id")
        .eq("school_id", school.id);

      const currentDbIds = (currentSp || []).map((x: any) => x.id);
      const keptDbIds = resolvedPackages.map((x) => x.schoolProductId).filter(Boolean) as string[];
      const deleteIds = currentDbIds.filter((id: string) => !keptDbIds.includes(id));

      if (deleteIds.length > 0) {
        const { error: delErr } = await (supabase as any)
          .from("school_products")
          .delete()
          .in("id", deleteIds);
        if (delErr) throw new Error(delErr.message);
      }

      for (const pkg of resolvedPackages) {
        if (pkg.schoolProductId) {
          const { error: updErr } = await (supabase as any)
            .from("school_products")
            .update({
              product_id: pkg.productId,
              custom_price: pkg.price,
            })
            .eq("id", pkg.schoolProductId);
          if (updErr) throw new Error(updErr.message);
        } else {
          const { error: insErr } = await (supabase as any).from("school_products").insert({
            school_id: school.id,
            product_id: pkg.productId,
            custom_price: pkg.price,
            team_id: teamId === "all" ? null : teamId,
          });
          if (insErr) throw new Error(insErr.message);
        }
      }

      // 5. Update local storage mock details if present
      if (typeof window !== "undefined") {
        const mockKey = `mock_school_details_${school.id}`;
        const oldMock = localStorage.getItem(mockKey);
        const parsed = oldMock ? JSON.parse(oldMock) : {};
        localStorage.setItem(
          mockKey,
          JSON.stringify({
            ...parsed,
            login_username: username.trim(),
            password: password.trim(),
            ...(resolvedPackages[0]
              ? {
                  package1_name: resolvedPackages[0].name,
                  package1_price: resolvedPackages[0].price,
                }
              : {}),
            ...(resolvedPackages[1]
              ? {
                  package2_name: resolvedPackages[1].name,
                  package2_price: resolvedPackages[1].price,
                }
              : {}),
          }),
        );
      }

      // 6. Invalidate all relevant queries for immediate dashboard-wide sync
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["schools"] }),
        qc.invalidateQueries({ queryKey: ["orders"] }),
        qc.invalidateQueries({ queryKey: ["products"] }),
        qc.invalidateQueries({ queryKey: ["school_products"] }),
        qc.invalidateQueries({ queryKey: ["classes", school.id] }),
      ]);

      toast.success(`${name.trim()} bilgileri ve paketleri başarıyla güncellendi.`);
      setOpen(false);
    } catch (err: any) {
      console.error("Save error:", err);
      toast.error(err.message || "Okul kaydedilirken bir hata oluştu.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 bg-[#A67C52]/10 border-[#A67C52]/30 text-[#A67C52] hover:bg-[#A67C52]/20 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer text-xs font-medium"
        >
          <Pencil className="w-3.5 h-3.5" />
          Düzenle
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto bg-[#131316] border border-white/10 text-white rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-white flex items-center gap-2">
            <Pencil className="w-5 h-5 text-[#A67C52]" />
            Okul Düzenle
          </DialogTitle>
          <DialogDescription className="text-white/50 text-xs">
            Okul genel bilgilerini, portal erişim şifresini ve okul paket/fiyatlarını güncelleyin.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Okul Adı */}
          <div className="space-y-1.5">
            <Label className="text-white/70 text-xs">Okul Adı</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: Millet İlkokulu"
              className="bg-white/5 border-white/10 text-white rounded-xl focus-visible:ring-1 focus-visible:ring-[#A67C52] h-10"
            />
          </div>

          {/* Şehir / İlçe */}
          <div className="space-y-1.5">
            <Label className="text-white/70 text-xs">Şehir / İlçe</Label>
            <Input
              list={`cities-list-${school.id}`}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Örn: Batman, Kozluk, Baykan, Diyarbakır"
              className="bg-white/5 border-white/10 text-white rounded-xl focus-visible:ring-1 focus-visible:ring-[#A67C52] h-10"
            />
            <datalist id={`cities-list-${school.id}`}>
              {uniqueCities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          {/* Kullanıcı Adı & Şifre */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-white/70 text-xs">Portal Kullanıcı Adı</Label>
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Örn: 75YIL, CUMHURİYET"
                className="bg-white/5 border-white/10 text-white rounded-xl focus-visible:ring-1 focus-visible:ring-[#A67C52] font-mono h-10"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/70 text-xs">Portal Şifresi</Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Öğretmen giriş şifresi"
                  className="bg-white/5 border-white/10 text-white rounded-xl focus-visible:ring-1 focus-visible:ring-[#A67C52] pr-10 h-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Durum & Süreç */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-white/70 text-xs">Okul Durumu</Label>
              <Select
                value={status}
                onValueChange={(nextVal) => {
                  setStatus(nextVal);
                  if (nextVal === "Aktif" && durationPreset === "keep") {
                    const exp = getSchoolExpirationInfo(school);
                    if (!exp.hasExpiration || exp.isExpired) {
                      setDurationPreset("10");
                    }
                  }
                }}
              >
                <SelectTrigger className="bg-white/5 border-white/10 text-white rounded-xl h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#131316] border-white/10 text-white">
                  <SelectItem value="Aktif" className="text-emerald-400">
                    Aktif
                  </SelectItem>
                  <SelectItem value="Pasif" className="text-red-400">
                    Pasif
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {status === "Aktif" && (
              <PortalDurationSelector
                preset={durationPreset}
                onPresetChange={setDurationPreset}
                customDays={customDays}
                onCustomDaysChange={setCustomDays}
                existingSchool={school}
                allowKeepExisting
              />
            )}

            {/* Üretim Aşaması & Tahmini Teslim Tarihi */}
            <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#A67C52]" />
                <div>
                  <Label className="text-white/90 font-semibold text-xs block">
                    Üretim Aşaması & Teslimat Takibi
                  </Label>
                  <p className="text-[11px] text-white/45">
                    Portal Pasif durumdayken okul bu aşamayı canlı takip ekranında görür.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-white/70 text-xs">Üretim Aşaması</Label>
                  <Select
                    value={productionStage}
                    onValueChange={(val) => setProductionStage(val as ProductionStageKey)}
                  >
                    <SelectTrigger className="bg-white/5 border-white/10 text-white rounded-xl h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#131316] border-white/10 text-white">
                      {PRODUCTION_STAGES.map((st) => (
                        <SelectItem key={st.key} value={st.key}>
                          {st.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-white/70 text-xs">
                    {productionStage === "teslim_edildi"
                      ? "Teslim Tarihi (Opsiyonel)"
                      : "Tahmini Teslim Tarihi (Opsiyonel)"}
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="date"
                      value={estimatedDeliveryDate}
                      onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
                      className="bg-white/5 border-white/10 text-white rounded-xl h-10 flex-1"
                    />
                    {estimatedDeliveryDate && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="Tarihi temizle"
                        onClick={() => setEstimatedDeliveryDate("")}
                        className="h-10 w-9 shrink-0 text-white/50 hover:text-white hover:bg-white/10 rounded-xl"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Paketler & Fiyatlar */}
          <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-white/90 font-semibold text-sm">Paketler & Fiyatlar</Label>
                <p className="text-[11px] text-white/40 mt-0.5">
                  Bu okula tanımlı paketleri, isimleri ve birim fiyatlarını (₺) yönetin.
                </p>
              </div>
              <span className="text-xs text-[#A67C52] bg-[#A67C52]/10 px-2 py-0.5 rounded font-mono">
                {packageLines.length} Paket
              </span>
            </div>

            {isLoadingPackages ? (
              <div className="flex items-center justify-center py-6 text-white/40 text-xs gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#A67C52]" />
                Paketler yükleniyor...
              </div>
            ) : (
              <div className="space-y-3">
                {packageLines.map((pkg, idx) => (
                  <div
                    key={pkg.key}
                    className="p-3 rounded-xl border border-white/10 bg-white/5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#A67C52]">Paket #{idx + 1}</span>
                      {packageLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePackage(pkg.key)}
                          className="text-white/40 hover:text-red-400 hover:bg-red-500/10 p-1 rounded transition-colors cursor-pointer"
                          title="Bu paketi kaldır"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                      <div className="sm:col-span-4 space-y-1">
                        <label className="text-[10px] text-white/50 block">Katalog Seçimi</label>
                        <Select
                          value={pkg.productId || ""}
                          onValueChange={(val) => handleCatalogSelect(pkg.key, val)}
                        >
                          <SelectTrigger className="h-9 bg-white/5 border-white/10 text-white text-xs rounded-lg">
                            <SelectValue placeholder="Katalogdan seç..." />
                          </SelectTrigger>
                          <SelectContent className="bg-[#131316] border-white/10 text-white max-h-56">
                            {catalogProducts.map((p: any) => (
                              <SelectItem key={p.id} value={p.id} className="text-xs">
                                {p.name} {p.base_price ? `(${p.base_price} ₺)` : ""}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="sm:col-span-5 space-y-1">
                        <label className="text-[10px] text-white/50 block">Paket Adı</label>
                        <Input
                          value={pkg.name}
                          onChange={(e) => handlePackageNameChange(pkg.key, e.target.value)}
                          placeholder="Örn: Ahşap albüm (üçlü)"
                          className="h-9 bg-white/5 border-white/10 text-white text-xs rounded-lg"
                        />
                      </div>

                      <div className="sm:col-span-3 space-y-1">
                        <label className="text-[10px] text-white/50 block">Fiyat (₺)</label>
                        <Input
                          type="number"
                          step="any"
                          value={pkg.price}
                          onChange={(e) => handlePackagePriceChange(pkg.key, e.target.value)}
                          placeholder="600"
                          className="h-9 bg-white/5 border-white/10 text-white text-xs rounded-lg text-center font-mono"
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddPackageLine}
                  className="w-full bg-transparent border-dashed border-[#A67C52]/40 text-[#A67C52] hover:bg-[#A67C52]/10 hover:border-[#A67C52] h-9 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />+ Yeni Paket Ekle
                </Button>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="mt-4 gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setOpen(false)}
            className="text-white/60 hover:text-white hover:bg-white/5 h-10 px-4 rounded-xl text-xs"
          >
            İptal
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !name.trim() || !username.trim()}
            className="bg-[#A67C52] hover:bg-[#A67C52]/90 text-white font-semibold rounded-xl px-5 h-10 shadow-lg shadow-[#A67C52]/20 cursor-pointer disabled:opacity-50 text-xs"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                Kaydediliyor...
              </>
            ) : (
              "Değişiklikleri Kaydet"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ManageSchools() {
  const { t, lang } = useI18n();
  const { teamId } = useAuth();
  const qc = useQueryClient();

  const [selectedClassModal, setSelectedClassModal] = useState<ClassOrdersModalState | null>(null);
  const [copiedAllCodes, setCopiedAllCodes] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);

  const openClassOrdersModal = (modalState: ClassOrdersModalState) => {
    setCopiedAllCodes(false);
    setCopiedOrderId(null);
    const strictOrders = modalState.orders.filter((o) => o.package_id === modalState.packageId);
    setSelectedClassModal({
      ...modalState,
      orders: strictOrders,
    });
  };

  const handleCopyAllCodes = async () => {
    if (!selectedClassModal || selectedClassModal.orders.length === 0) return;

    const strictOrders = selectedClassModal.orders.filter(
      (o) => o.package_id === selectedClassModal.packageId,
    );
    const uniqueCodes = Array.from(new Set(strictOrders.map((o) => o.image_code).filter(Boolean)));
    const clipboardText = uniqueCodes.join(" OR ");

    try {
      await navigator.clipboard.writeText(clipboardText);
      setCopiedAllCodes(true);
      toast.success(`${uniqueCodes.length} dosya kodu Finder araması (OR) formatında kopyalandı`);
      window.setTimeout(() => {
        setCopiedAllCodes(false);
      }, 2000);
    } catch {
      toast.error("Kodlar kopyalanamadı.");
    }
  };

  const handleCopySingleCode = async (orderId: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedOrderId(orderId);
      toast.success(`${code} kopyalandı`);
      window.setTimeout(() => {
        setCopiedOrderId((prev) => (prev === orderId ? null : prev));
      }, 1500);
    } catch {
      toast.error("Kod kopyalanamadı.");
    }
  };

  const { data: schools = [], isLoading } = useQuery({
    queryKey: ["schools"],
    queryFn: async () => {
      return await fetchAllRows<any>(supabase, "schools", "*", "created_at", false);
    },
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["orders", "strict-package-v2"],
    queryFn: async () => {
      // 1. Fetch 100% of records across all related tables without any filters or row caps
      const [students, classes, schools, schoolProducts, products, directOrders] =
        await Promise.all([
          fetchAllRowsSafe<any>(supabase, "students", "*"),
          fetchAllRowsSafe<any>(supabase, "classes", "*"),
          fetchAllRowsSafe<any>(supabase, "schools", "*"),
          fetchAllRowsSafe<any>(supabase, "school_products", "*"),
          fetchAllRowsSafe<any>(supabase, "products", "*"),
          fetchAllRowsSafe<any>(supabase, "orders", "*", "created_at", false),
        ]);

      // Map classes and schools for quick lookup (preserving fallbacks if related records are missing)
      const classMap = new Map<string, { school_id: string | null; name: string }>();
      (classes || []).forEach((c: any) => {
        if (c?.id != null) {
          classMap.set(String(c.id), {
            school_id: c.school_id ? String(c.school_id) : null,
            name: c.name || "Bilinmeyen Şube",
          });
        }
      });

      const schoolMap = new Map<string, string>();
      const schoolStatusMap = new Map<string, Record<string, any>>();
      (schools || []).forEach((s: any) => {
        if (s?.id != null) {
          schoolMap.set(String(s.id), s.name || "İsimsiz Okul");
          schoolStatusMap.set(String(s.id), s.package_statuses || {});
        }
      });

      const productMap = new Map<string, { name: string; base_price: number }>();
      (products || []).forEach((p: any) => {
        if (p?.id != null) {
          productMap.set(String(p.id), {
            name: p.name || "Bilinmeyen Paket",
            base_price: Number(p.base_price) || 0,
          });
        }
      });

      const schoolProductsMap = new Map<
        string,
        Map<string, { id: string; price: number; name: string }>
      >();
      const schoolProductsByRowIdMap = new Map<
        string,
        Map<string, { id: string; price: number; name: string }>
      >();
      (schoolProducts || []).forEach((sp: any) => {
        const sid = sp?.school_id ? String(sp.school_id) : "";
        const pid = sp?.product_id ? String(sp.product_id) : "";
        if (!sid || !pid) return;
        if (!schoolProductsMap.has(sid)) {
          schoolProductsMap.set(sid, new Map());
        }
        if (!schoolProductsByRowIdMap.has(sid)) {
          schoolProductsByRowIdMap.set(sid, new Map());
        }
        const catalogProd = productMap.get(pid);
        const prodEntry = {
          id: pid,
          price: Number(sp.custom_price ?? catalogProd?.base_price ?? 0),
          name: catalogProd?.name || "Bilinmeyen Paket",
        };
        schoolProductsMap.get(sid)!.set(pid, prodEntry);
        if (sp?.id != null) {
          schoolProductsByRowIdMap.get(sid)!.set(String(sp.id), prodEntry);
        }
      });

      // 2. Aggregate data in JavaScript with strict per-package membership (no cross-package bleeding)
      const grouped: Record<string, any> = {};

      const resolveSchoolDisplayName = (schoolId: string) => {
        if (schoolMap.has(schoolId)) return schoolMap.get(schoolId)!;
        if (schoolId === "__orphan_school__") return "Eşleşmeyen / Silinmiş Okul";
        return `Eşleşmeyen Okul (${schoolId.slice(0, 8)})`;
      };

      const ensureGroup = (
        schoolId: string,
        product: { id: string; name: string; price?: number },
        createdAt: string,
        extra?: { directOrderId?: string; statusOverride?: string },
      ) => {
        const groupingKey = extra?.directOrderId
          ? `direct_order_${extra.directOrderId}`
          : `${schoolId}_${product.id}`;
        if (!grouped[groupingKey]) {
          grouped[groupingKey] = {
            id: groupingKey,
            school_name: resolveSchoolDisplayName(schoolId),
            package_name: product.name,
            quantity: 0,
            total_price: 0,
            order_status:
              extra?.statusOverride ||
              (schoolStatusMap.get(schoolId) || {})[product.name] ||
              (schoolStatusMap.get(schoolId) || {}).global_status ||
              "Hazırlanıyor",
            created_at: createdAt || new Date().toISOString(),
            school_id: schoolId,
            selection_key: String(product.id),
            direct_order_id: extra?.directOrderId,
            studentMap: new Map<string, ClassOrderItem>(),
          };
        }
        return grouped[groupingKey];
      };

      (students || []).forEach((s: any) => {
        const classInfo = (s?.class_id ? classMap.get(String(s.class_id)) : null) || {
          school_id: s?.school_id ? String(s.school_id) : "__orphan_school__",
          name: "Bilinmeyen Şube",
        };
        const schoolId =
          classInfo.school_id || (s?.school_id ? String(s.school_id) : "__orphan_school__");

        const rawNote =
          s?.note != null && String(s.note).trim() !== ""
            ? s.note
            : s?.notes != null && String(s.notes).trim() !== ""
              ? s.notes
              : null;

        const parsedSelection = Array.from(new Set(parseSelectionTokens(s?.selection)));
        if (parsedSelection.length === 0) {
          // Strict membership: unselected students MUST NOT appear in any package group or note count
          return;
        }

        const spMapping = schoolProductsMap.get(schoolId);
        const spRowMapping = schoolProductsByRowIdMap.get(schoolId);
        const matchedProducts: Array<{
          id: string;
          name: string;
          price: number;
          rawToken?: string;
        }> = [];
        const seenPackageIds = new Set<string>();

        parsedSelection.forEach((selectedProductId: string) => {
          let selectedProduct =
            spMapping?.get(selectedProductId) || spRowMapping?.get(selectedProductId);

          if (!selectedProduct && spMapping) {
            const normTok = selectedProductId.trim().toLocaleLowerCase("tr-TR");
            for (const candidate of spMapping.values()) {
              if (candidate.name.trim().toLocaleLowerCase("tr-TR") === normTok) {
                selectedProduct = candidate;
                break;
              }
            }
          }

          // Backwards compatibility for old records that have "paket1" or "paket2"
          if (
            !selectedProduct &&
            spMapping &&
            (selectedProductId === "paket1" || selectedProductId === "paket2")
          ) {
            const oldMapList = Array.from(spMapping.values());
            if (selectedProductId === "paket1" && oldMapList[0]) selectedProduct = oldMapList[0];
            if (selectedProductId === "paket2" && oldMapList[1]) selectedProduct = oldMapList[1];
          }

          // Fallback to catalog product or synthetic package so no valid selection is dropped
          if (!selectedProduct) {
            const catalogProd = productMap.get(selectedProductId);
            selectedProduct = {
              id: selectedProductId,
              name:
                catalogProd?.name ||
                (selectedProductId === "paket1"
                  ? "Paket 1"
                  : selectedProductId === "paket2"
                    ? "Paket 2"
                    : `Paket (${selectedProductId.slice(0, 8)})`),
              price: catalogProd?.base_price ?? 0,
            };
          }

          const canonicalId = String(selectedProduct.id);
          if (!seenPackageIds.has(canonicalId)) {
            seenPackageIds.add(canonicalId);
            matchedProducts.push({
              ...selectedProduct,
              id: canonicalId,
              rawToken: selectedProductId,
            });
          }
        });

        if (matchedProducts.length === 0) {
          return;
        }

        const studentIdStr = String(s.id);
        const studentName = s.name || "Öğrenci";
        const studentImageCode = formatStudentImageCode(s);
        const studentImageUrl = s.image_url || "";
        const studentClassName = classInfo.name || "Bilinmeyen Şube";

        matchedProducts.forEach((selectedProduct) => {
          const grp = ensureGroup(schoolId, selectedProduct, s.created_at);
          if (!grp.studentMap.has(studentIdStr)) {
            const scopedNote = resolveNoteForPackage(rawNote, selectedProduct, matchedProducts);
            grp.quantity += 1;
            grp.total_price += selectedProduct.price || 0;
            grp.studentMap.set(studentIdStr, {
              id: studentIdStr,
              package_id: selectedProduct.id,
              name: studentName,
              image_code: studentImageCode,
              image_url: studentImageUrl,
              class_name: studentClassName,
              note: scopedNote,
            });
          }
        });
      });

      // 3. Also include direct rows from public.orders isolated strictly per order row
      (directOrders || []).forEach((ord: any) => {
        const schoolId = ord?.school_id ? String(ord.school_id) : "__orphan_school__";
        const pkgName = ord?.package_name || "Sipariş Paketi";
        const ordIdStr = String(ord.id);
        const grp = ensureGroup(
          schoolId,
          { id: ordIdStr, name: pkgName, price: Number(ord.total_price) || 0 },
          ord?.created_at || new Date().toISOString(),
          {
            directOrderId: ordIdStr,
            statusOverride: ord?.order_status || "Bekliyor",
          },
        );
        grp.quantity = Number(ord?.quantity) || 0;
        grp.total_price = Number(ord?.total_price) || 0;
        if (ord?.school_name && !schoolMap.has(schoolId)) {
          grp.school_name = ord.school_name;
        }
        if (typeof ord?.note === "string" && ord.note.trim() !== "") {
          grp.studentMap.set(`order_note_${ordIdStr}`, {
            id: `order_note_${ordIdStr}`,
            package_id: ordIdStr,
            name: pkgName,
            image_code: `SIPARIS_${ordIdStr.slice(0, 8).toUpperCase()}`,
            image_url: "",
            class_name: "Genel Sipariş",
            note: ord.note.trim(),
          });
        }
      });

      return Object.values(grouped).map((grp: any) => {
        const { studentMap, ...rest } = grp;
        const targetPkgId = String(rest.selection_key);
        const strictStudents = Array.from(studentMap.values() as Iterable<ClassOrderItem>).filter(
          (item) => item.package_id === targetPkgId,
        );
        return {
          ...rest,
          students: strictStudents,
        };
      });
    },
  });

  const { data: products = [] } = useQuery({
    queryKey: ["products", "schools"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("products")
        .select("*")
        .order("sira", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const schoolCategoryProducts = useMemo(() => {
    return products.filter((p: any) => {
      const rawCategory = String(p?.category ?? "").trim();
      const normalizedCategory = rawCategory.toLocaleLowerCase("tr-TR");
      const normalizedName = String(p?.name ?? "")
        .trim()
        .toLocaleLowerCase("tr-TR");

      if (!normalizedName || normalizedName.includes("kargo")) {
        return false;
      }

      if (rawCategory) {
        return (
          normalizedCategory === "okul işleri" ||
          normalizedCategory === "okul isleri" ||
          normalizedCategory === "okullar" ||
          normalizedCategory === "okul"
        );
      }

      if (
        normalizedName.includes("panoramik") ||
        normalizedName.includes("baskı") ||
        normalizedName.includes("baski") ||
        normalizedName.includes("canvas") ||
        normalizedName.includes("kanvas")
      ) {
        return false;
      }

      return true;
    });
  }, [products]);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<{
    name: string;
    city: string;
    login_username: string;
    password: string;
    package1_id: string;
    package1_price: string;
    package2_id: string;
    package2_price: string;
    status: string;
    duration_preset: PortalDurationPreset;
    custom_days: string;
  }>({
    name: "",
    city: "",
    login_username: "",
    password: "",
    package1_id: "",
    package1_price: "",
    package2_id: "",
    package2_price: "",
    status: "Aktif",
    duration_preset: "10",
    custom_days: "10",
  });

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [durationModalSchool, setDurationModalSchool] = useState<any | null>(null);
  const [modalDurationPreset, setModalDurationPreset] = useState<PortalDurationPreset>("10");
  const [modalCustomDays, setModalCustomDays] = useState("10");
  const [schoolsArchiveTab, setSchoolsArchiveTab] = useState<"active" | "archived">("active");
  const [archiveConfirmSchool, setArchiveConfirmSchool] = useState<any | null>(null);
  const [trackingModalSchool, setTrackingModalSchool] = useState<any | null>(null);
  const [trackingStage, setTrackingStage] = useState<ProductionStageKey>("bekliyor");
  const [trackingDeliveryDate, setTrackingDeliveryDate] = useState("");

  const openTrackingModalForSchool = (schoolItem: any) => {
    setTrackingStage(getSchoolProductionStage(schoolItem));
    setTrackingDeliveryDate(getSchoolEstimatedDeliveryDate(schoolItem) || "");
    setTrackingModalSchool(schoolItem);
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const openDurationModalForSchool = (schoolItem: any) => {
    const savedDays = schoolItem?.package_statuses?.portal_duration_days;
    if (savedDays === 7 || savedDays === 10 || savedDays === 15) {
      setModalDurationPreset(String(savedDays) as PortalDurationPreset);
      setModalCustomDays(String(savedDays));
    } else if (savedDays && Number(savedDays) > 0) {
      setModalDurationPreset("custom");
      setModalCustomDays(String(savedDays));
    } else if (
      String(schoolItem?.status).toLowerCase() === "aktif" &&
      !schoolItem?.package_statuses?.portal_expires_at
    ) {
      setModalDurationPreset("10");
      setModalCustomDays("10");
    } else {
      setModalDurationPreset("10");
      setModalCustomDays("10");
    }
    setDurationModalSchool(schoolItem);
  };

  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener("albumevi:add-school", handler);
    return () => window.removeEventListener("albumevi:add-school", handler);
  }, []);

  // Auto-switch expired active schools to Pasif in Supabase
  useEffect(() => {
    if (!schools || schools.length === 0) return;
    const expiredActiveSchools = schools.filter((s: any) => {
      if (String(s?.status).toLowerCase() !== "aktif") return false;
      const exp = getSchoolExpirationInfo(s, nowMs);
      return exp.hasExpiration && exp.isExpired;
    });

    if (expiredActiveSchools.length === 0) return;

    let cancelled = false;
    (async () => {
      try {
        for (const s of expiredActiveSchools) {
          await (supabase as any)
            .from("schools")
            .update({
              status: "Pasif",
              is_active: false,
            })
            .eq("id", s.id);
        }
        if (!cancelled) {
          qc.invalidateQueries({ queryKey: ["schools"] });
          toast.info(
            `${expiredActiveSchools.length} okulun seçim süreci dolduğu için otomatik olarak Pasif duruma geçirildi.`,
          );
        }
      } catch (err) {
        console.error("Failed to auto-expire schools:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [schools, nowMs, qc]);

  const m = useMutation({
    mutationFn: async ({ data }: { data: any }) => {
      // Ensure the session is fresh before inserting to avoid RLS anonymous insert issues
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData?.session) {
        throw new Error("Oturum bulunamadı. Lütfen sayfayı yenileyip tekrar giriş yapın.");
      }

      const isSchoolActive = (data.status || "Aktif") === "Aktif";
      const durationPayload = isSchoolActive
        ? resolveDurationToPayload(
            data.duration_preset || "unlimited",
            data.custom_days || "10",
            null,
          )
        : { portal_expires_at: null, portal_duration_days: null };

      const { data: row, error } = await supabase
        .from("schools")
        .insert({
          name: data.name,
          city: data.city || null,
          login_username: data.login_username,
          login_password: data.password,
          team_id: teamId,
          status: data.status || "Aktif",
          is_active: isSchoolActive,
          package_statuses: durationPayload,
        } as any)
        .select("id, name, city, login_username, created_at")
        .single();
      if (error) throw new Error(error.message);

      const newSchoolId = row.id;

      const schoolProducts: any[] = [];
      if (data.package1_id && data.package1_price) {
        schoolProducts.push({
          school_id: newSchoolId,
          product_id: data.package1_id,
          custom_price: Number(data.package1_price),
          team_id: teamId,
        });
      }
      if (data.package2_id && data.package2_price) {
        // Prevent unique constraint error if the user accidentally selects the same product for both packages
        const exists = schoolProducts.some((p) => p.product_id === data.package2_id);
        if (!exists) {
          schoolProducts.push({
            school_id: newSchoolId,
            product_id: data.package2_id,
            custom_price: Number(data.package2_price),
            team_id: teamId,
          });
        }
      }

      if (schoolProducts.length > 0) {
        const { error: spError } = await (supabase as any)
          .from("school_products")
          .insert(schoolProducts);
        if (spError) throw new Error(spError.message);
      }

      // Save mock details to localStorage
      if (typeof window !== "undefined") {
        localStorage.setItem(
          `mock_school_details_${newSchoolId}`,
          JSON.stringify({
            package1_name: products.find((p: any) => p.id === data.package1_id)?.name,
            package1_price: Number(data.package1_price),
            package2_name: products.find((p: any) => p.id === data.package2_id)?.name,
            package2_price: Number(data.package2_price),
            login_username: data.login_username,
            password: data.password, // Storing for mock portal login
          }),
        );
      }

      return row;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["schools"] });
      qc.invalidateQueries({ queryKey: ["finance"] });
      setOpen(false);
      setForm({
        name: "",
        city: "",
        login_username: "",
        password: "",
        package1_id: "",
        package1_price: "",
        package2_id: "",
        package2_price: "",
        status: "Aktif",
        duration_preset: "10",
        custom_days: "10",
      });
      toast.success(lang === "TR" ? "Okul başarıyla eklendi" : "School added successfully");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleActiveStatus = useMutation({
    mutationFn: async ({
      id,
      status,
      durationPayload,
      currentPackageStatuses,
    }: {
      id: string;
      status: string;
      durationPayload?: {
        portal_expires_at: string | null;
        portal_duration_days: number | null;
      };
      currentPackageStatuses?: Record<string, any> | null;
    }) => {
      const isSchoolActive = String(status).toLowerCase() === "aktif";
      const basePkgStatuses =
        currentPackageStatuses && typeof currentPackageStatuses === "object"
          ? currentPackageStatuses
          : {};
      const nextPackageStatuses = durationPayload
        ? {
            ...basePkgStatuses,
            ...durationPayload,
          }
        : basePkgStatuses;

      const { error } = await (supabase as any)
        .from("schools")
        .update({
          status,
          is_active: isSchoolActive,
          package_statuses: nextPackageStatuses,
        })
        .eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["schools"] });
      setDurationModalSchool(null);
      toast.success("Okul durumu ve süreç bilgisi güncellendi");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const archiveSchoolMutation = useMutation({
    mutationFn: async ({ school, archived }: { school: any; archived: boolean }) => {
      const basePkgStatuses =
        school?.package_statuses && typeof school.package_statuses === "object"
          ? school.package_statuses
          : {};
      const nextPackageStatuses = {
        ...basePkgStatuses,
        is_archived: archived,
        ...(archived ? { portal_expires_at: null, portal_duration_days: null } : {}),
      };

      const basePayload: Record<string, any> = {
        package_statuses: nextPackageStatuses,
        ...(archived ? { status: "Pasif", is_active: false } : {}),
      };

      const primaryRes = await (supabase as any)
        .from("schools")
        .update({
          ...basePayload,
          is_archived: archived,
        })
        .eq("id", school.id);

      if (primaryRes.error) {
        const errMsg = String(primaryRes.error.message || "").toLowerCase();
        const errCode = String(primaryRes.error.code || "");
        const isMissingArchivedCol =
          errCode === "42703" ||
          errCode === "PGRST204" ||
          (errMsg.includes("is_archived") &&
            (errMsg.includes("column") || errMsg.includes("schema cache")));

        if (!isMissingArchivedCol) {
          throw new Error(primaryRes.error.message);
        }

        const fallbackRes = await (supabase as any)
          .from("schools")
          .update(basePayload)
          .eq("id", school.id);

        if (fallbackRes.error) {
          throw new Error(fallbackRes.error.message);
        }
      }

      return { id: school.id, archived, nextPackageStatuses };
    },
    onSuccess: (res) => {
      qc.setQueryData(["schools"], (old: any[] | undefined) => {
        if (!Array.isArray(old)) return old;
        return old.map((item) =>
          String(item.id) === String(res.id)
            ? {
                ...item,
                is_archived: res.archived,
                ...(res.archived ? { status: "Pasif", is_active: false } : {}),
                package_statuses: res.nextPackageStatuses,
              }
            : item,
        );
      });
      qc.invalidateQueries({ queryKey: ["schools"] });
      qc.invalidateQueries({ queryKey: ["orders", "strict-package-v2"] });
      setArchiveConfirmSchool(null);
      toast.success(
        res.archived
          ? "Okul arşivlendi ve portal linki kapatıldı. Siparişler ve Muhasebe kayıtları korundu."
          : "Okul arşivden geri yüklendi.",
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateTrackingMutation = useMutation({
    mutationFn: async ({
      school,
      stage,
      estimatedDeliveryDate,
    }: {
      school: any;
      stage: ProductionStageKey;
      estimatedDeliveryDate: string | null;
    }) => {
      const updated = await updateSchoolProductionTracking(supabase, school, {
        production_stage: stage,
        estimated_delivery_date: estimatedDeliveryDate,
      });
      return { id: school.id, ...updated };
    },
    onSuccess: (res) => {
      qc.setQueryData(["schools"], (old: any[] | undefined) => {
        if (!Array.isArray(old)) return old;
        return old.map((item) =>
          String(item.id) === String(res.id)
            ? {
                ...item,
                production_stage: res.production_stage,
                estimated_delivery_date: res.estimated_delivery_date,
                package_statuses: res.package_statuses,
              }
            : item,
        );
      });
      qc.invalidateQueries({ queryKey: ["schools"] });
      setTrackingModalSchool(null);
      toast.success("Üretim aşaması ve teslim tarihi güncellendi");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updatePackageStatus = useMutation({
    mutationFn: async ({
      schoolId,
      packageName,
      newStatus,
      directOrderId,
    }: {
      schoolId: string;
      packageName: string;
      newStatus: string;
      directOrderId?: string;
    }) => {
      if (directOrderId) {
        const { error: directErr } = await (supabase as any)
          .from("orders")
          .update({ order_status: newStatus })
          .eq("id", directOrderId);
        if (directErr) throw new Error(directErr.message);
      }

      if (schoolId && schoolId !== "__orphan_school__") {
        const { data: school, error: fetchErr } = await (supabase as any)
          .from("schools")
          .select("package_statuses")
          .eq("id", schoolId)
          .maybeSingle();
        if (fetchErr) throw new Error(fetchErr.message);

        if (school) {
          const currentStatuses = school.package_statuses || {};
          const updatedStatuses = {
            ...currentStatuses,
            [packageName]: newStatus,
            global_status: newStatus,
          };

          const { error } = await (supabase as any)
            .from("schools")
            .update({ package_statuses: updatedStatuses })
            .eq("id", schoolId);
          if (error) throw new Error(error.message);
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["aggregated_orders"] });
      toast.success("Paket durumu güncellendi");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Hard deletes and destructive order wipes are disabled to protect all historical data
  const deleteSchool = useMutation({
    mutationFn: async (_schoolId: string) => {
      return { disabled: true };
    },
    onSuccess: () => {
      toast.info("Veri koruma aktif: Okul silme işlemi devre dışı bırakıldı.");
    },
  });

  const clearOrder = useMutation({
    mutationFn: async (_vars: { schoolId: string; selectionKey: string }) => {
      return { disabled: true };
    },
    onSuccess: () => {
      toast.info("Veri koruma aktif: Sipariş sıfırlama işlemi devre dışı bırakıldı.");
    },
  });

  const archivedSchoolIds = useMemo(() => {
    const set = new Set<string>();
    schools.forEach((s: any) => {
      if (s?.id != null && isSchoolArchived(s)) {
        set.add(String(s.id));
      }
    });
    return set;
  }, [schools]);

  const activeSchoolsCount = useMemo(
    () => schools.filter((s: any) => !isSchoolArchived(s)).length,
    [schools],
  );

  const archivedSchoolsCount = useMemo(
    () => schools.filter((s: any) => isSchoolArchived(s)).length,
    [schools],
  );

  const origin =
    typeof window !== "undefined"
      ? window.location.hostname === "localhost"
        ? "https://albumevi.com.tr"
        : window.location.origin
      : "https://albumevi.com.tr";
  const activeOrders = orders.filter(
    (o: any) => o.order_status !== "Completed" && !archivedSchoolIds.has(String(o.school_id || "")),
  ).length;
  const pendingInvoices = 0; // Removed finance dependency

  const stats = [
    {
      label: "Toplam Okul",
      value: activeSchoolsCount,
      icon: SchoolIcon,
      hint: "Sistemdeki aktif okul sayısı",
    },
    {
      label: "Aktif Siparişler",
      value: activeOrders,
      icon: Package,
      hint: "Devam eden siparişler",
    },
    {
      label: "Bekleyen Faturalar",
      value: pendingInvoices,
      icon: FileWarning,
      hint: "Ödemesi yapılmamış faturalar",
    },
  ];

  const modalInputClasses =
    "bg-white/5 border-white/10 text-white rounded-xl focus-visible:ring-1 focus-visible:ring-[#A67C52] focus-visible:border-[#A67C52] transition-all placeholder:text-white/30";

  // Independent state per section (collapsed by default, persisted in localStorage)
  const [isRecentOrdersOpen, setIsRecentOrdersOpen] = usePersistedSectionOpen("recent_orders");
  const [recentSearch, setRecentSearch] = useState("");
  const [recentCityFilter, setRecentCityFilter] = useState("all");
  const [recentSort, setRecentSort] = useState<SectionSortOption>("orders_desc");

  const [isPrintCodesOpen, setIsPrintCodesOpen] = usePersistedSectionOpen("print_codes");
  const [printSearch, setPrintSearch] = useState("");
  const [printCityFilter, setPrintCityFilter] = useState("all");
  const [printSort, setPrintSort] = useState<SectionSortOption>("orders_desc");

  const [isAllSchoolsOpen, setIsAllSchoolsOpen] = usePersistedSectionOpen("all_schools");
  const [schoolsSearch, setSchoolsSearch] = useState("");
  const [schoolsCityFilter, setSchoolsCityFilter] = useState("all");
  const [schoolsStatusFilter, setSchoolsStatusFilter] = useState("all");
  const [schoolsSort, setSchoolsSort] = useState<SectionSortOption>("alpha_asc");

  const schoolCityMap = useMemo(() => {
    const map = new Map<string, string>();
    schools.forEach((s: any) => {
      if (s?.id != null) {
        map.set(String(s.id), String(s.city || "").trim());
      }
    });
    return map;
  }, [schools]);

  const uniqueCities = useMemo(() => {
    const seen = new Map<string, string>();
    schools.forEach((s: any) => {
      const rawCity = String(s?.city || "").trim();
      if (!rawCity) return;
      const key = rawCity.toLocaleLowerCase("tr");
      if (!seen.has(key)) {
        seen.set(key, rawCity);
      }
    });
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, "tr"));
  }, [schools]);

  const orderCountBySchoolId = useMemo(() => {
    const map = new Map<string, number>();
    orders.forEach((order: any) => {
      const sid = String(order?.school_id || "");
      if (!sid) return;
      const qty = Number(order?.quantity) || 0;
      map.set(sid, (map.get(sid) || 0) + qty);
    });
    return map;
  }, [orders]);

  const groupedBySchool = useMemo(() => {
    return orders.reduce((acc: any, order: any) => {
      if (!acc[order.school_id]) {
        acc[order.school_id] = {
          school_id: order.school_id,
          school_name: order.school_name,
          city: schoolCityMap.get(String(order.school_id)) || "",
          total_orders: 0,
          packages: [],
        };
      }
      acc[order.school_id].total_orders += Number(order.quantity) || 0;
      acc[order.school_id].packages.push({
        ...order,
        class_breakdown: buildClassBreakdown(order.students || [], String(order.selection_key)),
      });
      return acc;
    }, {});
  }, [orders, schoolCityMap]);

  const hierarchicalOrders = useMemo(() => {
    const schoolGroups = new Map();
    orders.forEach((order: any) => {
      if (!schoolGroups.has(order.school_id)) {
        schoolGroups.set(order.school_id, {
          school_id: order.school_id,
          school_name: order.school_name,
          city: schoolCityMap.get(String(order.school_id)) || "",
          total_orders: 0,
          latest_date: order.created_at,
          packages: [],
        });
      }

      const school = schoolGroups.get(order.school_id);
      school.total_orders += Number(order.quantity) || 0;
      const orderTs = new Date(order.created_at || 0).getTime() || 0;
      const latestTs = new Date(school.latest_date || 0).getTime() || 0;
      if (orderTs > latestTs) {
        school.latest_date = order.created_at;
      }

      school.packages.push({
        ...order,
        class_breakdown: buildClassBreakdown(order.students || [], String(order.selection_key)),
      });
    });

    return Array.from(schoolGroups.values());
  }, [orders, schoolCityMap]);

  const sortSchoolEntries = <T,>(
    list: T[],
    sortOption: SectionSortOption,
    getName: (item: T) => string,
    getOrderCount: (item: T) => number,
  ): T[] => {
    return [...list].sort((a, b) => {
      const nameA = getName(a) || "";
      const nameB = getName(b) || "";
      const countA = getOrderCount(a);
      const countB = getOrderCount(b);

      if (sortOption === "orders_desc") {
        return countB - countA || nameA.localeCompare(nameB, "tr");
      }
      if (sortOption === "orders_asc") {
        return countA - countB || nameA.localeCompare(nameB, "tr");
      }
      if (sortOption === "alpha_desc") {
        return nameB.localeCompare(nameA, "tr");
      }
      return nameA.localeCompare(nameB, "tr");
    });
  };

  const filteredRecentOrders = useMemo(() => {
    const q = recentSearch.trim().toLocaleLowerCase("tr");
    const filtered = hierarchicalOrders.filter((school: any) => {
      const isArchived = archivedSchoolIds.has(String(school.school_id || ""));
      if (schoolsArchiveTab === "archived" ? !isArchived : isArchived) {
        return false;
      }
      const nameMatch =
        !q ||
        String(school.school_name || "")
          .toLocaleLowerCase("tr")
          .includes(q);
      const cityMatch =
        recentCityFilter === "all" ||
        String(school.city || "").toLocaleLowerCase("tr") ===
          recentCityFilter.toLocaleLowerCase("tr");
      return nameMatch && cityMatch;
    });

    return sortSchoolEntries(
      filtered,
      recentSort,
      (s: any) => String(s.school_name || ""),
      (s: any) => Number(s.total_orders) || 0,
    );
  }, [
    hierarchicalOrders,
    archivedSchoolIds,
    schoolsArchiveTab,
    recentSearch,
    recentCityFilter,
    recentSort,
  ]);

  const filteredPrintCodeSchools = useMemo(() => {
    const q = printSearch.trim().toLocaleLowerCase("tr");
    const allPrintSchools = Object.values(groupedBySchool) as any[];
    const filtered = allPrintSchools.filter((school: any) => {
      const sid = String(school.school_id || school.packages?.[0]?.school_id || "");
      if (archivedSchoolIds.has(sid)) {
        return false;
      }
      const nameMatch =
        !q ||
        String(school.school_name || "")
          .toLocaleLowerCase("tr")
          .includes(q);
      const cityMatch =
        printCityFilter === "all" ||
        String(school.city || "").toLocaleLowerCase("tr") ===
          printCityFilter.toLocaleLowerCase("tr");
      return nameMatch && cityMatch;
    });

    return sortSchoolEntries(
      filtered,
      printSort,
      (s: any) => String(s.school_name || ""),
      (s: any) => Number(s.total_orders) || 0,
    );
  }, [groupedBySchool, archivedSchoolIds, printSearch, printCityFilter, printSort]);

  const filteredAllSchools = useMemo(() => {
    const q = schoolsSearch.trim().toLocaleLowerCase("tr");
    const filtered = schools.filter((s: any) => {
      const archived = isSchoolArchived(s);
      if (schoolsArchiveTab === "archived" ? !archived : archived) {
        return false;
      }
      const nameMatch =
        !q ||
        String(s?.name || "")
          .toLocaleLowerCase("tr")
          .includes(q);
      const cityMatch =
        schoolsCityFilter === "all" ||
        String(s?.city || "")
          .trim()
          .toLocaleLowerCase("tr") === schoolsCityFilter.toLocaleLowerCase("tr");
      const normalizedStatus =
        String(s?.status || "Aktif").toLowerCase() === "aktif" ? "Aktif" : "Pasif";
      const statusMatch =
        schoolsArchiveTab === "archived" ||
        schoolsStatusFilter === "all" ||
        normalizedStatus === schoolsStatusFilter;
      return nameMatch && cityMatch && statusMatch;
    });

    return sortSchoolEntries(
      filtered,
      schoolsSort,
      (s: any) => String(s?.name || ""),
      (s: any) => orderCountBySchoolId.get(String(s?.id || "")) || 0,
    );
  }, [
    schools,
    schoolsArchiveTab,
    schoolsSearch,
    schoolsCityFilter,
    schoolsStatusFilter,
    schoolsSort,
    orderCountBySchoolId,
  ]);

  return (
    <div className="space-y-6 text-white selection:bg-[#A67C52] selection:text-white pb-10">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Okul Yönetimi</h1>
          <p className="text-sm text-white/50">Sistemdeki tüm okulları ve siparişlerini yönetin.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#A67C52] hover:bg-[#A67C52]/90 text-white font-semibold rounded-xl px-4 py-2 cursor-pointer shadow-lg shadow-[#A67C52]/20">
              <Plus className="mr-2 h-4 w-4" /> Yeni Okul Ekle
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-[#131316] border border-white/10 text-white max-w-xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-white">Okul Ekle</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-white/70">Okul Adı</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Greenfield Elementary"
                  className={modalInputClasses}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-white/70">Şehir</Label>
                <Input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Batman"
                  className={modalInputClasses}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-white/70">Paket 1 Adı</Label>
                  <Select
                    value={form.package1_id}
                    onValueChange={(v) => {
                      const product = schoolCategoryProducts.find((p: any) => p.id === v);
                      setForm({
                        ...form,
                        package1_id: v,
                        package1_price:
                          product && product.base_price != null
                            ? String(product.base_price)
                            : form.package1_price,
                      });
                    }}
                  >
                    <SelectTrigger className={modalInputClasses}>
                      <SelectValue placeholder="Paket Seçin" />
                    </SelectTrigger>
                    <SelectContent className="bg-[#131316] border-white/10 text-white">
                      {schoolCategoryProducts.map((p: any) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-white/70">Paket 1 Fiyatı (₺)</Label>
                  <Input
                    type="number"
                    value={form.package1_price}
                    onChange={(e) => setForm({ ...form, package1_price: e.target.value })}
                    placeholder="Örn. 150"
                    className={modalInputClasses}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-white/70">Paket 2 Adı</Label>
                  <Select
                    value={form.package2_id}
                    onValueChange={(v) => {
                      const product = schoolCategoryProducts.find((p: any) => p.id === v);
                      setForm({
                        ...form,
                        package2_id: v,
                        package2_price:
                          product && product.base_price != null
                            ? String(product.base_price)
                            : form.package2_price,
                      });
                    }}
                  >
                    <SelectTrigger className={modalInputClasses}>
                      <SelectValue placeholder="Paket Seçin" />
                    </SelectTrigger>
                    <SelectContent className="bg-[#131316] border-white/10 text-white">
                      {schoolCategoryProducts.map((p: any) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-white/70">Paket 2 Fiyatı (₺)</Label>
                  <Input
                    type="number"
                    step="any"
                    value={form.package2_price}
                    onChange={(e) => setForm({ ...form, package2_price: e.target.value })}
                    placeholder="Örn. 250"
                    className={modalInputClasses}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-white/70">Kullanıcı Adı</Label>
                  <Input
                    value={form.login_username}
                    onChange={(e) => setForm({ ...form, login_username: e.target.value })}
                    placeholder="greenfield"
                    className={modalInputClasses}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-white/70">Şifre</Label>
                  <Input
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Öğretmen girişi için şifre"
                    className={modalInputClasses}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-white/70">Durum</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className={modalInputClasses}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#131316] border-white/10 text-white">
                    <SelectItem value="Aktif" className="text-emerald-500">
                      Aktif
                    </SelectItem>
                    <SelectItem value="Pasif" className="text-red-500">
                      Pasif
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.status === "Aktif" && (
                <PortalDurationSelector
                  preset={form.duration_preset}
                  onPresetChange={(p) => setForm({ ...form, duration_preset: p })}
                  customDays={form.custom_days}
                  onCustomDaysChange={(val) => setForm({ ...form, custom_days: val })}
                />
              )}
            </div>
            <DialogFooter>
              <Button
                onClick={() => m.mutate({ data: form })}
                disabled={
                  m.isPending ||
                  !form.name ||
                  !form.login_username ||
                  form.password.length < 6 ||
                  !form.package1_id ||
                  !form.package1_price
                }
                className="bg-[#A67C52] text-white hover:bg-[#A67C52]/90 cursor-pointer rounded-xl font-bold"
              >
                {m.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Kaydet
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Summary Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s, i) => (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            key={s.label}
            className="rounded-2xl border border-white/5 bg-[#131316] p-5 shadow-xl relative overflow-hidden"
          >
            <div className="absolute -right-4 -top-4 w-24 h-24 bg-[#A67C52]/5 rounded-full blur-2xl" />
            <div className="flex items-center justify-between relative z-10">
              <span className="text-xs uppercase tracking-wider text-white/50">{s.label}</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A67C52]/20 text-[#A67C52]">
                <s.icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-bold text-white relative z-10">{s.value}</div>
            <div className="mt-1 text-xs text-white/40 relative z-10">{s.hint}</div>
          </motion.div>
        ))}
      </div>

      {/* Recent orders */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="overflow-hidden rounded-2xl border border-white/10 bg-[#131316] shadow-xl"
      >
        <div
          onClick={() => setIsRecentOrdersOpen((prev) => !prev)}
          className={`px-6 py-5 bg-white/5 cursor-pointer select-none hover:bg-white/[0.07] transition-colors space-y-3 ${
            isRecentOrdersOpen ? "border-b border-white/5" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="font-semibold text-lg text-white">Son Siparişler</h2>
                <Badge className="border-white/10 bg-black/40 text-white/70 hover:bg-black/40 text-xs">
                  {filteredRecentOrders.length} okul
                </Badge>
                {schoolsArchiveTab === "archived" && (
                  <Badge className="border-amber-500/30 bg-amber-500/15 text-amber-300 hover:bg-amber-500/20 text-[11px]">
                    Arşivlenenler
                  </Badge>
                )}
              </div>
              <p className="text-xs text-white/50">
                {schoolsArchiveTab === "archived"
                  ? "Arşivlenmiş okullara ait sipariş kayıtları."
                  : "Son gelen paket siparişleri."}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge className="border-transparent bg-[#A67C52]/20 text-[#A67C52] hover:bg-[#A67C52]/30 px-3 py-1">
                {
                  orders.filter((o: any) => {
                    const isArch = archivedSchoolIds.has(String(o.school_id || ""));
                    return (
                      o.order_status === "Hazırlanıyor" &&
                      (schoolsArchiveTab === "archived" ? isArch : !isArch)
                    );
                  }).length
                }{" "}
                Hazırlanıyor
              </Badge>
              <button
                type="button"
                aria-label={isRecentOrdersOpen ? "Bölümü daralt" : "Bölümü genişlet"}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsRecentOrdersOpen((prev) => !prev);
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#131316] text-[#A67C52] hover:bg-[#A67C52]/15 hover:border-[#A67C52]/40 transition-colors cursor-pointer"
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    isRecentOrdersOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {isRecentOrdersOpen && (
            <SectionHeaderToolbar
              search={recentSearch}
              onSearchChange={setRecentSearch}
              cityFilter={recentCityFilter}
              onCityFilterChange={setRecentCityFilter}
              cities={uniqueCities}
              sort={recentSort}
              onSortChange={setRecentSort}
            />
          )}
        </div>

        {isRecentOrdersOpen && (
          <div className="p-2 md:p-4">
            {hierarchicalOrders.length === 0 ? (
              <div className="text-center text-white/40 py-8">Sipariş bulunamadı.</div>
            ) : filteredRecentOrders.length === 0 ? (
              <div className="text-center text-white/40 py-8">
                {schoolsArchiveTab === "archived"
                  ? "Arşivlenmiş okullara ait sipariş bulunamadı."
                  : "Filtrelere uygun okul siparişi bulunamadı."}
              </div>
            ) : (
              <Accordion type="multiple" className="space-y-4">
                {filteredRecentOrders.map((school: any, idx: number) => (
                  <AccordionItem
                    key={school.school_id}
                    value={school.school_id}
                    className="border border-white/10 bg-black/40 rounded-xl overflow-hidden"
                  >
                    <AccordionTrigger className="px-6 py-4 hover:bg-white/5 transition-colors [&[data-state=open]]:bg-white/5 hover:no-underline">
                      <div className="flex items-center justify-between w-full pr-3 gap-4 text-left">
                        <div className="flex items-center gap-4">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 font-bold text-white/70 shrink-0">
                            {idx + 1}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-semibold text-lg text-white">
                                {school.school_name}
                              </h3>
                              {school.city && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/60 bg-white/5 border border-white/10 px-2 py-0.5 rounded-md">
                                  <MapPin className="w-3 h-3 text-[#A67C52]" />
                                  {school.city}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-white/50">
                              Son Sipariş: {new Date(school.latest_date).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-[#A67C52] bg-[#A67C52]/10 px-2.5 py-1 rounded-md shrink-0">
                          {school.total_orders} sipariş
                        </span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6 pt-2">
                      <Accordion type="multiple" className="space-y-3">
                        {school.packages.map((pkg: any) => (
                          <AccordionItem
                            key={pkg.id}
                            value={pkg.id}
                            className="border border-white/5 bg-white/5 rounded-lg overflow-hidden"
                          >
                            <AccordionTrigger className="px-4 py-3 hover:bg-white/5 transition-colors [&[data-state=open]]:bg-white/5 hover:no-underline group">
                              <div className="flex items-center justify-between w-full pr-4 text-left">
                                <div>
                                  <h4 className="font-medium text-white">{pkg.package_name}</h4>
                                  <div className="text-xs text-white/50 flex items-center gap-2 mt-1">
                                    <span>{pkg.quantity} adet</span>
                                    <span>•</span>
                                    <span className="text-[#A67C52]">
                                      {Number(pkg.total_price).toLocaleString()} ₺
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <Badge
                                    className={
                                      pkg.order_status === "Hazırlandı"
                                        ? "border-transparent bg-emerald-500/15 text-emerald-400"
                                        : "border-transparent bg-[#A67C52]/20 text-[#A67C52]"
                                    }
                                  >
                                    {pkg.order_status}
                                  </Badge>
                                </div>
                              </div>
                            </AccordionTrigger>
                            <AccordionContent className="px-4 pb-4 pt-2">
                              <div className="flex justify-end gap-2 mb-4">
                                <div className="flex bg-black/40 border border-white/10 p-1 rounded-xl">
                                  {["Bekliyor", "Üretimde", "Kargoya Hazır", "Teslim Edildi"].map(
                                    (status) => (
                                      <button
                                        key={status}
                                        disabled={updatePackageStatus.isPending}
                                        onClick={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          updatePackageStatus.mutate({
                                            schoolId: pkg.school_id,
                                            packageName: pkg.package_name,
                                            newStatus: status,
                                            directOrderId: pkg.direct_order_id,
                                          });
                                        }}
                                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                                          pkg.order_status === status
                                            ? "bg-[#A67C52] text-black shadow-md"
                                            : "text-white/50 hover:text-white hover:bg-white/10"
                                        }`}
                                      >
                                        {status}
                                      </button>
                                    ),
                                  )}
                                </div>
                              </div>

                              <div className="space-y-2">
                                <div className="flex items-center justify-between mb-2">
                                  <h5 className="text-xs font-semibold text-white/50 uppercase tracking-wider">
                                    Şube Dağılımı
                                  </h5>
                                  <span className="text-[11px] text-white/40">
                                    Kod ve notları görmek için şubeye tıklayın
                                  </span>
                                </div>
                                {pkg.class_breakdown.length === 0 ? (
                                  <div className="text-sm text-white/40 italic">
                                    Veri bulunamadı
                                  </div>
                                ) : (
                                  pkg.class_breakdown.map((cb: ClassBreakdownItem, i: number) => (
                                    <button
                                      key={i}
                                      type="button"
                                      onClick={() =>
                                        openClassOrdersModal({
                                          schoolName: school.school_name,
                                          packageId: String(pkg.selection_key),
                                          packageName: pkg.package_name,
                                          className: cb.class_name,
                                          orders: cb.orders,
                                        })
                                      }
                                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-black/30 hover:bg-white/10 border border-white/5 hover:border-[#A67C52]/40 transition-all cursor-pointer group text-left"
                                    >
                                      <div className="flex items-center gap-2.5">
                                        <span className="text-sm font-semibold text-white group-hover:text-[#A67C52] transition-colors">
                                          {cb.class_name}
                                        </span>
                                        {cb.notes_count > 0 && (
                                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300 bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 rounded-md">
                                            <StickyNote className="w-3 h-3" />
                                            {cb.notes_count} not
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-semibold text-[#A67C52] bg-[#A67C52]/10 px-2.5 py-1 rounded-md">
                                          {cb.count} sipariş
                                        </span>
                                        <ChevronRight className="w-4 h-4 text-white/30 group-hover:text-[#A67C52] group-hover:translate-x-0.5 transition-all" />
                                      </div>
                                    </button>
                                  ))
                                )}
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                        ))}
                      </Accordion>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            )}
          </div>
        )}
      </motion.div>

      {/* Baskı Dosyaları (Kod ve Not Referansı) */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
        className="overflow-hidden rounded-2xl border border-white/10 bg-[#131316] shadow-xl"
      >
        <div
          onClick={() => setIsPrintCodesOpen((prev) => !prev)}
          className={`px-6 py-5 bg-white/5 cursor-pointer select-none hover:bg-white/[0.07] transition-colors space-y-3 ${
            isPrintCodesOpen ? "border-b border-white/5" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="font-semibold text-lg text-white">Baskı Dosya Kodları</h2>
                <Badge className="border-white/10 bg-black/40 text-white/70 hover:bg-black/40 text-xs">
                  {filteredPrintCodeSchools.length} okul
                </Badge>
              </div>
              <p className="text-xs text-white/50">
                Şube satırlarına tıklayarak ham dosya kodlarını (RAW/JPG) ve sipariş notlarını
                görüntüleyin.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#A67C52]/20 text-[#A67C52]">
                <FileText className="h-4 w-4" />
              </div>
              <button
                type="button"
                aria-label={isPrintCodesOpen ? "Bölümü daralt" : "Bölümü genişlet"}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsPrintCodesOpen((prev) => !prev);
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#131316] text-[#A67C52] hover:bg-[#A67C52]/15 hover:border-[#A67C52]/40 transition-colors cursor-pointer"
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    isPrintCodesOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {isPrintCodesOpen && (
            <SectionHeaderToolbar
              search={printSearch}
              onSearchChange={setPrintSearch}
              cityFilter={printCityFilter}
              onCityFilterChange={setPrintCityFilter}
              cities={uniqueCities}
              sort={printSort}
              onSortChange={setPrintSort}
            />
          )}
        </div>

        {isPrintCodesOpen && (
          <div className="p-4">
            {Object.keys(groupedBySchool).length === 0 ? (
              <div className="text-center text-white/40 py-8">Henüz sipariş kodu bulunmuyor.</div>
            ) : filteredPrintCodeSchools.length === 0 ? (
              <div className="text-center text-white/40 py-8">
                Filtrelere uygun okul bulunamadı.
              </div>
            ) : (
              <Accordion type="multiple" className="space-y-4">
                {filteredPrintCodeSchools.map((school: any) => (
                  <AccordionItem
                    key={school.packages[0].school_id}
                    value={school.packages[0].school_id}
                    className="border border-white/10 rounded-xl bg-white/5 overflow-hidden"
                  >
                    <AccordionTrigger className="px-6 py-4 hover:bg-white/5 transition-colors [&[data-state=open]]:bg-white/5 hover:no-underline">
                      <div className="flex items-center justify-between w-full pr-3 gap-3 text-left">
                        <div className="flex items-center gap-3">
                          <SchoolIcon className="w-5 h-5 text-[#A67C52] shrink-0" />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-white">{school.school_name}</span>
                              {school.city && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/60 bg-black/30 border border-white/10 px-2 py-0.5 rounded-md">
                                  <MapPin className="w-3 h-3 text-[#A67C52]" />
                                  {school.city}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-white/50 font-normal">
                              {school.packages.length} farklı paket siparişi
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-[#A67C52] bg-[#A67C52]/10 px-2.5 py-1 rounded-md shrink-0">
                          {school.total_orders} sipariş
                        </span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6 pt-2">
                      <div className="grid gap-4 mt-3">
                        {school.packages.map((pkg: any) => (
                          <div
                            key={pkg.id}
                            className="p-4 rounded-xl border border-white/5 bg-black/25 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-[#A67C52]/10 flex items-center justify-center shrink-0">
                                  <Package className="w-5 h-5 text-[#A67C52]" />
                                </div>
                                <div>
                                  <div className="font-medium text-white">{pkg.package_name}</div>
                                  <div className="text-xs text-white/50">
                                    {pkg.quantity} sipariş
                                  </div>
                                </div>
                              </div>
                              {pkg.students.length > 0 && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    openClassOrdersModal({
                                      schoolName: school.school_name,
                                      packageId: String(pkg.selection_key),
                                      packageName: pkg.package_name,
                                      className: "Tüm Şubeler",
                                      orders: [...pkg.students]
                                        .filter(
                                          (item: ClassOrderItem) =>
                                            item.package_id === String(pkg.selection_key),
                                        )
                                        .sort((a: ClassOrderItem, b: ClassOrderItem) =>
                                          a.image_code.localeCompare(b.image_code, undefined, {
                                            numeric: true,
                                            sensitivity: "base",
                                          }),
                                        ),
                                    })
                                  }
                                  className="h-8 bg-white/5 hover:bg-white/10 border-white/10 text-white text-xs cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5 mr-1.5 text-[#A67C52]" />
                                  Tüm Paket Kodları
                                </Button>
                              )}
                            </div>

                            {pkg.class_breakdown && pkg.class_breakdown.length > 0 && (
                              <div className="grid gap-1.5 pt-1">
                                {pkg.class_breakdown.map((cb: ClassBreakdownItem, idx: number) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() =>
                                      openClassOrdersModal({
                                        schoolName: school.school_name,
                                        packageId: String(pkg.selection_key),
                                        packageName: pkg.package_name,
                                        className: cb.class_name,
                                        orders: cb.orders,
                                      })
                                    }
                                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-white/[0.03] hover:bg-white/10 border border-white/5 hover:border-[#A67C52]/40 transition-all cursor-pointer group text-left"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <span className="text-sm font-medium text-white group-hover:text-[#A67C52] transition-colors">
                                        {cb.class_name}
                                      </span>
                                      {cb.notes_count > 0 && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300 bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 rounded-md">
                                          <StickyNote className="w-3 h-3" />
                                          {cb.notes_count} not
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-medium text-[#A67C52] bg-[#A67C52]/10 px-2.5 py-0.5 rounded">
                                        {cb.count} sipariş
                                      </span>
                                      <ChevronRight className="w-4 h-4 text-white/30 group-hover:text-[#A67C52] group-hover:translate-x-0.5 transition-all" />
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            )}
          </div>
        )}
      </motion.div>

      {/* Schools table */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="overflow-hidden rounded-2xl border border-white/10 bg-[#131316] shadow-xl"
      >
        <div
          onClick={() => setIsAllSchoolsOpen((prev) => !prev)}
          className={`px-6 py-5 bg-white/5 cursor-pointer select-none hover:bg-white/[0.07] transition-colors space-y-3 ${
            isAllSchoolsOpen ? "border-b border-white/5" : ""
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="font-semibold text-lg text-white">Tüm Okullar</h2>
                <Badge className="border-white/10 bg-black/40 text-white/70 hover:bg-black/40 text-xs">
                  {filteredAllSchools.length} okul
                </Badge>
              </div>
              <p className="text-xs text-white/50">
                {schoolsArchiveTab === "archived"
                  ? "Arşivlenmiş okullar (portal linkleri kapalıdır, Siparişler ve Muhasebe kayıtları korunur)."
                  : "Sisteme kayıtlı okulların portal linkleri."}
              </p>
            </div>
            <div className="flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
              <div className="inline-flex items-center rounded-xl border border-white/10 bg-[#0B0B0D] p-1">
                <button
                  type="button"
                  onClick={() => setSchoolsArchiveTab("active")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    schoolsArchiveTab === "active"
                      ? "bg-[#A67C52] text-white shadow-sm"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  <span>Aktif Liste</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      schoolsArchiveTab === "active"
                        ? "bg-black/25 text-white"
                        : "bg-white/10 text-white/70"
                    }`}
                  >
                    {activeSchoolsCount}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSchoolsArchiveTab("archived")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    schoolsArchiveTab === "archived"
                      ? "bg-[#A67C52] text-white shadow-sm"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Arşivlenenler</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      schoolsArchiveTab === "archived"
                        ? "bg-black/25 text-white"
                        : "bg-white/10 text-white/70"
                    }`}
                  >
                    {archivedSchoolsCount}
                  </span>
                </button>
              </div>
              <button
                type="button"
                aria-label={isAllSchoolsOpen ? "Bölümü daralt" : "Bölümü genişlet"}
                onClick={() => setIsAllSchoolsOpen((prev) => !prev)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#131316] text-[#A67C52] hover:bg-[#A67C52]/15 hover:border-[#A67C52]/40 transition-colors cursor-pointer"
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    isAllSchoolsOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {isAllSchoolsOpen && (
            <SectionHeaderToolbar
              search={schoolsSearch}
              onSearchChange={setSchoolsSearch}
              cityFilter={schoolsCityFilter}
              onCityFilterChange={setSchoolsCityFilter}
              cities={uniqueCities}
              sort={schoolsSort}
              onSortChange={setSchoolsSort}
              statusFilter={schoolsStatusFilter}
              onStatusFilterChange={setSchoolsStatusFilter}
            />
          )}
        </div>

        {isAllSchoolsOpen && (
          <Table>
            <TableHeader>
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="text-white/50">Okul</TableHead>
                <TableHead className="text-white/50">Şehir</TableHead>
                <TableHead className="text-white/50">Kullanıcı Adı</TableHead>
                <TableHead className="text-white/50">Link Oluştur</TableHead>
                <TableHead className="text-white/50">Durum</TableHead>
                <TableHead className="text-right text-white/50">İşlemler</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow className="border-white/5 hover:bg-transparent">
                  <TableCell colSpan={6} className="text-center text-white/40 py-8">
                    Yükleniyor...
                  </TableCell>
                </TableRow>
              ) : schools.length === 0 ? (
                <TableRow className="border-white/5 hover:bg-transparent">
                  <TableCell colSpan={6} className="text-center text-white/40 py-8">
                    Kayıtlı okul bulunamadı.
                  </TableCell>
                </TableRow>
              ) : filteredAllSchools.length === 0 ? (
                <TableRow className="border-white/5 hover:bg-transparent">
                  <TableCell colSpan={6} className="text-center text-white/40 py-8">
                    {schoolsArchiveTab === "archived"
                      ? "Arşivlenmiş okul bulunmuyor."
                      : "Filtrelere uygun okul bulunamadı."}
                  </TableCell>
                </TableRow>
              ) : (
                filteredAllSchools.map((s: any) => {
                  const link = `${origin}/portal/${s.id}`;
                  const schoolOrderCount = orderCountBySchoolId.get(String(s.id)) || 0;
                  const archived = isSchoolArchived(s);
                  return (
                    <TableRow
                      key={s.id}
                      className="border-white/5 hover:bg-white/5 transition-colors"
                    >
                      <TableCell className="font-medium text-white">
                        <div className="flex items-center gap-2">
                          <span>{s.name}</span>
                          {schoolOrderCount > 0 && (
                            <span className="text-[11px] font-semibold text-[#A67C52] bg-[#A67C52]/10 px-2 py-0.5 rounded">
                              {schoolOrderCount} sipariş
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-white/70">{s.city || "—"}</TableCell>
                      <TableCell className="font-mono text-xs text-[#A67C52] bg-[#A67C52]/10 px-2 py-1 rounded inline-block mt-2">
                        {s.login_username}
                      </TableCell>
                      <TableCell>
                        {archived ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs text-red-300/80">
                            <Archive className="h-3 w-3" />
                            Portal Linki Kapalı
                          </span>
                        ) : (
                          <button
                            onClick={() => {
                              navigator.clipboard?.writeText(link);
                              toast.success("Bağlantı kopyalandı");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs hover:border-[#A67C52]/60 hover:text-[#A67C52] transition-colors cursor-pointer text-white/70"
                          >
                            <Link2 className="h-3 w-3" />
                            /portal/{s.id}
                            <Copy className="h-3 w-3 text-white/40" />
                          </button>
                        )}
                      </TableCell>
                      <TableCell>
                        {archived ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-zinc-500/15 text-zinc-300 border border-white/10">
                            <Archive className="w-3 h-3 text-zinc-400" />
                            Arşivlendi
                          </span>
                        ) : (
                          (() => {
                            const isRowActive = String(s.status).toLowerCase() === "aktif";
                            const expInfo = getSchoolExpirationInfo(s, nowMs);
                            const currentStage = getSchoolProductionStage(s);
                            const stageLabel = stageKeyToLegacyLabel(currentStage);
                            const deliveryDateShort = formatTurkishDeliveryDate(
                              getSchoolEstimatedDeliveryDate(s),
                              true,
                            );
                            return (
                              <div className="flex flex-col items-start gap-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Select
                                    value={isRowActive ? "Aktif" : "Pasif"}
                                    onValueChange={(val) => {
                                      if (val === "Aktif") {
                                        openDurationModalForSchool(s);
                                      } else {
                                        toggleActiveStatus.mutate({
                                          id: s.id,
                                          status: "Pasif",
                                          durationPayload: {
                                            portal_expires_at: null,
                                            portal_duration_days: null,
                                          },
                                          currentPackageStatuses: s.package_statuses,
                                        });
                                      }
                                    }}
                                  >
                                    <SelectTrigger
                                      className={`w-[100px] h-8 text-xs border-transparent focus:ring-0 ${
                                        isRowActive
                                          ? "bg-emerald-500/15 text-emerald-400"
                                          : "bg-red-500/15 text-red-400"
                                      }`}
                                    >
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="Aktif" className="text-emerald-500">
                                        Aktif
                                      </SelectItem>
                                      <SelectItem value="Pasif" className="text-red-500">
                                        Pasif
                                      </SelectItem>
                                    </SelectContent>
                                  </Select>

                                  {isRowActive && (
                                    <button
                                      type="button"
                                      onClick={() => openDurationModalForSchool(s)}
                                      title={
                                        expInfo.formattedExpiryDate
                                          ? `Bitiş: ${expInfo.formattedExpiryDate} (Süreyi düzenlemek için tıklayın)`
                                          : "Süreyi düzenlemek için tıklayın"
                                      }
                                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                                        expInfo.hasExpiration
                                          ? expInfo.isUrgent
                                            ? "bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25"
                                            : "bg-[#A67C52]/15 text-[#A67C52] border-[#A67C52]/30 hover:bg-[#A67C52]/25"
                                          : "bg-white/5 text-white/50 border-white/10 hover:border-[#A67C52]/40 hover:text-white/80"
                                      }`}
                                    >
                                      <Clock className="w-3 h-3 shrink-0" />
                                      <span>{expInfo.badgeText}</span>
                                    </button>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => openTrackingModalForSchool(s)}
                                  title="Üretim aşamasını ve teslim tarihini düzenle"
                                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${TRACKING_STAGE_BADGE_CLASS[currentStage]}`}
                                >
                                  <Truck className="w-3 h-3 shrink-0" />
                                  <span>{stageLabel}</span>
                                  {deliveryDateShort && (
                                    <>
                                      <span className="opacity-45">•</span>
                                      <Calendar className="w-2.5 h-2.5 shrink-0 opacity-80" />
                                      <span>{deliveryDateShort}</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            );
                          })()
                        )}
                      </TableCell>
                      <TableCell className="text-right flex items-center justify-end gap-2">
                        {archived ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={archiveSchoolMutation.isPending}
                            onClick={() =>
                              archiveSchoolMutation.mutate({ school: s, archived: false })
                            }
                            className="h-8 px-3 rounded-lg border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-300 hover:border-emerald-500/50 text-xs font-medium cursor-pointer"
                          >
                            <ArchiveRestore className="w-3.5 h-3.5 mr-1.5" />
                            Geri Yükle
                          </Button>
                        ) : (
                          <>
                            <EditSchoolDialog
                              school={s}
                              catalogProducts={products}
                              uniqueCities={uniqueCities}
                            />
                            <ManageClassesModal schoolSlug={s.id} />
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              title="Okulu Arşivle"
                              onClick={() => setArchiveConfirmSchool(s)}
                              className="h-8 px-2.5 rounded-lg border-white/10 bg-[#131316] text-white/60 hover:text-amber-300 hover:border-amber-500/40 hover:bg-amber-500/10 text-xs font-medium cursor-pointer transition-colors"
                            >
                              <Archive className="w-3.5 h-3.5 mr-1.5" />
                              Arşivle
                            </Button>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        )}
      </motion.div>

      {/* Production Stage & Delivery Date Quick-Edit Modal */}
      <Dialog
        open={!!trackingModalSchool}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setTrackingModalSchool(null);
        }}
      >
        <DialogContent className="bg-[#131316] border border-white/10 text-white max-w-md rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#A67C52]" />
              Üretim Aşaması & Teslim Tarihi
            </DialogTitle>
            <DialogDescription className="text-xs text-white/55">
              <span className="font-semibold text-white/90">{trackingModalSchool?.name}</span>{" "}
              okulunun canlı takip ekranında görünen üretim aşamasını ve teslim tarihini
              güncelleyin.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-white/75 text-xs">Üretim Aşaması</Label>
              <Select
                value={trackingStage}
                onValueChange={(val) => setTrackingStage(val as ProductionStageKey)}
              >
                <SelectTrigger className="bg-white/5 border-white/10 text-white rounded-xl h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#131316] border-white/10 text-white">
                  {PRODUCTION_STAGES.map((st) => (
                    <SelectItem key={st.key} value={st.key}>
                      {st.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-white/75 text-xs">
                {trackingStage === "teslim_edildi"
                  ? "Teslim Tarihi (Opsiyonel)"
                  : "Tahmini Teslim Tarihi (Opsiyonel)"}
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  value={trackingDeliveryDate}
                  onChange={(e) => setTrackingDeliveryDate(e.target.value)}
                  className="bg-white/5 border-white/10 text-white rounded-xl h-10 flex-1"
                />
                {trackingDeliveryDate && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Tarihi temizle"
                    onClick={() => setTrackingDeliveryDate("")}
                    className="h-10 w-10 shrink-0 text-white/50 hover:text-white hover:bg-white/10 rounded-xl"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
              {trackingDeliveryDate && (
                <p className="text-[11px] text-[#A67C52]">
                  Portal görünümü:{" "}
                  {trackingStage === "teslim_edildi" ? "Teslim Edildi:" : "Tahmini Teslim Tarihi:"}{" "}
                  <strong>{formatTurkishDeliveryDate(trackingDeliveryDate)}</strong>
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setTrackingModalSchool(null)}
              className="border-white/10 bg-white/5 text-white hover:bg-white/10 hover:text-white rounded-xl cursor-pointer"
            >
              İptal
            </Button>
            <Button
              type="button"
              disabled={updateTrackingMutation.isPending}
              onClick={() => {
                if (!trackingModalSchool) return;
                updateTrackingMutation.mutate({
                  school: trackingModalSchool,
                  stage: trackingStage,
                  estimatedDeliveryDate: trackingDeliveryDate.trim() || null,
                });
              }}
              className="bg-[#A67C52] hover:bg-[#A67C52]/90 text-white font-semibold rounded-xl cursor-pointer shadow-lg shadow-[#A67C52]/20"
            >
              {updateTrackingMutation.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Kaydet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Archive School Confirmation Modal */}
      <Dialog
        open={!!archiveConfirmSchool}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setArchiveConfirmSchool(null);
        }}
      >
        <DialogContent className="bg-[#131316] border border-white/10 text-white max-w-md rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white flex items-center gap-2">
              <Archive className="w-5 h-5 text-amber-400" />
              Okulu Arşivle
            </DialogTitle>
            <DialogDescription className="text-sm text-white/70 pt-2 leading-relaxed">
              <span className="font-semibold text-white block mb-2">
                {archiveConfirmSchool?.name}
              </span>
              Bu okul listeden gizlenecek ve portal linki kapatılacak, ancak Siparişler ve Muhasebe
              kayıtları silinmeyecektir.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setArchiveConfirmSchool(null)}
              className="border-white/10 bg-white/5 text-white hover:bg-white/10 hover:text-white rounded-xl cursor-pointer"
            >
              İptal
            </Button>
            <Button
              type="button"
              disabled={archiveSchoolMutation.isPending}
              onClick={() => {
                if (!archiveConfirmSchool) return;
                archiveSchoolMutation.mutate({ school: archiveConfirmSchool, archived: true });
              }}
              className="bg-[#A67C52] hover:bg-[#A67C52]/90 text-white font-semibold rounded-xl cursor-pointer shadow-lg shadow-[#A67C52]/20"
            >
              {archiveSchoolMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Arşivle
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Portal Duration (Süreç) Setup Modal */}
      <Dialog
        open={!!durationModalSchool}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDurationModalSchool(null);
        }}
      >
        <DialogContent className="bg-[#131316] border border-white/10 text-white max-w-md rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#A67C52]" />
              Portal Seçim Süreci Belirle
            </DialogTitle>
            <DialogDescription className="text-xs text-white/50">
              {durationModalSchool?.name} okulu için öğretmen portalının açık kalacağı süreyi (gün)
              seçin.
            </DialogDescription>
          </DialogHeader>

          {durationModalSchool && (
            <div className="py-2 space-y-4">
              <PortalDurationSelector
                preset={modalDurationPreset}
                onPresetChange={setModalDurationPreset}
                customDays={modalCustomDays}
                onCustomDaysChange={setModalCustomDays}
                existingSchool={durationModalSchool}
              />
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDurationModalSchool(null)}
              className="border-white/10 bg-white/5 text-white hover:bg-white/10 hover:text-white rounded-xl cursor-pointer"
            >
              İptal
            </Button>
            <Button
              type="button"
              disabled={toggleActiveStatus.isPending}
              onClick={() => {
                if (!durationModalSchool) return;
                const payload = resolveDurationToPayload(
                  modalDurationPreset,
                  modalCustomDays,
                  durationModalSchool.package_statuses,
                );
                toggleActiveStatus.mutate({
                  id: durationModalSchool.id,
                  status: "Aktif",
                  durationPayload: payload,
                  currentPackageStatuses: durationModalSchool.package_statuses,
                });
              }}
              className="bg-[#A67C52] hover:bg-[#A67C52]/90 text-white font-semibold rounded-xl cursor-pointer shadow-lg shadow-[#A67C52]/20"
            >
              {toggleActiveStatus.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Aktif Et & Süreci Başlat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Class Orders Codes & Notes Modal */}
      <Dialog
        open={!!selectedClassModal}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setSelectedClassModal(null);
            setCopiedAllCodes(false);
            setCopiedOrderId(null);
          }
        }}
      >
        <DialogContent className="bg-[#131316] border border-white/10 text-white max-w-2xl shadow-2xl p-0 overflow-hidden">
          {selectedClassModal &&
            (() => {
              const modalOrders = selectedClassModal.orders.filter(
                (o) => o.package_id === selectedClassModal.packageId,
              );
              const notesCount = modalOrders.filter((o) =>
                Boolean(o.note && o.note.trim() !== ""),
              ).length;
              const selectedOrdersCount = modalOrders.length;

              return (
                <>
                  <div className="px-6 pt-6 pb-4 border-b border-white/10 bg-white/[0.03] space-y-4">
                    <DialogHeader className="space-y-1 text-left">
                      <div className="text-xs font-medium text-[#A67C52] uppercase tracking-wider">
                        {selectedClassModal.schoolName} • {selectedClassModal.packageName}
                      </div>
                      <div className="flex items-center justify-between gap-3 pr-6">
                        <DialogTitle className="text-xl font-bold text-white">
                          {selectedClassModal.className} — Sipariş Kodları ve Notlar
                        </DialogTitle>
                        <Badge className="border-transparent bg-[#A67C52]/20 text-[#A67C52] hover:bg-[#A67C52]/20 shrink-0">
                          {selectedOrdersCount} sipariş
                        </Badge>
                      </div>
                    </DialogHeader>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Button
                        type="button"
                        disabled={modalOrders.length === 0}
                        onClick={handleCopyAllCodes}
                        className="bg-[#A67C52] hover:bg-[#A67C52]/90 text-white font-semibold rounded-xl px-4 h-10 cursor-pointer shadow-lg shadow-[#A67C52]/20"
                      >
                        {copiedAllCodes ? (
                          <Check className="w-4 h-4 mr-2" />
                        ) : (
                          <Copy className="w-4 h-4 mr-2" />
                        )}
                        {copiedAllCodes
                          ? lang === "TR"
                            ? "Tüm Kodlar Kopyalandı!"
                            : "Copied All Codes!"
                          : lang === "TR"
                            ? "Tüm Kodları Kopyala"
                            : "Copy All Codes"}
                      </Button>

                      {notesCount > 0 && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-3 py-1.5 rounded-lg">
                          <StickyNote className="w-3.5 h-3.5 text-amber-400" />
                          <span>{notesCount} notlu fotoğraf</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-6 max-h-[60vh] overflow-y-auto">
                    {modalOrders.length === 0 ? (
                      <div className="text-center text-white/40 py-10 text-sm">
                        Bu şube için sipariş kaydı bulunamadı.
                      </div>
                    ) : (
                      <div className="rounded-xl border border-white/10 bg-black/35 overflow-hidden">
                        <Table>
                          <TableHeader className="bg-white/[0.05]">
                            <TableRow className="border-white/10 hover:bg-transparent">
                              <TableHead className="w-12 text-white/50 text-xs font-semibold uppercase tracking-wider">
                                #
                              </TableHead>
                              <TableHead className="w-[220px] text-white/50 text-xs font-semibold uppercase tracking-wider">
                                Fotoğraf Kodu
                              </TableHead>
                              <TableHead className="text-white/50 text-xs font-semibold uppercase tracking-wider">
                                Sipariş Notu
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {modalOrders.map((orderItem, idx) => {
                              const hasNote = Boolean(
                                orderItem.note && orderItem.note.trim() !== "",
                              );
                              const rowKey = `${orderItem.id}-${idx}`;
                              return (
                                <TableRow
                                  key={rowKey}
                                  className={
                                    hasNote
                                      ? "border-amber-500/20 bg-amber-500/[0.10] hover:bg-amber-500/[0.16] shadow-[inset_3px_0_0_0_#EAB308] transition-colors"
                                      : "border-white/5 hover:bg-white/[0.04] transition-colors"
                                  }
                                >
                                  <TableCell className="py-3 font-mono text-xs text-white/35 align-top">
                                    {String(idx + 1).padStart(2, "0")}
                                  </TableCell>

                                  <TableCell className="py-3 align-top">
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`font-mono text-sm select-all ${
                                          hasNote
                                            ? "font-bold text-amber-100"
                                            : "font-semibold text-white/90"
                                        }`}
                                      >
                                        {orderItem.image_code}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleCopySingleCode(rowKey, orderItem.image_code)
                                        }
                                        title="Kodu Kopyala"
                                        className="p-1 rounded-md text-white/35 hover:text-[#A67C52] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                                      >
                                        {copiedOrderId === rowKey ? (
                                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                                        ) : (
                                          <Copy className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    </div>
                                  </TableCell>

                                  <TableCell className="py-3 whitespace-normal align-top">
                                    {hasNote ? (
                                      <div className="flex items-start gap-2 text-sm font-medium text-amber-300 leading-relaxed break-words">
                                        <StickyNote className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                                        <span>{orderItem.note!.trim()}</span>
                                      </div>
                                    ) : (
                                      <span className="text-xs text-white/25 italic">Not yok</span>
                                    )}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
        </DialogContent>
      </Dialog>

      {/* Info / how-it-works footer card 
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="rounded-2xl border border-[#A67C52]/20 bg-[#A67C52]/5 p-6 shadow-xl"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#A67C52]/20 text-[#A67C52]">
            <Info className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-white">Nasıl Çalışır?</h3>
            <p className="text-sm text-white/60 leading-relaxed max-w-3xl">
              Okul portalına erişim için bir okul eklediğinizde sistem özel ve güvenli bir link oluşturur. 
              Oluşturulan linki ve belirlediğiniz öğretmen şifresini okulla paylaşabilirsiniz. Okul yönetimi bu portaldan 
              öğrenci paket seçimlerini ve detayları görüntüleyebilir.
            </p>
          </div>
        </div>
      </motion.div>
      */}
    </div>
  );
}
