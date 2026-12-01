import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { CompanyStationCard, useStationApprovals } from "@/features/station-approvals/CompanyStationCard";
import { requireStaff } from "@/lib/access";

// Open to any staff member: the server lists only the companies each person decides for, which
// includes people acting for a head, whatever their own role.
export const Route = createFileRoute("/stakeholders/station-approvals")({
	beforeLoad: requireStaff(),
	component: StationApprovalsPage,
});

function StationApprovalsPage() {
	const { data, isLoading, isError } = useStationApprovals();
	const [search, setSearch] = useState("");
	const wanted = search.trim().toLowerCase();
	const companies = (data?.companies ?? []).filter((c) => c.organizationName.toLowerCase().includes(wanted));

	return (
		<div className="space-y-4">
			<div>
				<h1 className="text-2xl font-semibold">Station approvals</h1>
				<p className="text-sm text-muted-foreground">
					A company can register staff only at stations approved here. Companies with a request waiting come first.
				</p>
			</div>
			{isLoading ? (
				<p className="text-muted-foreground">Loading…</p>
			) : isError ? (
				<p role="alert" className="text-destructive">Couldn't load station approvals. Please refresh the page.</p>
			) : !data?.companies.length ? (
				<p className="text-muted-foreground">
					No company needs your decision. Stations are approved by Commercial, Procurement, or the department a contractor works with.
				</p>
			) : (
				<>
					<Input placeholder="Search companies" aria-label="Search companies" value={search} onChange={(e) => setSearch(e.target.value)} />
					{companies.map((company) => (
						<CompanyStationCard key={company.id} company={company} allStations={data.stations} />
					))}
				</>
			)}
		</div>
	);
}
