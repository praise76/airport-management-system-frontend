import { useState } from "react";
import { Input } from "@/components/ui/input";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import {
	cardQueue,
	eligibleCards,
	createCard,
	advanceCard,
	revokeCard,
} from "@/api/stakeholder-cards";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { requireStaff } from "@/lib/access";
export const Route = createFileRoute("/stakeholders/cards")({
	beforeLoad: requireStaff(),
	component: Cards,
});
function Cards() {
	const [reasons, R] = useState<Record<string, string>>({});
	const qc = useQueryClient(),
		q = useQuery({ queryKey: ["pass-cards"], queryFn: cardQueue }),
		eligible = useQuery({
			queryKey: ["eligible-cards"],
			queryFn: eligibleCards,
		});
	const refresh = () => {
		void qc.invalidateQueries({ queryKey: ["pass-cards"] });
		void qc.invalidateQueries({ queryKey: ["eligible-cards"] });
	};
	const create = useMutation({
		mutationFn: createCard,
		onSuccess: refresh,
		onError: () => toast.error("Could not create card"),
	});
	const advance = useMutation({
		mutationFn: ({ id, stage }: { id: string; stage: string }) =>
			advanceCard(id, stage),
		onSuccess: refresh,
		onError: () => toast.error("Could not update card"),
	});
	const revoke = useMutation({
		mutationFn: ({ id, reason }: { id: string; reason: string }) =>
			revokeCard(id, reason),
		onSuccess: () => {
			toast.success("Card revoked");
			refresh();
		},
		onError: (e: any) => toast.error(e.message || "Could not revoke card"),
	});
	const next: Record<string, string> = {
		approved: "printed",
		printed: "ready_for_collection",
		ready_for_collection: "issued",
	};
	return (
		<main className="mx-auto max-w-5xl space-y-4 p-6">
			<h1 className="text-2xl font-semibold">On-duty cards</h1>
			{q.isError || eligible.isError ? (
				<p role="alert">
					You do not have access to the Pass Office card queue.
				</p>
			) : (
				<>
					<h2 className="text-xl">Approved staff awaiting cards</h2>
					{!eligible.data?.length ? (
						<p>None awaiting cards.</p>
					) : (
						eligible.data.map((p) => (
							<div
								key={p.id}
								className="flex items-center justify-between rounded border p-3"
							>
								<span>
									{p.firstName} {p.lastName} · {p.companyName}
								</span>
								<Button
									disabled={create.isPending}
									onClick={() => create.mutate(p.id)}
								>
									Create card
								</Button>
							</div>
						))
					)}
					<h2 className="text-xl">Cards</h2>
					{q.data?.map((c) => (
						<article
							key={c.id}
							className="flex flex-wrap items-center justify-between gap-3 rounded border p-3"
						>
							<div>
								<strong>
									{c.firstName} {c.lastName}
								</strong>
								<p>
									{c.companyName} · {c.cardNumber}
								</p>
								<p>
									{c.stage.replaceAll("_", " ")}
									{c.expiresAt &&
										` · expires ${new Date(c.expiresAt).toLocaleDateString()}`}
								</p>
								{c.revocationReason && <p>Reason: {c.revocationReason}</p>}
							</div>
							<div className="flex flex-wrap items-center gap-3">
								{c.stage === "issued" && (
									<div className="bg-white p-2">
										<QRCodeSVG value={c.cardNumber} size={96} />
									</div>
								)}
								{!["revoked", "superseded"].includes(c.stage) && (
									<div className="flex gap-2">
										<Input
											aria-label={`Revocation reason for ${c.cardNumber}`}
											placeholder="Reason for revocation"
											value={reasons[c.id] || ""}
											onChange={(e) =>
												R((old) => ({ ...old, [c.id]: e.target.value }))
											}
										/>
										<Button
											variant="outline"
											disabled={
												revoke.isPending ||
												(reasons[c.id] || "").trim().length < 3
											}
											onClick={() =>
												revoke.mutate({ id: c.id, reason: reasons[c.id] })
											}
										>
											Revoke card
										</Button>
									</div>
								)}
								{next[c.stage] && (
									<Button
										disabled={advance.isPending}
										onClick={() =>
											advance.mutate({ id: c.id, stage: next[c.stage] })
										}
									>
										Mark {next[c.stage].replaceAll("_", " ")}
									</Button>
								)}
							</div>
						</article>
					))}
				</>
			)}
		</main>
	);
}
