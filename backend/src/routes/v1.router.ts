import { Router } from "express";
import { requireInternalApiSessionMiddleware } from "../middlewares/require-internal-api-session.middleware";
import { requireOrgContextMiddleware } from "../middlewares/require-org-context.middleware";
import productRouter from "../modules/product/product.route";
import supplierRouter from "../modules/supplier/supplier.route";
import promotionRouter from "../modules/promotion/promotion.route";
import categoryRouter from "../modules/category/category.route";
import stockRouter from "../modules/stock/stock.route";
import purchaseOrderRouter from "../modules/purchase-order/purchase-order.route";
import customerRouter from "../modules/customer/customer.route";
import orderRouter from "../modules/order/order.route";
import dashboardRouter from "../modules/dashboard/dashboard.route";
import cashflowRouter from "../modules/cashflow/cashflow.route";
import apiKeyRouter from "../modules/api-key/api-key.route";
import workspaceRouter from "../modules/workspace/workspace.route";
import uploadRouter from "../modules/upload/upload.route";
import aiAssistantRouter from "../modules/ai-assistant/ai-assistant.route";

const v1Router = Router();

v1Router.get("/", (_req, res) => {
  res.json({
    name: "Trevo API",
    version: "v1",
    status: "ok",
  });
});

v1Router.use(requireInternalApiSessionMiddleware);
v1Router.use(requireOrgContextMiddleware);
v1Router.use("/dashboard", dashboardRouter);
v1Router.use("/products", productRouter);
v1Router.use("/suppliers", supplierRouter);
v1Router.use("/promotions", promotionRouter);
v1Router.use("/categories", categoryRouter);
v1Router.use("/stocks", stockRouter);
v1Router.use("/purchase-orders", purchaseOrderRouter);
v1Router.use("/customers", customerRouter);
v1Router.use("/orders", orderRouter);
v1Router.use("/cashflow", cashflowRouter);
v1Router.use("/api-keys", apiKeyRouter);
v1Router.use("/workspace", workspaceRouter);
v1Router.use("/uploads", uploadRouter);
v1Router.use("/ai", aiAssistantRouter);

export default v1Router;
