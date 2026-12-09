import { LeaveApplication } from "@/types/leave";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Eye, XCircle } from "lucide-react";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { cancelLeaveRequest } from "@/api/self-service";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface MyApplicationsTableProps {
  applications: LeaveApplication[];
  loading?: boolean;
  onViewDetails?: (application: LeaveApplication) => void;
}

const getStatusBadge = (status: string) => {
  switch (status) {
    case "approved":
      return (
        <Badge className="bg-green-500 hover:bg-green-600">Approved</Badge>
      );
    case "rejected":
      return <Badge variant="destructive">Rejected</Badge>;
    case "pending":
      return (
        <Badge
          variant="secondary"
          className="bg-yellow-500/15 text-yellow-600 hover:bg-yellow-500/25"
        >
          Pending
        </Badge>
      );
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

/** What cancelling does depends on whether the leave has already been approved. */
export const cancelDescription = (app: Pick<LeaveApplication, "leaveType" | "startDate" | "endDate" | "status">) => {
  const what = `${app.leaveType} leave, ${app.startDate} to ${app.endDate}.`;
  return app.status === "approved"
    ? `${what} This leave is approved. Days not yet taken go back to your balance, your rostered shifts on them are restored, and your approvers are told.`
    : `${what} Your approvers will no longer see it.`;
};

export function MyApplicationsTable({
  applications,
  loading,
  onViewDetails,
}: MyApplicationsTableProps) {
  // QA finding LV-06: applicants had no way to withdraw a pending request.
  const qc = useQueryClient();
  const [toCancel, setToCancel] = useState<LeaveApplication | null>(null);
  const [selected, setSelected] = useState<LeaveApplication | null>(null);
  const cancel = useMutation({
    mutationFn: (id: string) => cancelLeaveRequest(id, "Withdrawn by applicant"),
    onSuccess: () => {
      toast.success("Leave request cancelled");
      qc.invalidateQueries({ queryKey: ["my-applications"] });
      qc.invalidateQueries({ queryKey: ["leave-balances"] });
      setToCancel(null);
    },
    onError: (e: any) => toast.error(e?.message || "Couldn't cancel the request"),
  });
  if (loading) {
    return (
      <div className="h-48 flex items-center justify-center text-muted-foreground">
        Loading applications...
      </div>
    );
  }

  if (applications.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-muted-foreground border rounded-lg bg-muted/5">
        No leave applications found.
      </div>
    );
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>App No</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Dates</TableHead>
            <TableHead>Days</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {applications.map((app) => (
            <TableRow key={app.id}>
              <TableCell className="font-medium">
                {app.applicationNumber}
              </TableCell>
              <TableCell>{app.leaveType}</TableCell>
              <TableCell>
                <div className="flex flex-col text-sm">
                  <span>{format(new Date(app.startDate), "MMM dd, yyyy")}</span>
                  <span className="text-muted-foreground text-xs">
                    to {format(new Date(app.endDate), "MMM dd, yyyy")}
                  </span>
                </div>
              </TableCell>
              <TableCell>{app.days}</TableCell>
              <TableCell>{getStatusBadge(app.status)}{app.hodApprovalLabel && <p className="mt-1 text-xs text-muted-foreground">Approved by {app.hodApprovalLabel}</p>}</TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-1">
                  {["pending", "approved"].includes(app.status) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setToCancel(app)}
                      aria-label={`Cancel leave request ${app.applicationNumber}`}
                    >
                      <XCircle className="h-4 w-4 mr-1" /> Cancel
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onViewDetails ? onViewDetails(app) : setSelected(app)}
                    aria-label={`View leave request ${app.applicationNumber}`}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Leave request details</DialogTitle>
            <DialogDescription>{selected?.applicationNumber}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <span>{selected.leaveType} leave</span>
                {getStatusBadge(selected.status)}
              </div>
              <p>
                {format(new Date(selected.startDate), "d MMM yyyy")} – {format(new Date(selected.endDate), "d MMM yyyy")}
                {" · "}{selected.days} working day(s)
              </p>
              <div>
                <h3 className="font-medium">Your reason</h3>
                <p className="mt-1 whitespace-pre-wrap">{selected.reason}</p>
              </div>
              {selected.status === "rejected" && (
                <div className="rounded-md border border-red-200 p-3">
                  <h3 className="font-medium">Rejection reason</h3>
                  <p className="mt-1 whitespace-pre-wrap">
                    {selected.rejectionReason || "No reason was recorded. Contact your reviewer for details."}
                  </p>
                </div>
              )}
              {!!selected.reviews?.length && (
                <div>
                  <h3 className="font-medium">Review history</h3>
                  <ul className="mt-2 space-y-3">
                    {selected.reviews.map(review => (
                      <li key={review.level}>
                        <p className="capitalize">
                          {review.level === "hr" ? "HR" : review.level}: {review.approved ? "Approved" : "Rejected"}
                        </p>
                        {review.comments && !(selected.status === "rejected" && review.comments === selected.rejectionReason) && (
                          <p className="whitespace-pre-wrap text-muted-foreground">{review.comments}</p>
                        )}
                        {review.reviewedAt && (
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(review.reviewedAt), "d MMM yyyy, HH:mm")}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!toCancel}
        onOpenChange={(o) => !o && setToCancel(null)}
        title="Cancel this leave request?"
        description={toCancel ? cancelDescription(toCancel) : ""}
        confirmLabel="Cancel request"
        cancelLabel="Keep it"
        variant="destructive"
        loading={cancel.isPending}
        onConfirm={() => toCancel && cancel.mutate(toCancel.id)}
      />
    </div>
  );
}
