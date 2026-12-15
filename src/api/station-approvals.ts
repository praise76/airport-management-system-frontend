import { api } from "./client";

export type ApprovalStation = {
	id: string;
	name: string;
	code: string;
	terminalCodes?: string[];
	unitName?: string | null;
	departmentName?: string | null;
	locationDetails?: string | null;
};
export type CompanyStations = {
	id: string;
	organizationName: string;
	stakeholderType: string;
	status: string;
	isVerified: boolean;
	/** Requested stations not yet approved. */
	waiting: number;
	stations: (ApprovalStation & { requested: boolean; approved: boolean })[];
};
export type StationApprovalList = {
	/** The companies the signed-in person may decide for; empty for everyone else. */
	companies: CompanyStations[];
	/** Every airport station, for approving one the company did not ask for. */
	stations: ApprovalStation[];
};

export async function getStationApprovals(): Promise<StationApprovalList> {
	const res = await api.get("/stakeholder-orgs/station-approvals");
	return res.data.data;
}

export async function decideStation(
	companyId: string,
	stationId: string,
	approved: boolean,
): Promise<CompanyStations> {
	const res = await api.put(
		`/stakeholder-orgs/${companyId}/station-approvals/${stationId}`,
		{ approved },
	);
	return res.data.data;
}
