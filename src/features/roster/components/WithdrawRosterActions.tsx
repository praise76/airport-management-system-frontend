import { Trash2, Undo2 } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useWithdrawRoster } from "../api";
import type { Roster } from "../types";

const COPY = {
	unpublish: {
		button: "Unpublish",
		title: "Unpublish this roster?",
		body: "It goes back to draft and its shifts leave staff schedules until it is published again. Open swap requests and any cover on these shifts are cancelled. Everyone on the roster is told, with your reason.",
		confirm: "Unpublish roster",
		done: "Roster returned to draft",
		failed: "Couldn't unpublish the roster. Please try again.",
	},
	delete: {
		button: "Delete roster",
		title: "Delete this published roster?",
		body: "The roster and all its shifts are removed. This can't be undone from the app. Everyone on the roster is told, with your reason.",
		confirm: "Delete roster",
		done: "Roster deleted",
		failed: "Couldn't delete the roster. Please try again.",
	},
} as const;

type Action = keyof typeof COPY;
interface Props {
	roster: Pick<Roster, "id" | "canUnpublish" | "canDeletePublished">;
	onDeleted: () => void;
}

/** Offered only before the roster's first day; the server decides who sees which. */
export function WithdrawRosterActions({ roster, onDeleted }: Props) {
	const [action, setAction] = useState<Action | null>(null);
	const [reason, setReason] = useState("");
	const reasonId = useId();
	const withdraw = useWithdrawRoster();
	const copy = COPY[action ?? "unpublish"];

	const open = (next: Action) => {
		setReason("");
		setAction(next);
	};
	const confirm = () => {
		if (!action) return;
		withdraw.mutate(
			{ id: roster.id, action, reason: reason.trim() },
			{
				onSuccess: () => {
					toast.success(COPY[action].done);
					setAction(null);
					if (action === "delete") onDeleted();
				},
				onError: (error: { message?: string }) =>
					toast.error(error?.message || COPY[action].failed),
			},
		);
	};

	return (
		<>
			{roster.canUnpublish && (
				<Button variant="outline" className="gap-2" onClick={() => open("unpublish")}>
					<Undo2 className="h-4 w-4" /> {COPY.unpublish.button}
				</Button>
			)}
			{roster.canDeletePublished && (
				<Button variant="outline" className="gap-2 text-destructive" onClick={() => open("delete")}>
					<Trash2 className="h-4 w-4" /> {COPY.delete.button}
				</Button>
			)}
			<Dialog open={!!action} onOpenChange={(next) => !next && setAction(null)}>
				<DialogContent className="max-w-lg">
					<DialogHeader>
						<DialogTitle>{copy.title}</DialogTitle>
						<DialogDescription>{copy.body}</DialogDescription>
					</DialogHeader>
					<div className="space-y-2">
						<Label htmlFor={reasonId}>Reason</Label>
						<Textarea
							id={reasonId}
							value={reason}
							onChange={(event) => setReason(event.target.value)}
							maxLength={2000}
							placeholder="For example, published with the wrong dates"
						/>
					</div>
					<DialogFooter>
						<Button variant="outline" onClick={() => setAction(null)}>
							Cancel
						</Button>
						<Button
							variant={action === "delete" ? "destructive" : "default"}
							onClick={confirm}
							disabled={reason.trim().length < 3 || withdraw.isPending}
						>
							{copy.confirm}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
