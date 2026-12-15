import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { toast } from "sonner";
import {
	type ApprovalStation,
	type CompanyStations,
	decideStation,
	getStationApprovals,
} from "@/api/station-approvals";
import { Button } from "@/components/ui/button";

const stationScope = (station: ApprovalStation) =>
	[
		station.code,
		station.departmentName,
		station.unitName,
		station.terminalCodes?.length
			? `Terminals: ${station.terminalCodes.join(", ")}`
			: "Terminal scope not configured",
		station.locationDetails,
	]
		.filter(Boolean)
		.join(" · ");

export const useStationApprovals = () =>
	useQuery({ queryKey: ["station-approvals"], queryFn: getStationApprovals });

/** One company's stations, each approved or withdrawn on its own. */
export function CompanyStationCard({
	company,
	allStations,
}: {
	company: CompanyStations;
	allStations: ApprovalStation[];
}) {
	const client = useQueryClient();
	const [extra, setExtra] = useState("");
	const selectId = useId();
	const decide = useMutation({
		mutationFn: (v: { stationId: string; approved: boolean }) =>
			decideStation(company.id, v.stationId, v.approved),
		onSuccess: (_data, v) => {
			toast.success(v.approved ? "Station approved" : "Approval withdrawn");
			setExtra("");
			void client.invalidateQueries({ queryKey: ["station-approvals"] });
			void client.invalidateQueries({
				queryKey: ["stakeholder-orgs", company.id],
			});
		},
		onError: (error: { message?: string }) =>
			toast.error(
				error?.message || "Couldn't save the decision. Please try again.",
			),
	});
	const listed = new Set(company.stations.map((s) => s.id));
	const others = allStations.filter((s) => !listed.has(s.id));

	return (
		<section
			aria-label={`Stations for ${company.organizationName}`}
			className="space-y-3 rounded-lg border p-4 text-sm"
		>
			<div className="flex flex-wrap items-baseline justify-between gap-2">
				<h2 className="font-semibold">{company.organizationName}</h2>
				<p className="text-xs text-muted-foreground">
					{company.waiting
						? `${company.waiting} waiting for a decision`
						: "Nothing waiting"}
					{company.isVerified ? "" : " · company not yet verified"}
				</p>
			</div>
			{company.stations.length === 0 ? (
				<p className="text-muted-foreground">
					No stations requested or approved.
				</p>
			) : (
				<ul className="divide-y">
					{company.stations.map((station) => (
						<li
							key={station.id}
							className="flex flex-wrap items-center justify-between gap-2 py-2"
						>
							<span>
								{station.name}
								<span className="block text-xs text-muted-foreground">
									{stationScope(station)}
								</span>
								<span className="block text-xs text-muted-foreground">
									{station.approved ? "Approved" : "Requested, not approved"}
									{station.approved && !station.requested
										? " · not requested by the company"
										: ""}
								</span>
							</span>
							<Button
								size="sm"
								variant={station.approved ? "outline" : "default"}
								disabled={decide.isPending}
								aria-label={`${station.approved ? "Withdraw" : "Approve"} ${station.name}`}
								onClick={() =>
									decide.mutate({
										stationId: station.id,
										approved: !station.approved,
									})
								}
							>
								{station.approved ? "Withdraw" : "Approve"}
							</Button>
						</li>
					))}
				</ul>
			)}
			{others.length > 0 && (
				<div className="flex flex-wrap items-end gap-2">
					<label
						htmlFor={selectId}
						className="space-y-1 text-xs text-muted-foreground"
					>
						<span className="block">Approve another station</span>
						<select
							id={selectId}
							value={extra}
							onChange={(e) => setExtra(e.target.value)}
							className="max-w-full rounded-md border bg-background p-2 text-sm text-foreground"
						>
							<option value="">Choose a station</option>
							{others.map((s) => (
								<option key={s.id} value={s.id}>
									{s.name} — {stationScope(s)}
								</option>
							))}
						</select>
					</label>
					<Button
						size="sm"
						variant="outline"
						disabled={!extra || decide.isPending}
						onClick={() => decide.mutate({ stationId: extra, approved: true })}
					>
						Approve station
					</Button>
				</div>
			)}
		</section>
	);
}
