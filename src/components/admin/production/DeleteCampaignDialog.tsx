"use client";

import ConfirmDeleteDialog from "@/components/admin/ConfirmDeleteDialog";
import { api } from "@/lib/production/client";

interface Props {
  campaign: { id: string; name: string };
  contentCount: number;
  onClose: () => void;
  onDeleted: () => void;
}

export default function DeleteCampaignDialog({ campaign, contentCount, onClose, onDeleted }: Props) {
  const contents =
    contentCount > 0
      ? `This also deletes its ${contentCount} content${contentCount === 1 ? "" : "s"}, with every version, resource and uploaded file.`
      : "This campaign has no contents.";

  return (
    <ConfirmDeleteDialog
      title={<>Delete &ldquo;{campaign.name}&rdquo;?</>}
      description={`${contents} You can't undo this.`}
      confirmLabel="Delete campaign"
      successMessage="Campaign deleted"
      onClose={onClose}
      onConfirm={async () => {
        await api(`/api/production/campaigns/${campaign.id}`, { method: "DELETE" });
        onDeleted();
      }}
    />
  );
}
