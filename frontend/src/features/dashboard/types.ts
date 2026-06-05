import type { LucideIcon } from "lucide-react";
import type { DashboardChartRow } from "@/lib/api-client";

export type DashboardFocus = "sales" | "cashflow" | "customers";
export type PeriodPreset = "today" | "week" | "month" | "quarter" | "year";
export type ChartMetric =
  | "revenue"
  | "profit"
  | "orders"
  | "newCustomers"
  | "cashIn"
  | "cashOut"
  | "cashNet"
  | "buyers";

export type StatCardData = {
  title: string;
  value: string;
  delta: string;
  icon: LucideIcon;
  href?: string;
};

export type ChartOption = {
  key: ChartMetric;
  label: string;
  color: string;
  formatter: (value: number) => string;
};

export type DashboardChartPoint = DashboardChartRow & {
  label: string;
  previousRevenue?: number;
  previousProfit?: number;
  previousOrders?: number;
  previousNewCustomers?: number;
  previousCashIn?: number;
  previousCashOut?: number;
  previousCashNet?: number;
  previousBuyers?: number;
  [key: string]: string | number | Date | undefined;
};
