import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import DashboardLayout from "./layouts/DashboardLayout";
import { ErrorBoundary } from "./components/error-boundary";
import { GlobalMutationIndicator } from "./components/global-mutation-indicator";
import { OfflineBanner } from "./components/offline-banner";
import { ProtectedRoute } from "./components/protected-route";
import { Skeleton } from "./components/ui/skeleton";

const LoginPage = lazy(() => import("./pages/Login"));
const RegisterPage = lazy(() => import("./pages/Register"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPassword"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPassword"));
const OnboardingPage = lazy(() => import("./pages/Onboarding"));
const DashboardPage = lazy(() => import("./pages/Dashboard"));
const CategoriesPage = lazy(() => import("./pages/Categories"));
const ProductsPage = lazy(() => import("./pages/Products"));
const SuppliersPage = lazy(() => import("./pages/Suppliers"));
const PromotionsPage = lazy(() => import("./pages/Promotions"));
const StockPage = lazy(() => import("./pages/Stock"));
const PurchaseOrdersPage = lazy(() => import("./pages/PurchaseOrders"));
const OrdersPage = lazy(() => import("./pages/Orders"));
const OrderDetailPage = lazy(() => import("./pages/OrderDetail"));
const OrderCreatePosPage = lazy(() => import("./pages/OrderCreatePos"));
const OrderInvoicePage = lazy(() => import("./pages/OrderInvoice"));
const PublicOrderPage = lazy(() => import("./pages/PublicOrder"));
const CustomersPage = lazy(() => import("./pages/Customers"));
const CustomerDetailPage = lazy(() => import("./pages/CustomerDetail"));
const SupplierDetailPage = lazy(() => import("./pages/SupplierDetail"));
const PurchaseOrderDetailPage = lazy(() => import("./pages/PurchaseOrderDetail"));
const CashflowPage = lazy(() => import("./pages/Cashflow"));
const ApiKeysPage = lazy(() => import("./pages/ApiKeys"));
const WorkspaceMembersPage = lazy(() => import("./pages/WorkspaceMembers"));
const SystemDocumentsPage = lazy(() => import("./pages/SystemDocuments"));
const SystemOrganizationPage = lazy(() => import("./pages/SystemOrganization"));
const SystemSettingsPage = lazy(() => import("./pages/SystemSettings"));
const SystemAccountPage = lazy(() => import("./pages/SystemAccount"));
const RevenueReportPage = lazy(() => import("./pages/RevenueReport"));

function RouteFallback() {
  return (
    <div className="space-y-4 p-6">
      <Skeleton className="h-8 w-52" />
      <Skeleton className="h-48 w-full rounded-2xl" />
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  );
}

function App() {
  return (
    <>
      <Toaster richColors position="top-right" />
      <OfflineBanner />
      <GlobalMutationIndicator />
      <BrowserRouter>
        <ErrorBoundary>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/:orgSlug/order" element={<PublicOrderPage />} />
            <Route path="/:orgSlug/order/:orderId" element={<PublicOrderPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/orders/:orderId/print" element={<OrderInvoicePage />} />
              <Route path="/report/revenue" element={<RevenueReportPage />} />

              <Route element={<DashboardLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/categories" element={<CategoriesPage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/suppliers" element={<SuppliersPage />} />
                <Route path="/suppliers/:supplierId" element={<SupplierDetailPage />} />
                <Route path="/promotions" element={<PromotionsPage />} />
                <Route path="/stocks" element={<StockPage />} />
                <Route path="/purchase-orders" element={<PurchaseOrdersPage />} />
                <Route path="/purchase-orders/:purchaseOrderId" element={<PurchaseOrderDetailPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/orders/new" element={<OrderCreatePosPage />} />
                <Route path="/orders/:orderId" element={<OrderDetailPage />} />
                <Route path="/customers" element={<CustomersPage />} />
                <Route path="/customers/:customerId" element={<CustomerDetailPage />} />
                <Route path="/cashflow" element={<CashflowPage />} />
                <Route path="/settings/documents" element={<SystemDocumentsPage />} />
                <Route path="/settings/organization" element={<SystemOrganizationPage />} />
                <Route path="/settings/configuration" element={<SystemSettingsPage />} />
                <Route path="/settings/account" element={<SystemAccountPage />} />
                <Route path="/settings/api-keys" element={<ApiKeysPage />} />
                <Route path="/settings/workspace" element={<Navigate to="/settings/organization" replace />} />
                <Route path="/settings/members" element={<WorkspaceMembersPage />} />
                <Route path="/system/api-keys" element={<ApiKeysPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
      </BrowserRouter>
    </>
  );
}

export default App;
