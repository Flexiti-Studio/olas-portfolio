"use client";

import { use } from "react";
import ProductionShell from "@/components/admin/production/ProductionShell";
import ContentWorkspace from "@/components/admin/production/ContentWorkspace";

export default function AdminContentPage({ params }: { params: Promise<{ campaignId: string; contentId: string }> }) {
  const { campaignId, contentId } = use(params);
  return (
    <ProductionShell wide>
      <ContentWorkspace campaignId={campaignId} contentId={contentId} />
    </ProductionShell>
  );
}
