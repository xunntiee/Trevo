import { AlertCircle, Download } from "lucide-react";
import { showSuccess, showInfo } from "@/lib/toast-helpers";
import { PageHeader } from "@/components/page-header";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getApiErrorMessage } from "@/lib/api-client";
import { buildExportFilename, exportToCsv } from "@/lib/export-csv";
import { CategorySidebar } from "@/features/products/components/CategorySidebar";
import { DeleteConfirmDialog } from "@/features/products/components/DeleteConfirmDialog";
import { ProductDataTable } from "@/features/products/components/ProductDataTable";
import { ProductFormDialog } from "@/features/products/components/ProductFormDialog";
import { ProductToolbar } from "@/features/products/components/ProductToolbar";
import { useProductLogic } from "@/features/products/hooks/useProductLogic";
import { useWorkspaceAccess } from "@/hooks/use-workspace-access";

export default function ProductsPage() {
  const logic = useProductLogic();
  const { can, isPending: accessPending } = useWorkspaceAccess();
  const canViewCatalog = can("product", "view") && can("category", "view");
  const canCreateCategories = can("category", "create");
  const canEditCategories = can("category", "update");
  const canDeleteCategories = can("category", "delete");
  const canCreateProducts = can("product", "create");
  const canEditProducts = can("product", "update");
  const canDeleteProducts = can("product", "delete");

  if (logic.isPending || accessPending) {
    return <ProductsPageSkeleton />;
  }

  if (!logic.context) {
    return (
      <StatePanel
        tone="danger"
        title="Thiếu ngữ cảnh không gian làm việc"
        message={
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4" />
            Vui lòng chọn tổ chức trước khi quản lý sản phẩm.
          </div>
        }
      />
    );
  }

  if (!canViewCatalog) {
    return (
      <StatePanel
        tone="danger"
        title="Không có quyền xem danh mục"
        message="Trang này cần quyền xem danh mục và sản phẩm."
      />
    );
  }

  return (
    <div className="space-y-4 py-4">
      <PageHeader
        eyebrow="Sản phẩm và kho hàng"
        title="Quản lý danh mục"
        description="Quản lý danh mục, giá cả, tình trạng và thông tin sản phẩm trong một không gian làm việc có cấu trúc."
        actions={
          <Button
            variant="outline"
            onClick={() => {
              if (logic.products.length === 0) {
                showInfo("Chưa có sản phẩm nào để xuất");
                return;
              }
              exportToCsv(buildExportFilename("products"), logic.products, [
                { header: "Tên sản phẩm", value: (p) => p.name },
                { header: "SKU", value: (p) => p.sku ?? "" },
                { header: "Barcode", value: (p) => p.barcode ?? "" },
                { header: "Danh mục", value: (p) => logic.categoryNameById.get(p.categoryId ?? "") ?? "" },
                { header: "Thương hiệu", value: (p) => p.brand ?? "" },
                { header: "Nhà cung cấp", value: (p) => logic.supplierNameById.get(p.supplierRef ?? "") ?? "" },
                { header: "Giá bán", value: (p) => p.salePrice, format: "currency" },
                { header: "Giá khuyến mãi", value: (p) => p.promoPrice ?? "", format: "currency" },
                { header: "Giá vốn", value: (p) => p.costPrice, format: "currency" },
                { header: "Tồn kho", value: (p) => p.currentStock },
                { header: "Đơn vị", value: (p) => p.unit ?? "" },
                { header: "SL đặt tối thiểu", value: (p) => p.minOrderQty },
                { header: "Ngưỡng tồn kho thấp", value: (p) => p.lowStockThreshold ?? "" },
                { header: "Đang bán", value: (p) => (p.isActive ? "Có" : "Không") },
                { header: "Ngày tạo", value: (p) => p.createdAt, format: "datetime" },
              ]);
              showSuccess(`Đã xuất ${logic.products.length} sản phẩm`);
            }}
          >
            <Download className="mr-2 size-4" />
            Xuất Excel
          </Button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
        <CategorySidebar
          categories={logic.categories}
          categoryTree={logic.categoryTree}
          selectedCategoryId={logic.selectedCategoryId}
          onSelectCategory={logic.setSelectedCategoryId}
          onCreateCategory={logic.createCategory}
          onUpdateCategory={logic.updateCategory}
          onDeleteCategory={logic.deleteCategory}
          isLoading={logic.categoriesQuery.isLoading}
          isSaving={logic.isSavingCategory}
          isDeleting={logic.isDeletingCategory}
          canCreateCategory={canCreateCategories}
          canEditCategory={canEditCategories}
          canDeleteCategory={canDeleteCategories}
          errorMessage={
            logic.categoriesQuery.isError
              ? getApiErrorMessage(logic.categoriesQuery.error)
              : null
          }
        />

        <div className="space-y-4">
          <ProductToolbar
            searchKeyword={logic.searchKeyword}
            onSearchChange={logic.setSearchKeyword}
            activeOnly={logic.activeOnly}
            onActiveOnlyChange={logic.setActiveOnly}
            onCreateProduct={logic.openCreateProductDialog}
            onResetFilters={logic.resetFilters}
            selectedCategoryName={logic.selectedCategoryName}
            productCount={logic.pagination.total}
            canCreateProduct={canCreateProducts}
          />

          <ProductDataTable
            products={logic.products}
            pagination={logic.pagination}
            page={logic.page}
            limit={logic.limit}
            onPageChange={logic.setPage}
            onLimitChange={(nextLimit) => {
              logic.setLimit(nextLimit);
              logic.setPage(1);
            }}
            categoryNameById={logic.categoryNameById}
            supplierNameById={logic.supplierNameById}
            isLoading={logic.productsQuery.isLoading}
            errorMessage={
              logic.productsQuery.isError
                ? getApiErrorMessage(logic.productsQuery.error)
                : null
            }
            onCreateProduct={logic.openCreateProductDialog}
            onEditProduct={logic.openEditProductDialog}
            onDeleteProduct={logic.setDeletingProduct}
            onToggleProductActive={logic.toggleProductActive}
            onResetFilters={logic.resetFilters}
            hasFilters={Boolean(
              logic.searchKeyword.trim() ||
                logic.selectedCategoryId ||
                !logic.activeOnly
            )}
            isBusy={logic.isDeletingProduct || logic.isTogglingProductActive}
            canCreateProduct={canCreateProducts}
            canEditProduct={canEditProducts}
            canDeleteProduct={canDeleteProducts}
            canToggleProductActive={canEditProducts}
          />
        </div>
      </div>

      {canCreateProducts || canEditProducts ? (
        <ProductFormDialog
          open={logic.isProductDialogOpen}
          onOpenChange={logic.closeProductDialog}
          categories={logic.categories}
          suppliers={logic.suppliers}
          product={logic.editingProduct}
          isPending={logic.isSavingProduct}
          onSubmit={logic.saveProduct}
        />
      ) : null}

      {canDeleteProducts ? (
        <DeleteConfirmDialog
          open={Boolean(logic.deletingProduct)}
          onOpenChange={(open) => {
            if (!open) {
              logic.setDeletingProduct(null);
            }
          }}
          entityLabel="product"
          entityName={logic.deletingProduct?.name ?? ""}
          description="Xóa sản phẩm sẽ ẩn khỏi danh mục. Trevo yêu cầu xác nhận rõ ràng để tránh xóa nhầm."
          confirmActionLabel="Xóa sản phẩm"
          isPending={logic.isDeletingProduct}
          onConfirm={logic.confirmDeleteProduct}
        />
      ) : null}
    </div>
  );
}

function ProductsPageSkeleton() {
  return (
    <div className="space-y-4 py-4">
      <div className="grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
        <div className="rounded-xl border border-border/70 p-4">
          <Skeleton className="h-6 w-28" />
          <div className="mt-4 space-y-2">
            {Array.from({ length: 7 }).map((_, index) => (
              <div
                key={`products-page-sidebar-skeleton-${index}`}
                className="flex items-center gap-3 rounded-lg px-2 py-2"
              >
                <Skeleton className="size-4 rounded-sm" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-border/70 p-5">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="mt-2 h-4 w-72" />
            <div className="mt-5 flex flex-col gap-3 xl:flex-row">
              <Skeleton className="h-10 flex-1" />
              <Skeleton className="h-10 w-56" />
            </div>
          </div>

          <div className="rounded-xl border border-border/70 p-5">
            <Skeleton className="h-6 w-32" />
            <div className="mt-5 space-y-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton
                  key={`products-page-table-skeleton-${index}`}
                  className="h-14 w-full"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
