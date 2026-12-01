import type { ApprovalStation } from "@/api/station-approvals";
import { CompanyStationCard, useStationApprovals } from "./CompanyStationCard";

/** On a company's record: the decisions for those who make them, the request for everyone else. */
export function CompanyStations({ companyId, requested }: { companyId: string; requested: { id: string; name: string }[] }) {
	const { data } = useStationApprovals();
	const mine = data?.companies.find((c) => c.id === companyId);
	if (mine) return <CompanyStationCard company={mine} allStations={data?.stations as ApprovalStation[]} />;
	if (!requested.length) return null;
	return (
		<div className="rounded-lg border p-4 text-sm">
			<p className="font-medium">Requested stations</p>
			<p className="text-muted-foreground">{requested.map((station) => station.name).join(", ")}</p>
			<p className="mt-1 text-xs text-muted-foreground">
				Each station is approved by Commercial, Procurement, or the department a contractor works with.
			</p>
		</div>
	);
}
