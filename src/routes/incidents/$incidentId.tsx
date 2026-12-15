import { createFileRoute } from "@tanstack/react-router";
import { requireStaff } from "@/lib/access";
import { IncidentDetail } from "@/features/incidents/Workspace";
export const Route = createFileRoute("/incidents/$incidentId")({
	beforeLoad: requireStaff(),
	component: Page,
});
function Page() {
	const { incidentId } = Route.useParams();
	return <IncidentDetail id={incidentId} />;
}
