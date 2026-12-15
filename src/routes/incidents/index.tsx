import { createFileRoute } from "@tanstack/react-router";
import { requireStaff } from "@/lib/access";
import { IncidentList } from "@/features/incidents/Workspace";
export const Route = createFileRoute("/incidents/")({
	beforeLoad: requireStaff(),
	component: IncidentList,
});
