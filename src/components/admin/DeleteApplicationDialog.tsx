"use client";

import ConfirmDeleteDialog from "./ConfirmDeleteDialog";

interface Props {
  application: { id: string; job_title: string; company: string };
  onClose: () => void;
  onDeleted: (id: string) => void;
}

/** Shared by the Application Tracker and the Gigs Tracker, which use the same records. */
export default function DeleteApplicationDialog({ application, onClose, onDeleted }: Props) {
  return (
    <ConfirmDeleteDialog
      title={<>Delete &ldquo;{application.job_title}&rdquo;?</>}
      description={`Your application to ${application.company} will be removed. You can't undo this.`}
      confirmLabel="Delete application"
      successMessage="Application deleted"
      onClose={onClose}
      onConfirm={async () => {
        const res = await fetch(`/api/applications/${application.id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Could not delete the application. Please try again.");
        onDeleted(application.id);
      }}
    />
  );
}
