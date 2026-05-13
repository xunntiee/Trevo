import { type FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Boxes, PackageSearch, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useApiContext } from "@/hooks/use-api-context";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";
import {
  createStockTransaction,
  getApiErrorMessage,
  listProducts,
  listStockTransactions,
} from "@/lib/api-client";
import { formatDateTime } from "@/lib/order-ui";

function StockSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <Skeleton className="h-[460px] rounded-2xl" />
        <Skeleton className="h-[460px] rounded-2xl" />
      </div>
    </div>
  );
}

export default function StockPage() {
  const queryClient = useQueryClient();
  const { context, isPending } = useApiContext();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewStock = can("stock", "view") && can("product", "view");
  const canCreateStockTransactions = can("stock", "create");
  const [productId, setProductId] = useState("");
  const [type, setType] = useState<"in" | "out" | "adjustment">("in");
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");

  const productsQuery = useQuery({
    queryKey: ["products", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listProducts(context);
    },
    enabled: Boolean(context && canViewStock),
  });

  const transactionsQuery = useQuery({
    queryKey: ["stock-transactions", context?.organizationId],
    queryFn: async () => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return listStockTransactions(context);
    },
    enabled: Boolean(context && canViewStock),
  });

  const createMutation = useMutation({
    mutationFn: async (payload: {
      productId: string;
      type: "in" | "out" | "adjustment";
      quantity: number;
      notes?: string;
    }) => {
      if (!context) {
        throw new Error("Missing workspace context");
      }
      return createStockTransaction(context, payload);
    },
    onSuccess: async () => {
      toast.success("Đã tạo giao dịch kho");
      setQuantity("1");
      setNotes("");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["products", context?.organizationId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["stock-transactions", context?.organizationId],
        }),
      ]);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const productNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const product of productsQuery.data ?? []) {
      map.set(product.id, product.name);
    }
    return map;
  }, [productsQuery.data]);

  const totalUnits = useMemo(
    () => (productsQuery.data ?? []).reduce((sum, product) => sum + product.currentStock, 0),
    [productsQuery.data],
  );
  const lowStockCount = useMemo(
    () => (productsQuery.data ?? []).filter((product) => product.currentStock <= 10).length,
    [productsQuery.data],
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!productId) {
      toast.error("Vui lòng chọn sản phẩm");
      return;
    }

    const quantityValue = Number(quantity);
    if (!Number.isInteger(quantityValue) || quantityValue === 0) {
      toast.error("Số lượng phải là số nguyên khác 0");
      return;
    }

    if ((type === "in" || type === "out") && quantityValue < 0) {
      toast.error("Sử dụng số lượng dương cho nhập kho và xuất kho");
      return;
    }

    createMutation.mutate({
      productId,
      type,
      quantity: quantityValue,
      notes: notes.trim() || undefined,
    });
  };

  if (isPending || accessPending || productsQuery.isLoading || transactionsQuery.isLoading) {
    return <StockSkeleton />;
  }

  if (!context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message="Vui lòng chọn tổ chức trước khi quản lý kho."
        className="mt-4"
      />
    );
  }

  if (!canViewStock) {
    return (
      <StatePanel
        tone="danger"
        title="Không có quyền xem kho"
        message="Trang kho cần quyền xem tồn kho và sản phẩm."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Kho hàng"
        title="Quản lý kho"
        description="Ghi nhận nhập, xuất và điều chỉnh tồn kho, đồng thời theo dõi số lượng hiện tại và lịch sử giao dịch."
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          icon={Boxes}
          label="Sản phẩm theo dõi"
          value={String(productsQuery.data?.length ?? 0)}
          hint="Sản phẩm trong danh mục đang được theo dõi tồn kho"
        />
        <MetricCard
          icon={ArrowUpFromLine}
          label="Tổng tồn kho"
          value={String(totalUnits)}
          hint="Tổng số lượng tồn kho của tất cả sản phẩm"
        />
        <MetricCard
          icon={SlidersHorizontal}
          label="Cảnh báo tồn thấp"
          value={String(lowStockCount)}
          hint="Sản phẩm có số lượng tồn kho bằng hoặc dưới ngưỡng cảnh báo 10 đơn vị"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
          <CardHeader>
            <CardTitle className="text-base">Tạo giao dịch kho</CardTitle>
            <p className="text-sm text-muted-foreground">
              Sử dụng bảng này để ghi nhận giao dịch kho thủ công trong quá trình vận hành.
            </p>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="stock-product">Sản phẩm</Label>
                <Select value={productId} onValueChange={setProductId} required>
                  <SelectTrigger id="stock-product">
                    <SelectValue placeholder="Chọn sản phẩm" />
                  </SelectTrigger>
                  <SelectContent>
                    {(productsQuery.data ?? []).map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="stock-type">Loại giao dịch</Label>
                  <Select
                    value={type}
                    onValueChange={(value) => setType(value as "in" | "out" | "adjustment")}
                    required
                  >
                    <SelectTrigger id="stock-type">
                      <SelectValue placeholder="Chọn loại" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="in">Nhập kho</SelectItem>
                      <SelectItem value="out">Xuất kho</SelectItem>
                      <SelectItem value="adjustment">Điều chỉnh</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="stock-quantity">Số lượng</Label>
                  <Input
                    id="stock-quantity"
                    type="number"
                    step={1}
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="stock-notes">Ghi chú</Label>
                <Textarea
                  id="stock-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Lý do giao dịch, người yêu cầu hoặc nội dung điều chỉnh"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={createMutation.isPending || !canCreateStockTransactions}>
                  {createMutation.isPending ? "Đang lưu..." : "Tạo giao dịch"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Tồn kho hiện tại</CardTitle>
            </CardHeader>
            <CardContent>
              {productsQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(productsQuery.error)} />
              ) : (productsQuery.data ?? []).length === 0 ? (
                <EmptyState
                  icon={PackageSearch}
                  title="Chưa có sản phẩm"
                  description="Tạo sản phẩm trước để hệ thống kho có dữ liệu theo dõi."
                  className="min-h-[220px]"
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sản phẩm</TableHead>
                        <TableHead className="text-right">Số lượng</TableHead>
                        <TableHead>Trạng thái</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(productsQuery.data ?? []).map((product) => (
                        <TableRow key={product.id}>
                          <TableCell className="font-medium">{product.name}</TableCell>
                          <TableCell className="text-right">{product.currentStock}</TableCell>
                          <TableCell>
                            <StatusPill
                              value={
                                product.currentStock <= 0
                                  ? "cancelled"
                                  : product.currentStock <= 10
                                    ? "pending"
                                    : "confirmed"
                              }
                              label={
                                product.currentStock <= 0
                                  ? "Hết hàng"
                                  : product.currentStock <= 10
                                    ? "Tồn thấp"
                                    : "Đủ hàng"
                              }
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm shadow-black/[0.02]">
            <CardHeader>
              <CardTitle className="text-base">Giao dịch gần đây</CardTitle>
            </CardHeader>
            <CardContent>
              {transactionsQuery.isError ? (
                <StatePanel tone="danger" message={getApiErrorMessage(transactionsQuery.error)} />
              ) : (transactionsQuery.data?.data ?? []).length === 0 ? (
                <EmptyState
                  icon={ArrowDownToLine}
                  title="Chưa có giao dịch kho"
                  description="Khi giao dịch kho đầu tiên được ghi nhận, lịch sử giao dịch sẽ hiển thị tại đây."
                  className="min-h-[220px]"
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/70">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sản phẩm</TableHead>
                        <TableHead>Loại</TableHead>
                        <TableHead className="text-right">SL</TableHead>
                        <TableHead>Ngày tạo</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(transactionsQuery.data?.data ?? []).map((transaction) => (
                        <TableRow key={transaction.id}>
                          <TableCell className="font-medium">
                            {productNameById.get(transaction.productId) ?? transaction.productId}
                          </TableCell>
                          <TableCell>
                            <StatusPill
                              value={
                                transaction.type === "out"
                                  ? "cancelled"
                                  : transaction.type === "adjustment"
                                    ? "shipping"
                                    : "confirmed"
                              }
                              label={
                                transaction.type === "in"
                                  ? "Nhập kho"
                                  : transaction.type === "out"
                                    ? "Xuất kho"
                                    : "Điều chỉnh"
                              }
                            />
                          </TableCell>
                          <TableCell className="text-right">{transaction.quantity}</TableCell>
                          <TableCell>{formatDateTime(transaction.createdAt)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Boxes;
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
