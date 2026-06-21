import { useDeferredValue, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ContactRound,
  Download,
  Edit3,
  Eye,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  UsersRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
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
  createCustomer,
  deleteCustomer,
  getApiErrorMessage,
  listCustomers,
  type Customer,
  updateCustomer,
} from "@/lib/api-client";
import { buildExportFilename, exportToCsv } from "@/lib/export-csv";
import { loyaltyEnabled } from "@/lib/feature-flags";
import { customerFormSchema } from "@/lib/form-schemas";

function getFieldErrors(error: { issues: Array<{ path: PropertyKey[]; message: string }> }) {
  const nextErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !nextErrors[key]) {
      nextErrors[key] = issue.message;
    }
  }
  return nextErrors;
}

export default function CustomersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewCustomers = can("customer", "view");
  const canCreateCustomers = can("customer", "create");
  const canEditCustomers = can("customer", "update");
  const canDeleteCustomers = can("customer", "delete");

  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const deferredSearch = useDeferredValue(search);

  const [name, setName] = useState("");
  const [customerCode, setCustomerCode] = useState("");
  const [customerType, setCustomerType] = useState<"retail" | "wholesale" | "distributor" | "company">("retail");
  const [status, setStatus] = useState<"active" | "blocked" | "archived">("active");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [taxCode, setTaxCode] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [sourceChannel, setSourceChannel] = useState("");
  const [preferredPaymentMethod, setPreferredPaymentMethod] = useState("");
  const [paymentTermsDays, setPaymentTermsDays] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [currentDebt, setCurrentDebt] = useState("");
  const [loyaltyTier, setLoyaltyTier] = useState("");
  const [loyaltyPoints, setLoyaltyPoints] = useState("");
  const [initialSnapshot, setInitialSnapshot] = useState<string>("");

  const [prevSearch, setPrevSearch] = useState("");
  if (deferredSearch !== prevSearch) {
    setPage(1);
    setPrevSearch(deferredSearch);
  }

  const customersQuery = useQuery({
    queryKey: ["customers", context?.organizationId, page, limit, deferredSearch],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listCustomers(context, {
        page,
        limit,
        search: deferredSearch || undefined,
      });
    },
    enabled: Boolean(context && canViewCustomers),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return createCustomer(context, {
        name: name.trim(),
        customerCode: customerCode.trim() || undefined,
        customerType,
        status,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        notes: notes.trim() || undefined,
        companyName: companyName.trim() || undefined,
        taxCode: taxCode.trim() || undefined,
        contactPerson: contactPerson.trim() || undefined,
        avatarUrl: avatarUrl.trim() || undefined,
        sourceChannel: sourceChannel.trim() || undefined,
        preferredPaymentMethod: preferredPaymentMethod.trim() || undefined,
        paymentTermsDays: paymentTermsDays ? Number(paymentTermsDays) : undefined,
        creditLimit: creditLimit ? Number(creditLimit) : undefined,
        currentDebt: currentDebt ? Number(currentDebt) : undefined,
      });
    },
    onSuccess: async () => {
      showSuccess("Đã tạo khách hàng");
      setIsDialogOpen(false);
      setFieldErrors({});
      await queryClient.invalidateQueries({ queryKey: ["customers", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!context || !editingCustomer) {
        throw new Error("Missing workspace context");
      }
      return updateCustomer(context, editingCustomer.id, {
        name: name.trim(),
        customerCode: customerCode.trim() || null,
        customerType,
        status,
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        notes: notes.trim() || null,
        companyName: companyName.trim() || null,
        taxCode: taxCode.trim() || null,
        contactPerson: contactPerson.trim() || null,
        avatarUrl: avatarUrl.trim() || null,
        sourceChannel: sourceChannel.trim() || null,
        preferredPaymentMethod: preferredPaymentMethod.trim() || null,
        paymentTermsDays: paymentTermsDays ? Number(paymentTermsDays) : null,
        creditLimit: creditLimit ? Number(creditLimit) : null,
        currentDebt: currentDebt ? Number(currentDebt) : null,
      });
    },
    onSuccess: async () => {
      showSuccess("Đã cập nhật khách hàng");
      setIsDialogOpen(false);
      setFieldErrors({});
      await queryClient.invalidateQueries({ queryKey: ["customers", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (customerId: string) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return deleteCustomer(context, customerId);
    },
    onSuccess: async () => {
      showSuccess("Đã xóa khách hàng");
      setDeletingCustomer(null);
      await queryClient.invalidateQueries({ queryKey: ["customers", context?.organizationId] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const customers = useMemo(
    () => customersQuery.data?.data ?? [],
    [customersQuery.data?.data]
  );
  const pagination = customersQuery.data?.pagination;
  const customersWithPhone = useMemo(
    () => customers.filter((customer) => Boolean(customer.phone)).length,
    [customers],
  );
  const customersWithEmail = useMemo(
    () => customers.filter((customer) => Boolean(customer.email)).length,
    [customers],
  );

  const resetForm = () => {
    setName("");
    setCustomerCode("");
    setCustomerType("retail");
    setStatus("active");
    setPhone("");
    setEmail("");
    setAddress("");
    setNotes("");
    setCompanyName("");
    setTaxCode("");
    setContactPerson("");
    setAvatarUrl("");
    setSourceChannel("");
    setPreferredPaymentMethod("");
    setPaymentTermsDays("");
    setCreditLimit("");
    setCurrentDebt("");
    setLoyaltyTier("");
    setLoyaltyPoints("");
    setFieldErrors({});
  };

  const openCreateDialog = () => {
    setEditingCustomer(null);
    resetForm();
    setInitialSnapshot(
      JSON.stringify({
        name: "",
        customerCode: "",
        customerType: "retail",
        status: "active",
        phone: "",
        email: "",
        address: "",
        notes: "",
        companyName: "",
        taxCode: "",
        contactPerson: "",
        avatarUrl: "",
        sourceChannel: "",
        preferredPaymentMethod: "",
        paymentTermsDays: "",
        creditLimit: "",
        currentDebt: "",
        loyaltyTier: "",
        loyaltyPoints: "",
      }),
    );
    setIsDialogOpen(true);
  };

  const openEditDialog = (customer: Customer) => {
    setEditingCustomer(customer);
    setName(customer.name);
    setCustomerCode(customer.customerCode ?? "");
    setCustomerType(customer.customerType);
    setStatus(customer.status);
    setPhone(customer.phone ?? "");
    setEmail(customer.email ?? "");
    setAddress(customer.address ?? "");
    setNotes(customer.notes ?? "");
    setCompanyName(customer.companyName ?? "");
    setTaxCode(customer.taxCode ?? "");
    setContactPerson(customer.contactPerson ?? "");
    setAvatarUrl(customer.avatarUrl ?? "");
    setSourceChannel(customer.sourceChannel ?? "");
    setPreferredPaymentMethod(customer.preferredPaymentMethod ?? "");
    setPaymentTermsDays(
      customer.paymentTermsDays != null ? `${customer.paymentTermsDays}` : ""
    );
    setCreditLimit(customer.creditLimit ? `${customer.creditLimit}` : "");
    setCurrentDebt(customer.currentDebt ? `${customer.currentDebt}` : "");
    setLoyaltyTier(customer.loyaltyTier ?? "");
    setLoyaltyPoints(customer.loyaltyPoints ? `${customer.loyaltyPoints}` : "");
    setFieldErrors({});
    setInitialSnapshot(
      JSON.stringify({
        name: customer.name,
        customerCode: customer.customerCode ?? "",
        customerType: customer.customerType,
        status: customer.status,
        phone: customer.phone ?? "",
        email: customer.email ?? "",
        address: customer.address ?? "",
        notes: customer.notes ?? "",
        companyName: customer.companyName ?? "",
        taxCode: customer.taxCode ?? "",
        contactPerson: customer.contactPerson ?? "",
        avatarUrl: customer.avatarUrl ?? "",
        sourceChannel: customer.sourceChannel ?? "",
        preferredPaymentMethod: customer.preferredPaymentMethod ?? "",
        paymentTermsDays:
          customer.paymentTermsDays != null ? `${customer.paymentTermsDays}` : "",
        creditLimit: customer.creditLimit ? `${customer.creditLimit}` : "",
        currentDebt: customer.currentDebt ? `${customer.currentDebt}` : "",
        loyaltyTier: customer.loyaltyTier ?? "",
        loyaltyPoints: customer.loyaltyPoints ? `${customer.loyaltyPoints}` : "",
      }),
    );
    setIsDialogOpen(true);
  };

  const currentCustomerSnapshot = JSON.stringify({
    name,
    customerCode,
    customerType,
    status,
    phone,
    email,
    address,
    notes,
    companyName,
    taxCode,
    contactPerson,
    avatarUrl,
    sourceChannel,
    preferredPaymentMethod,
    paymentTermsDays,
    creditLimit,
    currentDebt,
    loyaltyTier,
    loyaltyPoints,
  });
  const isCustomerFormDirty =
    isDialogOpen &&
    initialSnapshot !== "" &&
    currentCustomerSnapshot !== initialSnapshot;
  useUnsavedChangesWarning(isCustomerFormDirty);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsed = customerFormSchema.safeParse({
      name,
      customerCode,
      customerType,
      status,
      phone,
      email,
      address,
      notes,
      companyName,
      taxCode,
      contactPerson,
      avatarUrl,
      sourceChannel,
      preferredPaymentMethod,
      paymentTermsDays: paymentTermsDays ? Number(paymentTermsDays) : null,
      creditLimit: creditLimit ? Number(creditLimit) : null,
      currentDebt: currentDebt ? Number(currentDebt) : null,
    });

    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});

    if (editingCustomer) {
      updateMutation.mutate();
      return;
    }

    createMutation.mutate();
  };

  if (isPending || accessPending || customersQuery.isLoading) {
    return <PageSkeleton variant="list" />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi quản lý khách hàng."
        className="mt-4"
      />
    );
  }

  if (!canViewCustomers) {
    return (
      <StatePanel
        tone="danger"
        title="Không có quyền xem khách hàng"
        message="Vai trò hiện tại chưa được cấp quyền xem khách hàng."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Bán hàng"
        title="Quản lý khách hàng"
        description="Quản lý thông tin liên hệ để lịch sử đơn hàng, thông tin giao hàng và dữ liệu khách hàng luôn chính xác."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (customers.length === 0) {
                  showInfo("Chưa có khách hàng nào để xuất");
                  return;
                }
                exportToCsv(buildExportFilename("customers"), customers, [
                  { header: "Mã KH", value: (c) => c.customerCode ?? "" },
                  { header: "Tên khách hàng", value: (c) => c.name },
                  { header: "Loại", value: (c) => c.customerType ?? "" },
                  { header: "Trạng thái", value: (c) => c.status ?? "" },
                  { header: "Điện thoại", value: (c) => c.phone ?? "" },
                  { header: "Email", value: (c) => c.email ?? "" },
                  { header: "Địa chỉ", value: (c) => c.address ?? "" },
                  { header: "Công ty", value: (c) => c.companyName ?? "" },
                  { header: "Mã số thuế", value: (c) => c.taxCode ?? "" },
                  ...(loyaltyEnabled
                    ? [
                        { header: "Hạng thành viên", value: (c: Customer) => c.loyaltyTier ?? "" },
                        { header: "Điểm tích lũy", value: (c: Customer) => c.loyaltyPoints ?? 0 },
                      ]
                    : []),
                  { header: "Công nợ", value: (c) => c.currentDebt ?? 0, format: "currency" },
                  { header: "Hạn mức", value: (c) => c.creditLimit ?? 0, format: "currency" },
                  { header: "Ngày tạo", value: (c) => c.createdAt, format: "datetime" },
                  { header: "Mua gần nhất", value: (c) => c.lastPurchasedAt, format: "datetime" },
                ]);
                showSuccess(`Đã xuất ${customers.length} khách hàng`);
              }}
            >
              <Download className="mr-2 size-4" />
              Xuất Excel
            </Button>
            <Button onClick={openCreateDialog} disabled={!canCreateCustomers}>
              <Plus className="mr-2 size-4" />
              Thêm khách hàng
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          icon={UsersRound}
          label="Tổng khách hàng"
          value={String(pagination?.total ?? customers.length)}
          hint="Danh bạ khả dụng cho bán hàng và giao hàng"
        />
        <MetricCard
          icon={Phone}
          label="Có SĐT"
          value={String(customersWithPhone)}
          hint="Sẵn sàng phối hợp giao hàng"
        />
        <MetricCard
          icon={Mail}
          label="Có email"
          value={String(customersWithEmail)}
          hint="Có thể nhận hóa đơn và chăm sóc sau bán"
        />
      </div>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardContent className="p-5">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_200px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm theo tên, SĐT, email hoặc địa chỉ"
                aria-label="Tìm kiếm khách hàng"
                className="pl-9"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
        <CardHeader>
          <CardTitle className="text-base">Danh sách khách hàng</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {customersQuery.isError ? (
            <StatePanel tone="danger" message={getApiErrorMessage(customersQuery.error)} />
          ) : customers.length === 0 ? (
            <EmptyState
              icon={ContactRound}
              title={deferredSearch ? "Không tìm thấy khách hàng" : "Chưa có khách hàng"}
              description={
                deferredSearch
                  ? "Thử mở rộng từ khóa tìm kiếm hoặc xóa bộ lọc để hiển thị toàn bộ danh sách."
                  : "Tạo khách hàng đầu tiên để đơn hàng POS, phân công và lịch sử đơn hàng được đầy đủ."
              }
              action={
                deferredSearch ? (
                  <Button variant="outline" onClick={() => setSearch("")}>
                    Xóa tìm kiếm
                  </Button>
                ) : (
                  <Button onClick={openCreateDialog} disabled={!canCreateCustomers}>
                    <Plus className="mr-2 size-4" />
                    Tạo khách hàng
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div className="overflow-hidden rounded-2xl border border-border/70">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Khách hàng</TableHead>
                      <TableHead>SĐT</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Địa chỉ</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customers.map((customer) => (
                      <TableRow key={customer.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="font-medium">{customer.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {customer.customerCode ? `${customer.customerCode} • ` : ""}
                              {customer.companyName || customer.notes || "Không có ghi chú"}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>{customer.phone ?? "-"}</TableCell>
                        <TableCell>{customer.email ?? "-"}</TableCell>
                        <TableCell className="max-w-[240px] truncate" title={customer.address ?? "-"}>
                          {customer.address ?? "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Chi tiết khách hàng"
                              onClick={() => navigate(`/customers/${customer.id}`)}
                            >
                              <Eye className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Sửa khách hàng"
                              onClick={() => openEditDialog(customer)}
                              disabled={!canEditCustomers}
                            >
                              <Edit3 className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              title="Xóa khách hàng"
                              onClick={() => setDeletingCustomer(customer)}
                              disabled={!canDeleteCustomers}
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

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Hiển thị {customers.length} / {pagination?.total ?? customers.length} khách hàng
                </p>

                <div className="flex items-center gap-2">
                  <Label htmlFor="customer-limit" className="text-xs text-muted-foreground">
                    Hàng
                  </Label>
                  <Select
                    value={String(limit)}
                    onValueChange={(value) => {
                      setLimit(Number.parseInt(value, 10));
                      setPage(1);
                    }}
                  >
                    <SelectTrigger id="customer-limit" className="w-[84px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  >
                    Trước
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Trang {pagination?.page ?? page} / {pagination?.totalPages ?? 1}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= (pagination?.totalPages ?? 1)}
                    onClick={() => setPage((prev) => prev + 1)}
                  >
                    Tiếp
                  </Button>
                </div>
              </div>
            </>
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
          isDirty={isCustomerFormDirty}
          className="max-h-[92vh] overflow-y-auto sm:max-w-2xl"
        >
          <DialogHeader>
            <DialogTitle>{editingCustomer ? "Sửa khách hàng" : "Tạo khách hàng"}</DialogTitle>
            <DialogDescription>
              Giữ thông tin liên hệ có cấu trúc để lịch sử đơn hàng, phân công và giao hàng luôn chính xác.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="customer-code">Mã khách hàng</Label>
                <Input
                  id="customer-code"
                  value={customerCode}
                  onChange={(event) => setCustomerCode(event.target.value)}
                  placeholder="Mã khách hàng nội bộ"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-avatar-url">URL ảnh đại diện</Label>
                <Input
                  id="customer-avatar-url"
                  value={avatarUrl}
                  onChange={(event) => setAvatarUrl(event.target.value)}
                  placeholder="https://example.com/customer.png"
                />
                {fieldErrors.avatarUrl ? <p className="text-xs text-destructive">{fieldErrors.avatarUrl}</p> : null}
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="customer-name">Tên khách hàng</Label>
                <Input
                  id="customer-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  placeholder="Nhập tên khách hàng hoặc doanh nghiệp"
                />
                {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-type">Loại khách</Label>
                <Select value={customerType} onValueChange={(value) => setCustomerType(value as typeof customerType)}>
                  <SelectTrigger id="customer-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="retail">Bán lẻ</SelectItem>
                    <SelectItem value="wholesale">Bán sỉ</SelectItem>
                    <SelectItem value="distributor">Nhà phân phối</SelectItem>
                    <SelectItem value="company">Doanh nghiệp</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-status">Trạng thái</Label>
                <Select value={status} onValueChange={(value) => setStatus(value as typeof status)}>
                  <SelectTrigger id="customer-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Hoạt động</SelectItem>
                    <SelectItem value="blocked">Đã chặn</SelectItem>
                    <SelectItem value="archived">Đã lưu trữ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-phone">Số điện thoại</Label>
                <Input
                  id="customer-phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="Số điện thoại liên hệ chính"
                />
                {fieldErrors.phone ? <p className="text-xs text-destructive">{fieldErrors.phone}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-email">Email</Label>
                <Input
                  id="customer-email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Email liên hệ chính"
                />
                {fieldErrors.email ? <p className="text-xs text-destructive">{fieldErrors.email}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-company-name">Tên công ty</Label>
                <Input
                  id="customer-company-name"
                  value={companyName}
                  onChange={(event) => setCompanyName(event.target.value)}
                  placeholder="Tên công ty (không bắt buộc)"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-contact-person">Người liên hệ</Label>
                <Input
                  id="customer-contact-person"
                  value={contactPerson}
                  onChange={(event) => setContactPerson(event.target.value)}
                  placeholder="Người mua hàng hoặc liên hệ chính"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-tax-code">Mã số thuế</Label>
                <Input
                  id="customer-tax-code"
                  value={taxCode}
                  onChange={(event) => setTaxCode(event.target.value)}
                  placeholder="Mã số thuế doanh nghiệp"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-source-channel">Kênh nguồn</Label>
                <Input
                  id="customer-source-channel"
                  value={sourceChannel}
                  onChange={(event) => setSourceChannel(event.target.value)}
                  placeholder="Tại cửa hàng, Facebook, giới thiệu..."
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="customer-address">Địa chỉ</Label>
                <Input
                  id="customer-address"
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  placeholder="Địa chỉ thanh toán hoặc giao hàng"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-payment-method">Phương thức thanh toán ưa thích</Label>
                <Input
                  id="customer-payment-method"
                  value={preferredPaymentMethod}
                  onChange={(event) => setPreferredPaymentMethod(event.target.value)}
                  placeholder="Tiền mặt, chuyển khoản, thẻ..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-payment-terms">Thời hạn thanh toán (ngày)</Label>
                <IntegerInput
                  id="customer-payment-terms"
                  min={0}
                  value={paymentTermsDays === "" ? "" : Number(paymentTermsDays)}
                  onChange={(v) => setPaymentTermsDays(v === undefined ? "" : String(v))}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-credit-limit">Hạn mức công nợ</Label>
                <CurrencyInput
                  id="customer-credit-limit"
                  min={0}
                  value={creditLimit === "" ? "" : Number(creditLimit)}
                  onChange={(v) => setCreditLimit(v === undefined ? "" : String(v))}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-current-debt">Công nợ hiện tại</Label>
                <CurrencyInput
                  id="customer-current-debt"
                  min={0}
                  value={currentDebt === "" ? "" : Number(currentDebt)}
                  onChange={(v) => setCurrentDebt(v === undefined ? "" : String(v))}
                  placeholder="0"
                />
              </div>
              {loyaltyEnabled ? (
                <div className="space-y-2">
                  <Label htmlFor="customer-loyalty-tier">Hạng thành viên</Label>
                  <Input
                    id="customer-loyalty-tier"
                    value={loyaltyTier}
                    readOnly
                    placeholder="Tự động cập nhật"
                    className="bg-muted/40"
                  />
                  <p className="text-xs text-muted-foreground">
                    Tự động cập nhật từ tổng giá trị các đơn hàng đã thanh toán.
                  </p>
                </div>
              ) : null}
              {loyaltyEnabled ? (
                <div className="space-y-2">
                  <Label htmlFor="customer-loyalty-points">Điểm tích lũy</Label>
                  <IntegerInput
                    id="customer-loyalty-points"
                    min={0}
                    value={loyaltyPoints === "" ? "" : Number(loyaltyPoints)}
                    onChange={() => {}}
                    readOnly
                    placeholder="0"
                    className="bg-muted/40"
                  />
                  <p className="text-xs text-muted-foreground">
                    1 điểm cho mỗi 10.000 VND doanh thu hợp lệ của khách hàng.
                  </p>
                </div>
              ) : null}
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="customer-notes">Ghi chú nội bộ</Label>
                <Textarea
                  id="customer-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Ghi chú bán hàng, sở thích hoặc lưu ý giao hàng"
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
                  (editingCustomer ? !canEditCustomers : !canCreateCustomers)
                }
              >
                {createMutation.isPending || updateMutation.isPending ? "Đang lưu..." : "Lưu khách hàng"}
              </Button>
            </DialogFooter>
          </form>
        </SafeDialogContent>
      </Dialog>

      <Dialog open={Boolean(deletingCustomer)} onOpenChange={(open) => !open && setDeletingCustomer(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xóa khách hàng</DialogTitle>
            <DialogDescription>
              Xóa "{deletingCustomer?.name}" khỏi danh sách khách hàng. Các đơn hàng trước đó vẫn được lưu giữ để báo cáo và truy xuất.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingCustomer(null)}>
              Huỷ
            </Button>
            <Button
              variant="destructive"
              onClick={() => deletingCustomer && deleteMutation.mutate(deletingCustomer.id)}
              disabled={deleteMutation.isPending || !canDeleteCustomers}
            >
              {deleteMutation.isPending ? "Đang xóa..." : "Xóa khách hàng"}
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
  icon: typeof UsersRound;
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
