"use client";

import { OperationsOverview } from "@/components/admin/OperationsOverview";
import { FraudReviewPanel } from "@/components/admin/FraudReviewPanel";
import { OrderOperationsPanel } from "@/components/admin/OrderOperationsPanel";
import { PromotionManagementPanel } from "@/components/admin/PromotionManagementPanel";
import { SellerModerationPanel } from "@/components/admin/SellerModerationPanel";
import { SupportOperationsPanel } from "@/components/admin/SupportOperationsPanel";

export function AdminWorkspace() {
  return (
    <main className="container-shell py-8">
      <div>
        <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Operations</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Marketplace admin</h1>
      </div>
      <OperationsOverview />
      <SellerModerationPanel />
      <FraudReviewPanel />
      <OrderOperationsPanel />
      <SupportOperationsPanel />
      <PromotionManagementPanel />
    </main>
  );
}
