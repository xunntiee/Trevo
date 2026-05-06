import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import DashboardLayout from "./layouts/DashboardLayout";
import { ProtectedRoute } from "./components/protected-route";
import { Skeleton } from "./components/ui/skeleton";

const LoginPage = lazy(() => import("./pages/Login"));
const RegisterPage = lazy(() => import("./pages/Register"));
const OnboardingPage = lazy(() => import("./pages/Onboarding"));
const DashboardPage = lazy(() => import("./pages/Dashboard"));
const CategoriesPage = lazy(() => import("./pages/Categories"));
const ProductsPage = lazy(() => import("./pages/Products"));
const StockPage = lazy(() => import("./pages/Stock"));
const OrdersPage = lazy(() => import("./pages/Orders"));
const OrderDetailPage = lazy(() => import("./pages/OrderDetail"));
const OrderCreatePosPage = lazy(() => import("./pages/OrderCreatePos"));
const OrderInvoicePage = lazy(() => import("./pages/OrderInvoice"));
const PublicOrderPage = lazy(() => import("./pages/PublicOrder"));
const CustomersPage = lazy(() => import("./pages/Customers"));
const CustomerDetailPage = lazy(() => import("./pages/CustomerDetail"));
const CashflowPage = lazy(() => import("./pages/Cashflow"));
const ApiKeysPage = lazy(() => import("./pages/ApiKeys"));
const WorkspaceMembersPage = lazy(() => import("./pages/WorkspaceMembers"));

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
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/:orgSlug/order" element={<PublicOrderPage />} />
            <Route path="/:orgSlug/order/:orderId" element={<PublicOrderPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/orders/:orderId/print" element={<OrderInvoicePage />} />

              <Route element={<DashboardLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/categories" element={<CategoriesPage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/stocks" element={<StockPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/orders/new" element={<OrderCreatePosPage />} />
                <Route path="/orders/:orderId" element={<OrderDetailPage />} />
                <Route path="/customers" element={<CustomersPage />} />
                <Route path="/customers/:customerId" element={<CustomerDetailPage />} />
                <Route path="/cashflow" element={<CashflowPage />} />
                <Route path="/settings/api-keys" element={<ApiKeysPage />} />
                <Route path="/settings/workspace" element={<WorkspaceMembersPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </>
  );
}

export default App;
