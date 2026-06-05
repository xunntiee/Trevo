import { useDeferredValue, useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Edit3, Eye, Plus, Search, Store, Trash2, Truck } from "lucide-react";
import { z } from "zod";
import { showError, showSuccess, showInfo } from "@/lib/toast-helpers";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Badge } from "@/components/ui/badge";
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
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { PageSkeleton } from "@/components/page-skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createSupplier,
  deleteSupplier,
  getSupplierById,
  getApiErrorMessage,
  listSuppliers,
  type Supplier,
  type SupplierDetail,
  updateSupplier,
} from "@/lib/api-client";
import { buildExportFilename, exportToCsv } from "@/lib/export-csv";
import { formatCurrency, formatDateTime } from "@/lib/order-ui";

const supplierFormSchema = z.object({
  code: z.string().trim().optional(),
  name: z.string().trim().min(2, "Tên nhà cung cấp phải có ít nhất 2 ký tự."),
  contactPerson: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || z.string().email().safeParse(value).success, {
      message: "Email không hợp lệ.",
    }),
  address: z.string().trim().optional(),
  notes: z.string().trim().optional(),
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

const SuppliersSkeleton = () => <PageSkeleton variant="list" />;

function SupplierDetailSkeleton() {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardHeader>
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-4 w-80" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={`supplier-detail-metric-${index}`} className="h-28 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <Skeleton className="h-[320px] rounded-2xl" />
          <Skeleton className="h-[320px] rounded-2xl" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function SuppliersPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewSuppliers = can("product", "view");
  const canCreateSuppliers = can("product", "create");
  const canEditSuppliers = can("product", "update");
  const canDeleteSuppliers = can("product", "delete");

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [deletingSupplier, setDeletingSupplier] = useState<Supplier | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [initialSnapshot, setInitialSnapshot] = useState<string>("");

  const suppliersQuery = useQuery({
    queryKey: ["suppliers", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listSuppliers(context);
    },
    enabled: Boolean(context && canViewSuppliers),
  });

  const supplierDetailQuery = useQuery({
    queryKey: ["supplier-detail", context?.organizationId, selectedSupplierId],
    queryFn: async () => {
      if (!context || !selectedSupplierId) {
        throw new Error("Missing supplier detail context");
      }
      return getSupplierById(context, selectedSupplierId);
    },
    enabled: Boolean(context && canViewSuppliers && selectedSupplierId),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return createSupplier(context, {
        code: code.trim() || null,
        name: name.trim(),
        contactPerson: contactPerson.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        notes: notes.trim() || null,
      });
    },
    onSuccess: async () => {
      showSuccess("Đã tạo nhà cung cấp");
      setIsDialogOpen(false);
      setFieldErrors({});
      await queryClient.invalidateQueries({ queryKey: ["suppliers", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!context || !editingSupplier) {
        throw new Error("Missing workspace context");
      }
      return updateSupplier(context, editingSupplier.id, {
        code: code.trim() || null,
        name: name.trim(),
        contactPerson: contactPerson.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        notes: notes.trim() || null,
      });
    },
    onSuccess: async () => {
      showSuccess("Đã cập nhật nhà cung cấp");
      setIsDialogOpen(false);
      setFieldErrors({});
      await queryClient.invalidateQueries({ queryKey: ["suppliers", context?.organizationId] });
      if (editingSupplier) {
        await queryClient.invalidateQueries({
          queryKey: ["supplier-detail", context?.organizationId, editingSupplier.id],
        });
      }
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (supplierId: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return deleteSupplier(context, supplierId);
    },
    onSuccess: async () => {
      showSuccess("Đã xoá nhà cung cấp");
      if (deletingSupplier && deletingSupplier.id === selectedSupplierId) {
        setSelectedSupplierId(null);
      }
      setDeletingSupplier(null);
      await queryClient.invalidateQueries({ queryKey: ["suppliers", context?.organizationId] });
      await queryClient.invalidateQueries({ queryKey: ["products", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const suppliers = suppliersQuery.data ?? [];
  const filteredSuppliers = useMemo(() => {
    const normalized = deferredSearch.trim().toLowerCase();
    if (!normalized) {
      return suppliers;
    }

    return suppliers.filter((supplier) =>
      [supplier.code, supplier.name, supplier.contactPerson, supplier.phone, supplier.email]
        .filter((value): value is string => typeof value === "string" && value.length > 0)
        .some((value) => value.toLowerCase().includes(normalized))
    );
  }, [deferredSearch, suppliers]);
  const selectedSupplier = useMemo(
    () => suppliers.find((supplier) => supplier.id === selectedSupplierId) ?? null,
    [selectedSupplierId, suppliers]
  );

  const suppliersWithPhone = useMemo(
    () => suppliers.filter((supplier) => Boolean(supplier.phone)).length,
    [suppliers]
  );
  const linkedSuppliers = useMemo(
    () => suppliers.filter((supplier) => supplier.activeProductCount > 0).length,
    [suppliers]
  );

  useEffect(() => {
    if (
      selectedSupplierId &&
      suppliers.length > 0 &&
      !suppliers.some((supplier) => supplier.id === selectedSupplierId)
    ) {
      setSelectedSupplierId(null);
    }
  }, [selectedSupplierId, suppliers]);

  useEffect(() => {
    if (!isDialogOpen) {
      setFieldErrors({});
    }
  }, [isDialogOpen]);

  function resetForm() {
    setCode("");
    setName("");
    setContactPerson("");
    setPhone("");
    setEmail("");
    setAddress("");
    setNotes("");
    setFieldErrors({});
  }

  function openCreateDialog() {
    setEditingSupplier(null);
    resetForm();
    setInitialSnapshot(
      JSON.stringify({
        code: "",
        name: "",
        contactPerson: "",
        phone: "",
        email: "",
        address: "",
        notes: "",
      }),
    );
    setIsDialogOpen(true);
  }

  function openEditDialog(supplier: Supplier) {
    setEditingSupplier(supplier);
    setCode(supplier.code ?? "");
    setName(supplier.name);
    setContactPerson(supplier.contactPerson ?? "");
    setPhone(supplier.phone ?? "");
    setEmail(supplier.email ?? "");
    setAddress(supplier.address ?? "");
    setNotes(supplier.notes ?? "");
    setFieldErrors({});
    setInitialSnapshot(
      JSON.stringify({
        code: supplier.code ?? "",
        name: supplier.name,
        contactPerson: supplier.contactPerson ?? "",
        phone: supplier.phone ?? "",
        email: supplier.email ?? "",
        address: supplier.address ?? "",
        notes: supplier.notes ?? "",
      }),
    );
    setIsDialogOpen(true);
  }

  function openDetail(supplier: Supplier) {
    setSelectedSupplierId(supplier.id);
  }

  const currentSupplierSnapshot = JSON.stringify({
    code,
    name,
    contactPerson,
    phone,
    email,
    address,
    notes,
  });
  const isSupplierFormDirty =
    isDialogOpen &&
    initialSnapshot !== "" &&
    currentSupplierSnapshot !== initialSnapshot;
  useUnsavedChangesWarning(isSupplierFormDirty);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = supplierFormSchema.safeParse({
      code,
      name,
      contactPerson,
      phone,
      email,
      address,
      notes,
    });

    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});

    if (editingSupplier) {
      updateMutation.mutate();
      return;
    }

    createMutation.mutate();
  }

  if (isPending || accessPending || suppliersQuery.isLoading) {
    return <SuppliersSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi quản lý nhà cung cấp."
        className="mt-4"
      />
    );
  }

  if (!canViewSuppliers) {
    return (
      <StatePanel
        tone="danger"
        title="Không có quyền xem nhà cung cấp"
        message="Trang này đang dùng quyền sản phẩm để mở khóa nghiệp vụ nhà cung cấp."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Sản phẩm và kho"
        title="Nhà cung cấp"
        description="Quản lý đầu mối nhập hàng, liên hệ mua hàng và gắn supplier trực tiếp vào sản phẩm."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (filteredSuppliers.length === 0) {
                  showInfo("Chưa có nhà cung cấp nào để xuất");
                  return;
                }
                exportToCsv(buildExportFilename("suppliers"), filteredSuppliers, [
                  { header: "Mã NCC", value: (supplier) => supplier.code ?? "" },
                  { header: "Tên nhà cung cấp", value: (supplier) => supplier.name },
                  { header: "Người liên hệ", value: (supplier) => supplier.contactPerson ?? "" },
                  { header: "Số điện thoại", value: (supplier) => supplier.phone ?? "" },
                  { header: "Email", value: (supplier) => supplier.email ?? "" },
                  { header: "Địa chỉ", value: (supplier) => supplier.address ?? "" },
                  { header: "Sản phẩm đang gắn", value: (supplier) => supplier.activeProductCount },
                  { header: "Ghi chú", value: (supplier) => supplier.notes ?? "" },
                ]);
                showSuccess(`Đã xuất ${filteredSuppliers.length} nhà cung cấp`);
              }}
            >
              <Download className="mr-2 size-4" />
              Xuất Excel
            </Button>
            <Button onClick={openCreateDialog} disabled={!canCreateSuppliers}>
              <Plus className="mr-2 size-4" />
              Thêm nhà cung cấp
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          icon={Store}
          label="Tổng nhà cung cấp"
          value={String(suppliers.length)}
          hint="Danh sách nguồn hàng hiện có trong tổ chức"
        />
        <MetricCard
          icon={Truck}
          label="Đang có sản phẩm"
          value={String(linkedSuppliers)}
          hint="Nhà cung cấp đã được gắn vào ít nhất một sản phẩm"
        />
        <MetricCard
          icon={Search}
          label="Có số điện thoại"
          value={String(suppliersWithPhone)}
          hint="Sẵn sàng cho luồng liên hệ nhập hàng nhanh"
        />
      </div>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardContent className="p-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm theo tên, mã, người liên hệ, số điện thoại hoặc email"
              aria-label="Tìm kiếm nhà cung cấp"
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Danh sách nhà cung cấp</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {suppliersQuery.isError ? (
            <StatePanel tone="danger" message={getApiErrorMessage(suppliersQuery.error)} />
          ) : filteredSuppliers.length === 0 ? (
            <EmptyState
              icon={Store}
              title={deferredSearch ? "Không tìm thấy nhà cung cấp" : "Chưa có nhà cung cấp"}
              description={
                deferredSearch
                  ? "Thử thay đổi từ khóa tìm kiếm để mở rộng kết quả."
                  : "Thêm nhà cung cấp đầu tiên để quản lý nguồn hàng và gắn vào sản phẩm."
              }
              action={
                deferredSearch ? (
                  <Button variant="outline" onClick={() => setSearch("")}>
                    Xoá tìm kiếm
                  </Button>
                ) : (
                  <Button onClick={openCreateDialog} disabled={!canCreateSuppliers}>
                    <Plus className="mr-2 size-4" />
                    Thêm nhà cung cấp
                  </Button>
                )
              }
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border/70">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nhà cung cấp</TableHead>
                    <TableHead>Liên hệ</TableHead>
                    <TableHead>Địa chỉ</TableHead>
                    <TableHead className="text-right">Sản phẩm</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSuppliers.map((supplier) => (
                    <TableRow
                      key={supplier.id}
                      className={supplier.id === selectedSupplierId ? "bg-muted/30" : undefined}
                    >
                      <TableCell>
                        <div className="space-y-1">
                          <p className="font-medium">{supplier.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {supplier.code ? `${supplier.code} • ` : ""}
                            {supplier.contactPerson || "Chưa có người liên hệ"}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1 text-sm text-muted-foreground">
                          <p>{supplier.phone ?? "-"}</p>
                          <p>{supplier.email ?? "-"}</p>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[280px] truncate" title={supplier.address ?? "-"}>
                        {supplier.address ?? "-"}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {supplier.activeProductCount}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Chi tiết nhà cung cấp"
                            onClick={() => openDetail(supplier)}
                          >
                            <Eye className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Sửa nhà cung cấp"
                            onClick={() => openEditDialog(supplier)}
                            disabled={!canEditSuppliers}
                          >
                            <Edit3 className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            title="Xoá nhà cung cấp"
                            onClick={() => setDeletingSupplier(supplier)}
                            disabled={!canDeleteSuppliers}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedSupplierId ? (
        supplierDetailQuery.isLoading ? (
          <SupplierDetailSkeleton />
        ) : supplierDetailQuery.isError ? (
          <StatePanel
            tone="danger"
            title="Không tải được chi tiết nhà cung cấp"
            message={getApiErrorMessage(supplierDetailQuery.error)}
            action={
              <Button variant="outline" onClick={() => supplierDetailQuery.refetch()}>
                Thử lại
              </Button>
            }
          />
        ) : supplierDetailQuery.data ? (
          <SupplierDetailCard
            supplier={supplierDetailQuery.data}
            onClose={() => setSelectedSupplierId(null)}
            onEdit={() => openEditDialog(selectedSupplier ?? supplierDetailQuery.data)}
            canEdit={canEditSuppliers}
          />
        ) : null
      ) : null}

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
          isDirty={isSupplierFormDirty}
          className="max-h-[92vh] overflow-y-auto sm:max-w-2xl"
        >
          <DialogHeader>
            <DialogTitle>{editingSupplier ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp"}</DialogTitle>
            <DialogDescription>
              Quản lý nguồn hàng theo tổ chức để sản phẩm, nhập kho và báo cáo nguồn cung luôn nhất quán.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="supplier-code">Mã nhà cung cấp</Label>
                <Input
                  id="supplier-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="NCC-001"
                />
                {fieldErrors.code ? <p className="text-xs text-destructive">{fieldErrors.code}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="supplier-contact">Người liên hệ</Label>
                <Input
                  id="supplier-contact"
                  value={contactPerson}
                  onChange={(event) => setContactPerson(event.target.value)}
                  placeholder="Tên người phụ trách"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="supplier-name">Tên nhà cung cấp</Label>
                <Input
                  id="supplier-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Công ty hoặc đại lý cung ứng"
                  required
                />
                {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="supplier-phone">Số điện thoại</Label>
                <Input
                  id="supplier-phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="Số điện thoại liên hệ"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="supplier-email">Email</Label>
                <Input
                  id="supplier-email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="email@example.com"
                />
                {fieldErrors.email ? <p className="text-xs text-destructive">{fieldErrors.email}</p> : null}
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="supplier-address">Địa chỉ</Label>
                <Input
                  id="supplier-address"
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  placeholder="Địa chỉ giao dịch hoặc kho hàng"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="supplier-notes">Ghi chú</Label>
                <Textarea
                  id="supplier-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Điều khoản công nợ, lịch nhập hàng, thông tin ưu tiên..."
                />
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
                  (editingSupplier ? !canEditSuppliers : !canCreateSuppliers)
                }
              >
                {createMutation.isPending || updateMutation.isPending ? "Đang lưu..." : "Lưu nhà cung cấp"}
              </Button>
            </DialogFooter>
          </form>
        </SafeDialogContent>
      </Dialog>

      <Dialog open={Boolean(deletingSupplier)} onOpenChange={(open) => !open && setDeletingSupplier(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xoá nhà cung cấp</DialogTitle>
            <DialogDescription>
              Xoá "{deletingSupplier?.name}" khỏi danh sách nhà cung cấp. Trevo sẽ chặn thao tác này nếu nhà cung cấp còn sản phẩm đang hoạt động.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingSupplier(null)}>
              Huỷ
            </Button>
            <Button
              variant="destructive"
              onClick={() => deletingSupplier && deleteMutation.mutate(deletingSupplier.id)}
              disabled={deleteMutation.isPending || !canDeleteSuppliers}
            >
              {deleteMutation.isPending ? "Đang xoá..." : "Xoá nhà cung cấp"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SupplierDetailCard({
  supplier,
  onClose,
  onEdit,
  canEdit,
}: {
  supplier: SupplierDetail;
  onClose: () => void;
  onEdit: () => void;
  canEdit: boolean;
}) {
  return (
    <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
      <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-lg">{supplier.name}</CardTitle>
            {supplier.code ? <Badge variant="outline">{supplier.code}</Badge> : null}
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            {supplier.contactPerson || "Chưa có người liên hệ"} • {supplier.phone || "Chưa có số điện thoại"} •{" "}
            {supplier.email || "Chưa có email"}
          </p>
          <p className="text-sm leading-6 text-muted-foreground">
            {supplier.address || "Chưa có địa chỉ"} {supplier.notes ? `• ${supplier.notes}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={onClose}>
            Đóng chi tiết
          </Button>
          <Button onClick={onEdit} disabled={!canEdit}>
            <Edit3 className="mr-2 size-4" />
            Sửa nhà cung cấp
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-4">
          <DetailMetricCard
            label="Sản phẩm đang gắn"
            value={String(supplier.activeProductCount)}
            hint="Tổng số sản phẩm đang liên kết với nhà cung cấp này"
          />
          <DetailMetricCard
            label="Tồn kho hiện có"
            value={`${supplier.stockSummary.linkedInventoryUnits}`}
            hint="Tổng số lượng tồn của các sản phẩm thuộc nhà cung cấp"
          />
          <DetailMetricCard
            label="Đã nhập kho"
            value={`${supplier.stockSummary.stockInQuantity}`}
            hint={`${supplier.stockSummary.stockInCount} giao dịch nhập kho được ghi nhận`}
          />
          <DetailMetricCard
            label="Giá trị vốn tồn kho"
            value={formatCurrency(supplier.stockSummary.linkedInventoryCostValue)}
            hint={
              supplier.stockSummary.lastStockInAt
                ? `Lần nhập gần nhất ${formatDateTime(supplier.stockSummary.lastStockInAt)}`
                : "Chưa có giao dịch nhập kho nào"
            }
          />
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Sản phẩm đang gắn</CardTitle>
            </CardHeader>
            <CardContent>
              {supplier.linkedProducts.length === 0 ? (
                <EmptyState
                  icon={Store}
                  title="Chưa có sản phẩm liên kết"
                  description="Gắn supplier này vào sản phẩm để theo dõi nguồn hàng và luồng nhập kho."
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sản phẩm</TableHead>
                        <TableHead className="text-right">Tồn kho</TableHead>
                        <TableHead className="text-right">Giá vốn</TableHead>
                        <TableHead className="text-right">Giá bán</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {supplier.linkedProducts.map((product) => (
                        <TableRow key={product.id}>
                          <TableCell>
                            <div className="space-y-1">
                              <p className="font-medium">{product.name}</p>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <span>{product.sku || "Không có SKU"}</span>
                                <Badge variant={product.isActive ? "default" : "secondary"}>
                                  {product.isActive ? "Đang bán" : "Ngưng bán"}
                                </Badge>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-medium">{product.currentStock}</TableCell>
                          <TableCell className="text-right">{formatCurrency(product.costPrice)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(product.salePrice)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Lịch sử nhập kho gần đây</CardTitle>
            </CardHeader>
            <CardContent>
              {supplier.recentStockTransactions.length === 0 ? (
                <EmptyState
                  icon={Truck}
                  title="Chưa có lịch sử nhập kho"
                  description="Sau khi tạo giao dịch nhập kho với supplier này, Trevo sẽ hiển thị lịch sử tại đây."
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Thời gian</TableHead>
                        <TableHead>Sản phẩm</TableHead>
                        <TableHead className="text-right">Số lượng</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {supplier.recentStockTransactions.map((transaction) => (
                        <TableRow key={transaction.id}>
                          <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                            {formatDateTime(transaction.createdAt)}
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <p className="font-medium">{transaction.productName}</p>
                              <p className="text-xs text-muted-foreground">
                                {transaction.productSku || "Không có SKU"}
                                {transaction.notes ? ` • ${transaction.notes}` : ""}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            +{transaction.quantity}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </CardContent>
    </Card>
  );
}

function DetailMetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="border-border/70">
      <CardContent className="space-y-2 p-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        <p className="text-sm leading-6 text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Store;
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
          <div className="rounded-2xl border border-border/70 bg-muted/20 p-3">
            <Icon className="size-5 text-muted-foreground" />
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
