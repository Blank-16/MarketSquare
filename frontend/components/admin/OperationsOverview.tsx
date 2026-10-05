"use client";

import { useQuery } from "@tanstack/react-query";
import { BadgePercent, Boxes, LifeBuoy, Store } from "lucide-react";
import { formatMoney } from "@/components/admin/adminPresentation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";
import { orderService } from "@/services/orderService";
import { sellerService } from "@/services/sellerService";
import { supportService } from "@/services/supportService";

export function OperationsOverview() {
  const permissions = useAuthStore((state) => state.permissions);
  const sellers = useQuery({
    queryKey: ["admin-sellers"],
    queryFn: () => sellerService.listAdmin(),
    enabled: hasStaffPermission(permissions, staffPermissions.sellersRead),
  });
  const orders = useQuery({
    queryKey: ["admin-orders"],
    queryFn: () => orderService.listAdmin(),
    enabled: hasStaffPermission(permissions, staffPermissions.ordersRead),
  });
  const supportTickets = useQuery({
    queryKey: ["admin-support-tickets"],
    queryFn: () => supportService.listAdmin(),
    enabled: hasStaffPermission(permissions, staffPermissions.supportRead),
  });
  const capturedValue =
    orders.data?.content
      .filter((order) => !["PENDING", "CANCELLED", "REFUNDED"].includes(order.status))
      .reduce((sum, order) => sum + order.total, 0) ?? 0;

  return (
    <section aria-label="Operations overview" className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Metric
        icon={<Store aria-hidden="true" className="text-brand-600" />}
        value={sellers.data?.totalElements ?? 0}
        label="Seller accounts"
      />
      <Metric
        icon={<Boxes aria-hidden="true" className="text-purple-600" />}
        value={orders.data?.totalElements ?? 0}
        label="Orders"
      />
      <Metric
        icon={<BadgePercent aria-hidden="true" className="text-success-500" />}
        value={formatMoney(capturedValue)}
        label="Captured order value"
      />
      <Metric
        icon={<LifeBuoy aria-hidden="true" className="text-accent-500" />}
        value={supportTickets.data?.content.filter((ticket) => ticket.status !== "RESOLVED").length ?? 0}
        label="Open support cases shown"
      />
    </section>
  );
}

function Metric({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
  return (
    <div className="surface-card rounded-xl p-5">
      {icon}
      <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="text-xs font-semibold text-ink-500">{label}</p>
    </div>
  );
}
