import { api } from "./client";
export type IncidentStatus =
	| "open"
	| "acknowledged"
	| "in_progress"
	| "blocked"
	| "closed";
export type IncidentEvent = {
	id: string;
	action: string;
	actorName: string;
	actorUserId: string | null;
	note: string | null;
	fromStatus: string | null;
	toStatus: string | null;
	fromDepartmentId: string | null;
	toDepartmentId: string | null;
	createdAt: string;
};
export type Incident = {
	id: string;
	title: string;
	description: string;
	category: "incident" | "patrol" | "handover";
	priority: "normal" | "urgent";
	status: IncidentStatus;
	terminalId: string | null;
	terminalName?: string | null;
	receivingDepartmentId: string;
	receivingTeamName?: string;
	ownerUserId: string | null;
	ownerName?: string | null;
	reporterName?: string | null;
	createdAt: string;
	updatedAt: string;
	acknowledgedAt: string | null;
	closedAt: string | null;
	events?: IncidentEvent[];
	permissions?: {
		canAcknowledge: boolean;
		canWork: boolean;
		canReassign: boolean;
		canClose: boolean;
		canReopen: boolean;
		canComment: boolean;
	};
};
export type NewIncident = {
	title: string;
	description: string;
	category?: "incident" | "patrol" | "handover";
	priority?: "normal" | "urgent";
	terminalId?: string;
	receivingUserId?: string;
	receivingDepartmentId?: string;
	recipientIds?: string[];
};
export async function createIncident(input: NewIncident): Promise<Incident> {
	return (await api.post("/incidents", input)).data.data;
}
export async function getIncident(id: string): Promise<Incident> {
	return (await api.get(`/incidents/${id}`)).data.data;
}
export async function listIncidents(params: {
	status: string;
	page: number;
	limit?: number;
}) {
	return (await api.get("/incidents", { params })).data as {
		data: Incident[];
		pagination: {
			total: number;
			page: number;
			totalPages: number;
			hasNext: boolean;
		};
	};
}
export async function actOnIncident(
	id: string,
	input: {
		action: string;
		note?: string;
		receivingDepartmentId?: string;
		ownerUserId?: string | null;
	},
): Promise<Incident> {
	return (await api.post(`/incidents/${id}/actions`, input)).data.data;
}
export async function incidentTeamOfficers(
	teamId: string,
): Promise<{ id: string; firstName: string; lastName: string }[]> {
	return (await api.get(`/incidents/teams/${teamId}/officers`)).data.data;
}
