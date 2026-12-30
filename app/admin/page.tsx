import React from "react";
import Link from "next/link";
import {
  Banknote,
  ShoppingCart,
  Clock,
  Users,
  AlertTriangle,
  ArrowRight,
  Package,
  Plus,
  FolderTree,
  Image as ImageIcon,
  TicketPercent,
  Settings,
} from "lucide-react";
import {
  createAdminClient,
  createClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import {
  formatBDT,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/constants";
import type { Order, Product } from "@/types/database";
import {
  RevenueChart,
  type RevenueDataPoint,
} from "@/components/admin/RevenueChart";
import { DatabaseSetupBanner } from "@/components/admin/DatabaseSetupBanner";

export const dynamic = "force-dynamic";

function buildRevenueSeries(orders: Order[]): {
  dailyData: RevenueDataPoint[];
  monthlyData: RevenueDataPoint[];
} {
  const validOrders = orders.filter((o) => o.order_status !== "cancelled");

  // Last 14 days
  const dailyMap = new Map<string, { label: string; revenue: number; orders: number }>();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-BD", {
      month: "short",
      day: "numeric",
    });
    dailyMap.set(key, { label, revenue: 0, orders: 0 });
  }

  for (const order of validOrders) {
    const key = order.created_at.slice(0, 10);
    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.revenue += Number(order.total_amount) || 0;
      bucket.orders += 1;
    }
  }

  // Last 6 months
  const monthlyMap = new Map<
    string,
    { label: string; revenue: number; orders: number }
  >();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-BD", {
      month: "short",
      year: "2-digit",
    });
    monthlyMap.set(key, { label, revenue: 0, orders: 0 });
  }

  for (const order of validOrders) {
    const key = order.created_at.slice(0, 7);
    const bucket = monthlyMap.get(key);
    if (bucket) {
      bucket.revenue += Number(order.total_amount) || 0;
      bucket.orders += 1;
    }
  }

  return {
    dailyData: Array.from(dailyMap.values()),
    monthlyData: Array.from(monthlyMap.values()),
  };
}

export default async function AdminOverviewPage() {
  let orders: Order[] = [];
  let lowStockProducts: Product[] = [];
  let totalCustomers = 0;
  let schemaMissing = false;
  let catalogEmpty = false;

  const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const refMatch = rawSupabaseUrl.match(/^https:\/\/([a-z0-9-]+)\.supabase\.co/i);
  const supabaseProjectRef = refMatch ? refMatch[1] : null;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const db = createAdminClient() ?? supabase;

    const [ordersRes, customersRes, lowStockRes, productCountRes] =
      await Promise.all([
        db
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(500),
        db.from("profiles").select("id", { count: "exact", head: true }),
        db
          .from("products")
          .select("*")
          .lte("stock", 5)
          .order("stock", { ascending: true })
          .limit(8),
        db.from("products").select("id", { count: "exact", head: true }),
      ]);

    if (
      productCountRes.error &&
      (productCountRes.error.code === "42P01" ||
        productCountRes.error.code === "PGRST205" ||
        productCountRes.error.message.toLowerCase().includes("does not exist") ||
        productCountRes.error.message.toLowerCase().includes("schema cache"))
    ) {
      schemaMissing = true;
    } else if ((productCountRes.count ?? 0) === 0) {
      catalogEmpty = true;
    }

    orders = (ordersRes.data as Order[] | null) ?? [];
    totalCustomers = customersRes.count ?? 0;
    lowStockProducts = (lowStockRes.data as Product[] | null) ?? [];
  }

  const totalRevenue = orders
    .filter((o) => o.order_status !== "cancelled")
    .reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
  const totalOrders = orders.length;
  const pendingOrders = orders.filter(
    (o) =>
      o.order_status === "pending" ||
      o.payment_status === "pending_verification"
  ).length;

  const { dailyData, monthlyData } = buildRevenueSeries(orders);
  const recentOrders = orders.slice(0, 8);

  const kpis = [
    {
      label: "Total Revenue",
      value: formatBDT(totalRevenue),
      sub: "Excluding cancelled orders",
      icon: Banknote,
      bg: "bg-sky-soft",
      iconColor: "text-sky-dark",
    },
    {
      label: "Total Orders",
      value: totalOrders.toLocaleString("en-BD"),
      sub: "All-time placed orders",
      icon: ShoppingCart,
      bg: "bg-indigo-50",
      iconColor: "text-indigo-600",
    },
    {
      label: "Pending Action",
      value: pendingOrders.toLocaleString("en-BD"),
      sub: "Pending orders / TrxID check",
      icon: Clock,
      bg: "bg-amber-50",
      iconColor: "text-amber-600",
    },
    {
      label: "Total Customers",
      value: totalCustomers.toLocaleString("en-BD"),
      sub: "Registered store accounts",
      icon: Users,
      bg: "bg-emerald-50",
      iconColor: "text-emerald-600",
    },
    {
      label: "Low Stock Alerts",
      value: lowStockProducts.length.toLocaleString("en-BD"),
      sub: "Products with stock ≤ 5",
      icon: AlertTriangle,
      bg: "bg-orange-50",
      iconColor: "text-flash-accent",
    },
  ];

  return (
    <div className="space-y-6">
      <DatabaseSetupBanner
        schemaMissing={schemaMissing}
        catalogEmpty={catalogEmpty}
        supabaseProjectRef={supabaseProjectRef}
      />

      {/* Quick Admin Actions Bar */}
      <div className="mandi-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-bold text-ink-primary">Quick Store Actions</p>
          <p className="text-xs text-ink-secondary">
            Add products, verify bKash/Nagad orders, or manage banners &amp; coupons
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/products?new=1" className="btn-sky px-3.5 py-2 text-xs">
            <Plus className="h-4 w-4" />
            Add New Product
          </Link>
          <Link href="/admin/orders" className="btn-sky-outline px-3 py-2 text-xs">
            <ShoppingCart className="h-3.5 w-3.5" />
            Orders
          </Link>
          <Link href="/admin/categories" className="btn-sky-outline px-3 py-2 text-xs">
            <FolderTree className="h-3.5 w-3.5" />
            Categories
          </Link>
          <Link href="/admin/banners" className="btn-sky-outline px-3 py-2 text-xs">
            <ImageIcon className="h-3.5 w-3.5" />
            Banners
          </Link>
          <Link href="/admin/coupons" className="btn-sky-outline px-3 py-2 text-xs">
            <TicketPercent className="h-3.5 w-3.5" />
            Coupons
          </Link>
          <Link href="/admin/settings" className="btn-sky-outline px-3 py-2 text-xs">
            <Settings className="h-3.5 w-3.5" />
            MFS Settings
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="mandi-card flex items-start justify-between p-4 transition-shadow hover:shadow-card-hover"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink-secondary">
                  {kpi.label}
                </p>
                <p className="mt-1.5 truncate text-2xl font-extrabold text-ink-primary">
                  {kpi.value}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">{kpi.sub}</p>
              </div>
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${kpi.bg}`}
              >
                <Icon className={`h-5 w-5 ${kpi.iconColor}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Revenue Analytics */}
      <RevenueChart dailyData={dailyData} monthlyData={monthlyData} />

      {/* Recent Orders + Low Stock Alerts */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Orders */}
        <div className="mandi-card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between border-b border-card-border px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-ink-primary">
                Recent Orders
              </h2>
              <p className="text-xs text-ink-secondary">
                Latest customer orders across Bangladesh
              </p>
            </div>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-dark hover:underline"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-card-border bg-slate-50 text-ink-secondary">
                  <th className="px-4 py-3 font-semibold">Order #</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Payment</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border">
                {recentOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-ink-secondary"
                    >
                      No orders have been placed yet.
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-sky-dark">
                        {order.order_number}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-primary">
                          {order.customer_name}
                        </p>
                        <p className="text-[11px] text-ink-secondary">
                          {order.customer_phone}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-primary">
                          {PAYMENT_METHOD_LABELS[order.payment_method]}
                        </p>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            order.payment_status === "verified"
                              ? "bg-emerald-100 text-emerald-700"
                              : order.payment_status === "pending_verification"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {PAYMENT_STATUS_LABELS[order.payment_status]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            order.order_status === "delivered"
                              ? "bg-emerald-100 text-emerald-700"
                              : order.order_status === "cancelled"
                              ? "bg-red-100 text-red-700"
                              : order.order_status === "pending"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-sky-soft text-sky-dark"
                          }`}
                        >
                          {ORDER_STATUS_LABELS[order.order_status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-ink-primary">
                        {formatBDT(order.total_amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Low Stock Products */}
        <div className="mandi-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-card-border px-5 py-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-flash-accent" />
              <h2 className="text-base font-bold text-ink-primary">
                Low Stock Alerts
              </h2>
            </div>
            <Link
              href="/admin/products"
              className="text-xs font-semibold text-sky-dark hover:underline"
            >
              Restock
            </Link>
          </div>

          <div className="divide-y divide-card-border">
            {lowStockProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
                <Package className="h-8 w-8 text-emerald-500" />
                <p className="mt-2 text-sm font-semibold text-ink-primary">
                  Inventory looks healthy!
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  No products are at or below 5 units.
                </p>
              </div>
            ) : (
              lowStockProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50/70"
                >
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-card-border bg-slate-100">
                    {product.images?.[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-400">
                        <Package className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-ink-primary">
                      {product.name}
                    </p>
                    <p className="text-[11px] text-ink-secondary">
                      {product.sku ? `SKU: ${product.sku}` : formatBDT(product.price)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      product.stock === 0
                        ? "bg-red-100 text-red-700"
                        : "bg-orange-100 text-orange-700"
                    }`}
                  >
                    {product.stock === 0 ? "Out" : `${product.stock} left`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
