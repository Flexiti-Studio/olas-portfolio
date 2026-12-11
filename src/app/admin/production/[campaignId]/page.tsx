"use client";

import { use } from "react";
import ProductionShell from "@/components/admin/production/ProductionShell";
import CampaignView from "@/components/admin/production/CampaignView";

export default function AdminCampaignPage({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = use(params);
  return (
    <ProductionShell>
      <CampaignView campaignId={campaignId} />
    </ProductionShell>
  );
}
