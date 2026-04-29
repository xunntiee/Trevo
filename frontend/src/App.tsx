import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import LoginPage from "./pages/Login";
import RegisterPage from "./pages/Register";
import OnboardingPage from "./pages/Onboarding";
import DashboardLayout from "./layouts/DashboardLayout";
import DashboardPage from "./pages/Dashboard";
import CategoriesPage from "./pages/Categories";
import ProductsPage from "./pages/Products";
import StockPage from "./pages/Stock";
import OrdersPage from "./pages/Orders";
import PublicOrderPage from "./pages/PublicOrder";
import { ProtectedRoute } from "./components/protected-route";

function App() {
  return (
    <>
      <Toaster richColors position="top-right" />
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/:orgSlug/order" element={<PublicOrderPage />} />
          <Route path="/:orgSlug/order/:orderId" element={<PublicOrderPage />} />

          {/* Protected Routes */}
          <Route element={<ProtectedRoute />}>
            {/* Onboarding doesn't need sidebar */}
            <Route path="/onboarding" element={<OnboardingPage />} />

            {/* Main Dashboard Layout */}
            <Route element={<DashboardLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/stocks" element={<StockPage />} />
              <Route path="/orders" element={<OrdersPage />} />
            </Route>
          </Route>

          {/* Fallback code */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;
