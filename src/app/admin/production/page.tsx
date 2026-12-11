"use client";

import ProductionShell from "@/components/admin/production/ProductionShell";
import CampaignList from "@/components/admin/production/CampaignList";

export default function AdminProductionPage() {
  return (
    <ProductionShell>
      <CampaignList />
    </ProductionShell>
  );
}
