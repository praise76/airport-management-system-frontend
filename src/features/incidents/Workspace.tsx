import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { getTerminals } from "@/api/terminals";
import { api } from "@/api/client";
import {
	createIncident,
	getIncident,
	listIncidents,
	actOnIncident,
	incidentTeamOfficers,
} from "@/api/incidents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuthStore } from "@/stores/auth";
import { toast } from "sonner";
type Team = {
	id: string;
	name: string;
	isRegistry?: boolean;
	archivedAt?: string | null;
};
const selectClass =
	"block w-full rounded-md border bg-background p-2 text-foreground";
const pretty = (s: string) => s.replaceAll("_", " ");
const when = (s: string) =>
	new Date(s).toLocaleString("en-GB", { timeZone: "Africa/Lagos" });
function useActor() {
	const user = useAuthStore((s) => s.user);
	return `${user?.organizationId}:${user?.userId ?? user?.id}`;
}
function useTeams() {
	return useQuery({
		queryKey: ["incident-teams", useActor()],
		queryFn: async () =>
			((await api.get("/departments")).data.data as Team[]).filter(
				(t) => !t.isRegistry && !t.archivedAt,
			),
	});
}
export function IncidentList() {
	const actor = useActor(),
		client = useQueryClient();
	const [status, S] = useState("unresolved"),
		[page, P] = useState(1),
		[showNew, N] = useState(false);
	const query = useQuery({
		queryKey: ["incidents", actor, status, page],
		queryFn: () => listIncidents({ status, page, limit: 30 }),
	});
	return (
		<main className="space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-semibold">Incidents and handovers</h1>
					<p className="text-sm text-muted-foreground">
						Your receiving team's unresolved work stays here across shifts.
						Closed reports retain their full history.
					</p>
				</div>
				<Button onClick={() => N(!showNew)}>Report incident or handover</Button>
			</div>
			{showNew && (
				<NewIncidentForm
					onCreated={() => {
						N(false);
						void client.invalidateQueries({ queryKey: ["incidents"] });
					}}
				/>
			)}
			<label className="block max-w-xs text-sm">
				Status
				<select
					className={selectClass}
					value={status}
					onChange={(e) => {
						S(e.target.value);
						P(1);
					}}
				>
					{[
						"unresolved",
						"all",
						"open",
						"acknowledged",
						"in_progress",
						"blocked",
						"closed",
					].map((s) => (
						<option key={s} value={s}>
							{pretty(s)}
						</option>
					))}
				</select>
			</label>
			{query.isPending ? (
				<p>Loading reports…</p>
			) : query.isError ? (
				<p role="alert">
					Could not load reports.{" "}
					<Button variant="outline" onClick={() => query.refetch()}>
						Retry
					</Button>
				</p>
			) : (
				<>
					<p className="text-sm text-muted-foreground">
						{query.data.pagination.total} reports
					</p>
					{!query.data.data.length && <p>No reports in this view.</p>}
					<div className="space-y-3">
						{query.data.data.map((item) => (
							<Link
								key={item.id}
								to="/incidents/$incidentId"
								params={{ incidentId: item.id }}
								className="block rounded-lg border bg-card p-4 text-card-foreground"
							>
								<div className="flex flex-wrap justify-between gap-2">
									<strong>{item.title}</strong>
									<span className="text-sm">
										{pretty(item.status)}
										{item.priority === "urgent" ? " · urgent" : ""}
									</span>
								</div>
								<p className="mt-1 text-sm text-muted-foreground">
									{item.receivingTeamName} ·{" "}
									{item.ownerName || "Awaiting a named owner"}
									{item.terminalName ? ` · ${item.terminalName}` : ""}
								</p>
								<p className="mt-1 text-xs text-muted-foreground">
									Updated {when(item.updatedAt)}
								</p>
							</Link>
						))}
					</div>
					<div className="flex items-center gap-3">
						<Button
							variant="outline"
							disabled={page === 1}
							onClick={() => P(page - 1)}
						>
							Previous
						</Button>
						<span>
							Page {page} of {Math.max(1, query.data.pagination.totalPages)}
						</span>
						<Button
							variant="outline"
							disabled={!query.data.pagination.hasNext}
							onClick={() => P(page + 1)}
						>
							Next
						</Button>
					</div>
				</>
			)}
		</main>
	);
}
function NewIncidentForm({ onCreated }: { onCreated: () => void }) {
	const actor = useActor(),
		terminals = useQuery({
			queryKey: ["incident-terminals", actor],
			queryFn: getTerminals,
		}),
		[terminal, V] = useState("");
	const teams = useTeams();
	const [title, T] = useState(""),
		[description, D] = useState(""),
		[team, R] = useState(""),
		[category, C] = useState("incident"),
		[priority, U] = useState("normal");
	const mutation = useMutation({
		mutationFn: () =>
			createIncident({
				title,
				description,
				...(terminal ? { terminalId: terminal } : {}),
				receivingDepartmentId: team,
				category: category as "incident" | "patrol" | "handover",
				priority: priority as "normal" | "urgent",
			}),
		onSuccess: () => {
			toast.success("Report delivered to the receiving team");
			onCreated();
		},
		onError: (e: any) => toast.error(e.message || "Could not report this item"),
	});
	return (
		<form
			className="space-y-4 rounded-lg border bg-card p-5"
			onSubmit={(e) => {
				e.preventDefault();
				mutation.mutate();
			}}
		>
			<h2 className="text-lg font-semibold">New report</h2>
			<label className="block text-sm">
				Title
				<Input
					value={title}
					onChange={(e) => T(e.target.value)}
					minLength={3}
					maxLength={300}
					required
				/>
			</label>
			<label className="block text-sm">
				Description
				<Textarea
					value={description}
					onChange={(e) => D(e.target.value)}
					minLength={5}
					maxLength={10000}
					required
				/>
			</label>
			<label className="block text-sm">
				Terminal (if applicable)
				<select
					className={selectClass}
					value={terminal}
					onChange={(e) => V(e.target.value)}
				>
					<option value="">Airport-wide or unspecified</option>
					{terminals.data?.map((t) => (
						<option key={t.id} value={t.id}>
							{t.terminalName} ({t.terminalCode})
						</option>
					))}
				</select>
			</label>
			<div className="grid gap-3 sm:grid-cols-3">
				<label className="text-sm">
					Report type
					<select
						className={selectClass}
						value={category}
						onChange={(e) => C(e.target.value)}
					>
						<option value="incident">Incident</option>
						<option value="handover">Team handover</option>
						<option value="patrol">Patrol report</option>
					</select>
				</label>
				<label className="text-sm">
					Receiving team
					<select
						className={selectClass}
						value={team}
						onChange={(e) => R(e.target.value)}
						required
					>
						<option value="">Choose the receiving team</option>
						{teams.data?.map((t) => (
							<option key={t.id} value={t.id}>
								{t.name}
							</option>
						))}
					</select>
				</label>
				<label className="text-sm">
					Priority
					<select
						className={selectClass}
						value={priority}
						onChange={(e) => U(e.target.value)}
					>
						<option value="normal">Normal</option>
						<option value="urgent">Urgent</option>
					</select>
				</label>
			</div>
			<Button disabled={mutation.isPending || !team || teams.isError}>
				Send report
			</Button>
			{teams.isError && <p role="alert">Could not load receiving teams.</p>}
		</form>
	);
}
export function IncidentDetail({ id }: { id: string }) {
	const actor = useActor(),
		client = useQueryClient(),
		teams = useTeams();
	const [note, N] = useState(""),
		[move, M] = useState(false),
		[team, T] = useState(""),
		[owner, O] = useState("");
	const query = useQuery({
		queryKey: ["incident", actor, id],
		queryFn: () => getIncident(id),
	});
	const officers = useQuery({
		queryKey: ["incident-officers", actor, team],
		queryFn: () => incidentTeamOfficers(team),
		enabled: move && !!team,
	});
	const mutation = useMutation({
		mutationFn: (action: string) =>
			actOnIncident(id, {
				action,
				note: note.trim() || undefined,
				...(action === "reassign"
					? { receivingDepartmentId: team, ownerUserId: owner || null }
					: {}),
			}),
		onSuccess: () => {
			N("");
			M(false);
			void client.invalidateQueries({ queryKey: ["incident", actor, id] });
			void client.invalidateQueries({ queryKey: ["incidents"] });
			toast.success("Handover history saved");
		},
		onError: (e: any) =>
			toast.error(e.message || "Could not update this incident"),
	});
	if (query.isPending) return <p>Loading incident…</p>;
	if (query.isError)
		return (
			<p role="alert">
				This report is unavailable to your account.{" "}
				<Link to="/incidents">Back to reports</Link>
			</p>
		);
	const item = query.data,
		access = item.permissions!;
	const act = (action: string) => mutation.mutate(action);
	return (
		<main className="mx-auto max-w-4xl space-y-5">
			<Link className="text-primary underline" to="/incidents">
				Back to incidents and handovers
			</Link>
			<header className="space-y-2">
				<h1 className="text-2xl font-semibold">{item.title}</h1>
				<p>
					{pretty(item.status)} · {pretty(item.category)} · {item.priority}
				</p>
				<p className="text-sm text-muted-foreground">
					Receiving team: {item.receivingTeamName} · Owner:{" "}
					{item.ownerName || "Awaiting acknowledgement"}
				</p>
				<p className="text-xs text-muted-foreground">
					Record ID: {item.id} · Reported {when(item.createdAt)} by{" "}
					{item.reporterName || "Former staff member"}
				</p>
				<p className="whitespace-pre-wrap rounded-lg border bg-card p-4">
					{item.description}
				</p>
			</header>
			<section className="space-y-3 rounded-lg border p-4">
				<h2 className="font-semibold">Update this handover</h2>
				<label className="block text-sm">
					Handover note or reason
					<Textarea
						value={note}
						onChange={(e) => N(e.target.value)}
						maxLength={10000}
						placeholder="Record the work, next action, closure reason or why this must be reopened"
					/>
				</label>
				<div className="flex flex-wrap gap-2">
					{access.canAcknowledge && (
						<Button
							disabled={mutation.isPending}
							onClick={() => act("acknowledge")}
						>
							Acknowledge and take ownership
						</Button>
					)}
					{access.canWork && (
						<>
							<Button
								variant="outline"
								disabled={mutation.isPending || item.status === "in_progress"}
								onClick={() => act("start")}
							>
								Work in progress
							</Button>
							<Button
								variant="outline"
								disabled={
									mutation.isPending ||
									note.trim().length < 3 ||
									item.status === "blocked"
								}
								onClick={() => act("block")}
							>
								Mark blocked
							</Button>
						</>
					)}
					{access.canClose && (
						<Button
							disabled={mutation.isPending || note.trim().length < 3}
							onClick={() => act("close")}
						>
							Close incident
						</Button>
					)}
					{access.canReopen && (
						<Button
							disabled={mutation.isPending || note.trim().length < 3}
							onClick={() => act("reopen")}
						>
							Reopen incident
						</Button>
					)}
					{access.canReassign && (
						<Button
							variant="outline"
							onClick={() => {
								T(item.receivingDepartmentId);
								O(item.ownerUserId || "");
								M(!move);
							}}
						>
							Reassign handover
						</Button>
					)}
					<Button
						variant="outline"
						disabled={mutation.isPending || note.trim().length < 3}
						onClick={() => act("note")}
					>
						Save note
					</Button>
				</div>
				{move && (
					<div className="space-y-3 rounded border p-3">
						<label className="block text-sm">
							New receiving team
							<select
								className={selectClass}
								value={team}
								onChange={(e) => {
									T(e.target.value);
									O("");
								}}
							>
								{teams.data?.map((t) => (
									<option key={t.id} value={t.id}>
										{t.name}
									</option>
								))}
							</select>
						</label>
						<label className="block text-sm">
							New owner
							<select
								className={selectClass}
								value={owner}
								onChange={(e) => O(e.target.value)}
							>
								<option value="">Receiving team to acknowledge</option>
								{officers.data?.map((p) => (
									<option key={p.id} value={p.id}>
										{p.firstName} {p.lastName}
									</option>
								))}
							</select>
						</label>
						<p className="text-xs text-muted-foreground">
							The receiving owner must acknowledge after reassignment. The
							earlier team retains the history.
						</p>
						<Button
							disabled={
								mutation.isPending ||
								!team ||
								note.trim().length < 3 ||
								officers.isError
							}
							onClick={() => act("reassign")}
						>
							Confirm reassignment
						</Button>
					</div>
				)}
			</section>
			<section className="space-y-3">
				<h2 className="text-lg font-semibold">Handover history</h2>
				{item.events?.map((event) => (
					<article key={event.id} className="rounded-lg border bg-card p-4">
						<p className="font-medium">
							{event.actorName} · {pretty(event.action)}
						</p>
						<p className="text-xs text-muted-foreground">
							{when(event.createdAt)}
							{event.fromStatus !== event.toStatus
								? ` · ${pretty(event.fromStatus || "new")} → ${pretty(event.toStatus || "")}`
								: ""}
						</p>
						{event.fromDepartmentId !== event.toDepartmentId &&
							event.toDepartmentId && (
								<p className="text-sm text-muted-foreground">
									Receiving team:{" "}
									{teams.data?.find((t) => t.id === event.toDepartmentId)
										?.name || "Recorded team"}
								</p>
							)}
						{event.note && (
							<p className="mt-2 whitespace-pre-wrap text-sm">{event.note}</p>
						)}
					</article>
				))}
			</section>
		</main>
	);
}
