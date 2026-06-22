import { useDeferredValue, useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgePercent, CalendarClock, Download, Edit3, Percent, Plus, Search, Tag, Trash2 } from "lucide-react";
import { z } from "zod";
import { showError, showSuccess, showInfo } from "@/lib/toast-helpers";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SafeDialogContent } from "@/components/safe-dialog-content";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import { Input } from "@/components/ui/input";
import { IntegerInput } from "@/components/integer-input";
import { CurrencyInput } from "@/components/currency-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageSkeleton } from "@/components/page-skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createPromotion,
  deletePromotion,
  getApiErrorMessage,
  listPromotions,
  type Promotion,
  updatePromotion,
} from "@/lib/api-client";
import { buildExportFilename, exportToCsv } from "@/lib/export-csv";
import { formatCurrency, formatDateOnly } from "@/lib/order-ui";

const promotionFormSchema = z
  .object({
    code: z.string().trim().min(2, "Mã khuyến mãi phải có ít nhất 2 ký tự."),
    name: z.string().trim().min(2, "Tên chương trình phải có ít nhất 2 ký tự."),
    description: z.string().trim().optional(),
    discountType: z.enum(["percentage", "fixed"]),
    discountValue: z.number().int("Giá trị khuyến mãi phải là số nguyên.").positive("Giá trị khuyến mãi phải lớn hơn 0."),
    minOrderSubtotal: z.number().int("Đơn tối thiểu phải là số nguyên VND.").min(0, "Giá trị tối thiểu không được âm."),
    maxDiscountAmount: z.number().int("Giảm tối đa phải là số nguyên VND.").positive().nullable().optional(),
    startsAt: z.string().optional(),
    endsAt: z.string().optional(),
    usageLimit: z.number().int().positive().nullable().optional(),
    isActive: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.discountType === "percentage" && value.discountValue > 100) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Khuyến mãi phần trăm không được vượt quá 100%.",
      });
    }

    if ((value.startsAt && !value.endsAt) || (!value.startsAt && value.endsAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["startsAt"],
        message: "Hãy nhập cả thời gian bắt đầu và kết thúc, hoặc bỏ trống cả hai.",
      });
    }

    if (value.startsAt && value.endsAt && new Date(value.startsAt) > new Date(value.endsAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["startsAt"],
        message: "Thời gian bắt đầu phải sớm hơn hoặc bằng thời gian kết thúc.",
      });
    }
  });

function getFieldErrors(error: z.ZodError) {
  const nextErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !nextErrors[key]) {
      nextErrors[key] = issue.message;
    }
  }
  return nextErrors;
}

function formatPromotionValue(promotion: Promotion) {
  return promotion.discountType === "percentage"
    ? `${promotion.discountValue}%`
    : formatCurrency(promotion.discountValue);
}

function formatPromotionWindow(promotion: Promotion) {
  if (!promotion.startsAt || !promotion.endsAt) {
    return "Không giới hạn thời gian";
  }
  return `${formatDateOnly(promotion.startsAt)} → ${formatDateOnly(promotion.endsAt)}`;
}

function resolvePromotionStatus(promotion: Promotion, at: Date = new Date()) {
  if (!promotion.isActive) {
    return { label: "Tạm ngưng", tone: "muted" as const };
  }

  if (promotion.usageLimit != null && promotion.usedCount >= promotion.usageLimit) {
    return { label: "Hết lượt", tone: "danger" as const };
  }

  if (promotion.startsAt && new Date(promotion.startsAt) > at) {
    return { label: "Sắp mở", tone: "info" as const };
  }

  if (promotion.endsAt && new Date(promotion.endsAt) < at) {
    return { label: "Đã hết hạn", tone: "danger" as const };
  }

  return { label: "Đang áp dụng", tone: "success" as const };
}

function statusPillClass(tone: "success" | "info" | "danger" | "muted") {
  switch (tone) {
    case "success":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "info":
      return "border-blue-200 bg-blue-50 text-blue-700";
    case "danger":
      return "border-rose-200 bg-rose-50 text-rose-700";
    default:
      return "border-border bg-muted/40 text-muted-foreground";
  }
}

function toDateTimeLocalValue(value?: string | null) {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const offset = date.getTimezoneOffset();
  const adjusted = new Date(date.getTime() - offset * 60_000);
  return adjusted.toISOString().slice(0, 16);
}

const PromotionsSkeleton = () => <PageSkeleton variant="list" />;

export default function PromotionsPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewPromotions = can("promotion", "view");
  const canCreatePromotions = can("promotion", "create");
  const canEditPromotions = can("promotion", "update");
  const canDeletePromotions = can("promotion", "delete");

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null);
  const [deletingPromotion, setDeletingPromotion] = useState<Promotion | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderSubtotal, setMinOrderSubtotal] = useState("0");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [initialSnapshot, setInitialSnapshot] = useState<string>("");

  const promotionsQuery = useQuery({
    queryKey: ["promotions", context?.organizationId, statusFilter],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listPromotions(context, { active: statusFilter });
    },
    enabled: Boolean(context && canViewPromotions),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return createPromotion(context, {
        code: code.trim(),
        name: name.trim(),
        description: description.trim() || null,
        discountType,
        discountValue: Number(discountValue),
        minOrderSubtotal: Number(minOrderSubtotal || "0"),
        maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        usageLimit: usageLimit ? Number(usageLimit) : null,
        isActive,
      });
    },
    onSuccess: async () => {
      showSuccess("Đã tạo mã khuyến mãi");
      setIsDialogOpen(false);
      setFieldErrors({});
      await queryClient.invalidateQueries({ queryKey: ["promotions", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!context || !editingPromotion) {
        throw new Error("Missing workspace context");
      }
      return updatePromotion(context, editingPromotion.id, {
        code: code.trim(),
        name: name.trim(),
        description: description.trim() || null,
        discountType,
        discountValue: Number(discountValue),
        minOrderSubtotal: Number(minOrderSubtotal || "0"),
        maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        usageLimit: usageLimit ? Number(usageLimit) : null,
        isActive,
      });
    },
    onSuccess: async () => {
      showSuccess("Đã cập nhật mã khuyến mãi");
      setIsDialogOpen(false);
      setFieldErrors({});
      await queryClient.invalidateQueries({ queryKey: ["promotions", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (promotionId: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return deletePromotion(context, promotionId);
    },
    onSuccess: async () => {
      showSuccess("Đã xóa mã khuyến mãi");
      setDeletingPromotion(null);
      await queryClient.invalidateQueries({ queryKey: ["promotions", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const promotions = promotionsQuery.data ?? [];
  const filteredPromotions = useMemo(() => {
    const normalized = deferredSearch.trim().toLowerCase();
    if (!normalized) {
      return promotions;
    }

    return promotions.filter((promotion) =>
      [promotion.code, promotion.name, promotion.description]
        .filter((value): value is string => typeof value === "string" && value.length > 0)
        .some((value) => value.toLowerCase().includes(normalized))
    );
  }, [deferredSearch, promotions]);

  const activeCount = useMemo(
    () => promotions.filter((promotion) => resolvePromotionStatus(promotion).label === "Đang áp dụng").length,
    [promotions]
  );
  const scheduledCount = useMemo(
    () => promotions.filter((promotion) => resolvePromotionStatus(promotion).label === "Sắp mở").length,
    [promotions]
  );
  const exhaustedCount = useMemo(
    () => promotions.filter((promotion) => resolvePromotionStatus(promotion).label === "Hết lượt").length,
    [promotions]
  );

  useEffect(() => {
    if (!isDialogOpen) {
      setFieldErrors({});
    }
  }, [isDialogOpen]);

  function resetForm() {
    setCode("");
    setName("");
    setDescription("");
    setDiscountType("percentage");
    setDiscountValue("10");
    setMinOrderSubtotal("0");
    setMaxDiscountAmount("");
    setStartsAt("");
    setEndsAt("");
    setUsageLimit("");
    setIsActive(true);
    setFieldErrors({});
  }

  function openCreateDialog() {
    setEditingPromotion(null);
    resetForm();
    setInitialSnapshot(
      JSON.stringify({
        code: "",
        name: "",
        description: "",
        discountType: "percentage",
        discountValue: "10",
        minOrderSubtotal: "0",
        maxDiscountAmount: "",
        startsAt: "",
        endsAt: "",
        usageLimit: "",
        isActive: true,
      }),
    );
    setIsDialogOpen(true);
  }

  function openEditDialog(promotion: Promotion) {
    setEditingPromotion(promotion);
    setCode(promotion.code);
    setName(promotion.name);
    setDescription(promotion.description ?? "");
    setDiscountType(promotion.discountType);
    setDiscountValue(String(promotion.discountValue));
    setMinOrderSubtotal(String(promotion.minOrderSubtotal));
    setMaxDiscountAmount(
      promotion.maxDiscountAmount != null ? String(promotion.maxDiscountAmount) : ""
    );
    setStartsAt(toDateTimeLocalValue(promotion.startsAt));
    setEndsAt(toDateTimeLocalValue(promotion.endsAt));
    setUsageLimit(promotion.usageLimit != null ? String(promotion.usageLimit) : "");
    setIsActive(promotion.isActive);
    setFieldErrors({});
    setInitialSnapshot(
      JSON.stringify({
        code: promotion.code,
        name: promotion.name,
        description: promotion.description ?? "",
        discountType: promotion.discountType,
        discountValue: String(promotion.discountValue),
        minOrderSubtotal: String(promotion.minOrderSubtotal),
        maxDiscountAmount:
          promotion.maxDiscountAmount != null ? String(promotion.maxDiscountAmount) : "",
        startsAt: toDateTimeLocalValue(promotion.startsAt),
        endsAt: toDateTimeLocalValue(promotion.endsAt),
        usageLimit: promotion.usageLimit != null ? String(promotion.usageLimit) : "",
        isActive: promotion.isActive,
      }),
    );
    setIsDialogOpen(true);
  }

  const currentPromotionSnapshot = JSON.stringify({
    code,
    name,
    description,
    discountType,
    discountValue,
    minOrderSubtotal,
    maxDiscountAmount,
    startsAt,
    endsAt,
    usageLimit,
    isActive,
  });
  const isPromotionFormDirty =
    isDialogOpen &&
    initialSnapshot !== "" &&
    currentPromotionSnapshot !== initialSnapshot;
  useUnsavedChangesWarning(isPromotionFormDirty);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = promotionFormSchema.safeParse({
      code,
      name,
      description,
      discountType,
      discountValue: Number(discountValue),
      minOrderSubtotal: Number(minOrderSubtotal || "0"),
      maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
      startsAt,
      endsAt,
      usageLimit: usageLimit ? Number(usageLimit) : null,
      isActive,
    });

    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    if (editingPromotion) {
      updateMutation.mutate();
      return;
    }
    createMutation.mutate();
  }

  if (isPending || accessPending || promotionsQuery.isLoading) {
    return <PromotionsSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi quản lý khuyến mãi."
        className="mt-4"
      />
    );
  }

  if (!canViewPromotions) {
    return (
      <StatePanel
        tone="danger"
        title="Không có quyền xem khuyến mãi"
        message="Trang này dùng nhóm quyền sản phẩm để mở khóa quản lý chương trình khuyến mãi."
        className="mt-4"
      />
    );
  }

  return (
    <div className="py-4 space-y-4">
      <PageHeader
        eyebrow="Bán hàng"
        title="Khuyến mãi"
        description="Tạo mã giảm giá theo đơn cho POS, kiểm soát thời gian áp dụng, mức giảm tối đa và số lượt sử dụng."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (filteredPromotions.length === 0) {
                  showInfo("Chưa có mã khuyến mãi nào để xuất");
                  return;
                }
                exportToCsv(buildExportFilename("promotions"), filteredPromotions, [
                  { header: "Mã", value: (promotion) => promotion.code },
                  { header: "Tên chương trình", value: (promotion) => promotion.name },
                  { header: "Loại", value: (promotion) => promotion.discountType },
                  { header: "Giá trị", value: (promotion) => formatPromotionValue(promotion) },
                  { header: "Đơn tối thiểu", value: (promotion) => promotion.minOrderSubtotal, format: "currency" },
                  { header: "Giảm tối đa", value: (promotion) => promotion.maxDiscountAmount ?? "", format: "currency" },
                  { header: "Lượt dùng", value: (promotion) => `${promotion.usedCount}/${promotion.usageLimit ?? "∞"}` },
                  { header: "Trạng thái", value: (promotion) => resolvePromotionStatus(promotion).label },
                ]);
                showSuccess(`Đã xuất ${filteredPromotions.length} mã khuyến mãi`);
              }}
            >
              <Download className="mr-2 size-4" />
              Xuất Excel
            </Button>
            <Button onClick={openCreateDialog} disabled={!canCreatePromotions}>
              <Plus className="mr-2 size-4" />
              Tạo mã khuyến mãi
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          icon={Tag}
          label="Đang áp dụng"
          value={String(activeCount)}
          hint="Mã đang khả dụng cho đơn POS ngay lúc này."
        />
        <MetricCard
          icon={CalendarClock}
          label="Sắp mở"
          value={String(scheduledCount)}
          hint="Đã lên lịch nhưng chưa đến thời gian chạy."
        />
        <MetricCard
          icon={BadgePercent}
          label="Hết lượt"
          value={String(exhaustedCount)}
          hint="Đã chạm giới hạn dùng và cần mở rộng hoặc làm mới."
        />
      </div>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardContent className="grid gap-3 p-5 md:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="absolute -translate-y-1/2 pointer-events-none left-3 top-1/2 size-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm theo mã, tên chương trình hoặc mô tả"
              aria-label="Tìm kiếm khuyến mãi"
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="active">Đang bật</SelectItem>
              <SelectItem value="inactive">Tạm ngưng</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Danh sách khuyến mãi</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {promotionsQuery.isError ? (
            <StatePanel tone="danger" message={getApiErrorMessage(promotionsQuery.error)} />
          ) : filteredPromotions.length === 0 ? (
            <EmptyState
              icon={Percent}
              title={deferredSearch ? "Không tìm thấy khuyến mãi" : "Chưa có khuyến mãi"}
              description={
                deferredSearch
                  ? "Thử thay đổi từ khóa để mở rộng kết quả."
                  : "Tạo mã giảm giá đầu tiên để demo luồng promotion tại POS."
              }
              action={
                deferredSearch ? (
                  <Button variant="outline" onClick={() => setSearch("")}>
                    Xóa tìm kiếm
                  </Button>
                ) : (
                  <Button onClick={openCreateDialog} disabled={!canCreatePromotions}>
                    <Plus className="mr-2 size-4" />
                    Tạo mã khuyến mãi
                  </Button>
                )
              }
            />
          ) : (
            <div className="overflow-hidden border rounded-2xl border-border/70">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã / chương trình</TableHead>
                    <TableHead>Giá trị</TableHead>
                    <TableHead>Điều kiện</TableHead>
                    <TableHead>Lượt dùng</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPromotions.map((promotion) => {
                    const status = resolvePromotionStatus(promotion);
                    return (
                      <TableRow key={promotion.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="font-medium">{promotion.code}</p>
                            <p className="text-sm text-muted-foreground">{promotion.name}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1 text-sm">
                            <p className="font-medium">{formatPromotionValue(promotion)}</p>
                            <p className="text-muted-foreground">
                              {promotion.maxDiscountAmount != null
                                ? `Tối đa ${formatCurrency(promotion.maxDiscountAmount)}`
                                : "Không giới hạn trần giảm"}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1 text-sm text-muted-foreground">
                            <p>Đơn từ {formatCurrency(promotion.minOrderSubtotal)}</p>
                            <p>{formatPromotionWindow(promotion)}</p>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">
                          {promotion.usedCount}/{promotion.usageLimit ?? "∞"}
                        </TableCell>
                        <TableCell>
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${statusPillClass(status.tone)}`}
                          >
                            {status.label}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Sửa khuyến mãi"
                              onClick={() => openEditDialog(promotion)}
                              disabled={!canEditPromotions}
                            >
                              <Edit3 className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              title="Xóa khuyến mãi"
                              onClick={() => setDeletingPromotion(promotion)}
                              disabled={!canDeletePromotions}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setFieldErrors({});
          }
        }}
      >
        <SafeDialogContent
          isDirty={isPromotionFormDirty}
          className="max-h-[92vh] overflow-y-auto sm:max-w-3xl"
        >
          <DialogHeader>
            <DialogTitle>{editingPromotion ? "Sửa khuyến mãi" : "Tạo khuyến mãi"}</DialogTitle>
            <DialogDescription>
              Thiết lập mã giảm giá dùng cho POS nội bộ, với điều kiện giá trị đơn, thời gian áp dụng và giới hạn lượt dùng.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="promotion-code">Mã khuyến mãi</Label>
                <Input
                  id="promotion-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                  placeholder="WELCOME10"
                  required
                />
                {fieldErrors.code ? <p className="text-xs text-destructive">{fieldErrors.code}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="promotion-name">Tên chương trình</Label>
                <Input
                  id="promotion-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Giảm giá khai trương"
                  required
                />
                {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="promotion-description">Mô tả</Label>
                <Textarea
                  id="promotion-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Ghi chú phạm vi áp dụng hoặc mục đích chiến dịch"
                />
              </div>
              <div className="space-y-2">
                <Label>Loại giảm giá</Label>
                <Select
                  value={discountType}
                  onValueChange={(value) => setDiscountType(value as "percentage" | "fixed")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Theo phần trăm</SelectItem>
                    <SelectItem value="fixed">Theo số tiền</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="promotion-value">
                  {discountType === "percentage" ? "Phần trăm giảm" : "Số tiền giảm"}
                </Label>
                <Input
                  id="promotion-value"
                  type="number"
                  min={0}
                  value={discountValue}
                  onChange={(event) => setDiscountValue(event.target.value)}
                />
                {fieldErrors.discountValue ? (
                  <p className="text-xs text-destructive">{fieldErrors.discountValue}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="promotion-min-order">Đơn tối thiểu</Label>
                <CurrencyInput
                  id="promotion-min-order"
                  min={0}
                  value={minOrderSubtotal === "" ? "" : Number(minOrderSubtotal)}
                  onChange={(v) => setMinOrderSubtotal(v === undefined ? "" : String(v))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="promotion-max-discount">Giảm tối đa</Label>
                <CurrencyInput
                  id="promotion-max-discount"
                  min={0}
                  value={maxDiscountAmount === "" ? "" : Number(maxDiscountAmount)}
                  onChange={(v) => setMaxDiscountAmount(v === undefined ? "" : String(v))}
                  placeholder="Bỏ trống nếu không giới hạn"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="promotion-start">Bắt đầu</Label>
                <Input
                  id="promotion-start"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(event) => setStartsAt(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="promotion-end">Kết thúc</Label>
                <Input
                  id="promotion-end"
                  type="datetime-local"
                  value={endsAt}
                  onChange={(event) => setEndsAt(event.target.value)}
                />
                {fieldErrors.startsAt ? <p className="text-xs text-destructive">{fieldErrors.startsAt}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="promotion-usage-limit">Giới hạn lượt dùng</Label>
                <IntegerInput
                  id="promotion-usage-limit"
                  min={1}
                  value={usageLimit === "" ? "" : Number(usageLimit)}
                  onChange={(v) => setUsageLimit(v === undefined ? "" : String(v))}
                  placeholder="Bỏ trống nếu không giới hạn"
                />
              </div>
              <div className="flex items-center gap-3 px-4 py-3 border rounded-2xl border-border/70">
                <input
                  id="promotion-active"
                  type="checkbox"
                  checked={isActive}
                  onChange={(event) => setIsActive(event.target.checked)}
                  className="rounded size-4 border-border"
                />
                <Label htmlFor="promotion-active" className="cursor-pointer">
                  Bật mã khuyến mãi ngay sau khi lưu
                </Label>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Huỷ
              </Button>
              <Button
                type="submit"
                disabled={
                  createMutation.isPending ||
                  updateMutation.isPending ||
                  (editingPromotion ? !canEditPromotions : !canCreatePromotions)
                }
              >
                {createMutation.isPending || updateMutation.isPending ? "Đang lưu..." : "Lưu khuyến mãi"}
              </Button>
            </DialogFooter>
          </form>
        </SafeDialogContent>
      </Dialog>

      <Dialog open={Boolean(deletingPromotion)} onOpenChange={(open) => !open && setDeletingPromotion(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xóa khuyến mãi</DialogTitle>
            <DialogDescription>
              Xóa "{deletingPromotion?.code}" khỏi danh sách khuyến mãi. Dữ liệu đơn cũ vẫn giữ nguyên số tiền đã giảm trên từng đơn.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingPromotion(null)}>
              Huỷ
            </Button>
            <Button
              variant="destructive"
              onClick={() => deletingPromotion && deleteMutation.mutate(deletingPromotion.id)}
              disabled={deleteMutation.isPending || !canDeletePromotions}
            >
              {deleteMutation.isPending ? "Đang xóa..." : "Xóa khuyến mãi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Tag;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold tracking-tight">{value}</p>
          </div>
          <div className="p-3 border rounded-2xl border-border/70 bg-muted/20">
            <Icon className="size-5 text-muted-foreground" />
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
