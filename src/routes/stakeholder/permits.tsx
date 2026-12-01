import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import {
	Plus,
	Search,
	Filter,
	Clock,
	CheckCircle2,
	XCircle,
	Shield,
	User,
	Calendar,
	MapPin,
	Loader2,
	AlertCircle,
	Eye,
	CreditCard,
	BadgeCheck,
	Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CurrentlyWith, TrailSection } from "@/components/stakeholders/PermitTrail";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
	DialogFooter,
} from "@/components/ui/dialog";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	useStakeholderPermits,
	useCreateStakeholderPermits,
	useSponsorDepartments,
	useStakeholderOrg,
} from "@/hooks/stakeholder-portal";
import {
	MAX_PEOPLE_PER_APPLICATION,
	type PermitPerson,
	cleanPeople,
	duplicateNames,
} from "@/api/stakeholder-portal";
import type { StakeholderPermit, PermitStatus, AccessLevel } from "@/types/stakeholder-portal";

import { useAuthStore } from "@/stores/auth";
import { clearDraft, draftKey, loadDraft, saveDraft } from "@/lib/formDraft";

export const Route = createFileRoute("/stakeholder/permits")({
	component: PermitsPage,
});

// The server accepts exactly these permit types.
const permitTypes = [
	{ value: "permanent_staff", label: "Permanent Staff" },
	{ value: "temporary", label: "Temporary Worker" },
	{ value: "visitor", label: "Visitor" },
	{ value: "vehicle", label: "Vehicle" },
	{ value: "crew", label: "Crew" },
];

// A permit carries one access level (the server has no per-area permits).
const accessLevels: { value: AccessLevel; label: string; hint: string }[] = [
	{ value: "landside", label: "Landside", hint: "Public areas outside the security line" },
	{ value: "airside", label: "Airside", hint: "Terminal airside and the apron" },
	{ value: "restricted", label: "Restricted areas", hint: "Fuel depot, control areas and similar" },
	{ value: "all_areas", label: "All areas", hint: "Landside, airside and restricted" },
];

function getStatusBadge(status: PermitStatus) {
	const config: Record<
		PermitStatus,
		{ label: string; className: string; icon: React.ReactNode }
	> = {
		pending: {
			label: "Pending",
			className: "bg-amber-500/20 text-amber-400 border-amber-500/30",
			icon: <Clock className="h-3 w-3" />,
		},
		approved: {
			label: "Approved",
			className: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
			icon: <CheckCircle2 className="h-3 w-3" />,
		},
		rejected: {
			label: "Rejected",
			className: "bg-red-500/20 text-red-400 border-red-500/30",
			icon: <XCircle className="h-3 w-3" />,
		},
		expired: {
			label: "Expired",
			className: "bg-gray-500/20 text-gray-400 border-gray-500/30",
			icon: <Clock className="h-3 w-3" />,
		},
	};

	const { label, className, icon } = config[status] || config.pending;

	return (
		<Badge
			variant="outline"
			className={`${className} flex items-center gap-1.5`}
		>
			{icon}
			{label}
		</Badge>
	);
}

type PermitDraft = {
	people: PermitPerson[];
	formData: {
		permitType: string;
		validFrom: string;
		validUntil: string;
		accessLevel: AccessLevel | "";
	};
	sponsor: string;
	/** Pressed "send" while offline: send it as soon as the phone is back online (test pack 53). */
	queued?: boolean;
};

function PermitsPage() {
	const { user } = useAuthStore();
	const orgId = user?.organizationId || "";

	const [search, setSearch] = useState("");
	const [statusFilter, setStatusFilter] = useState<string>("all");
	const [showCreateDialog, setShowCreateDialog] = useState(false);
	const [showDetailDialog, setShowDetailDialog] = useState(false);
	const [selectedPermit, setSelectedPermit] =
		useState<StakeholderPermit | null>(null);

	// Form state
	const blankPerson = (): PermitPerson => ({ personName: "", personDesignation: "" });
	// An unfinished application is kept on this device (test pack 53: lost when the phone went
	// offline or the page reloaded), and cleared once it is sent.
	const draftId = draftKey("permit-application", orgId);
	const [draft] = useState(() => loadDraft<PermitDraft>(draftId));
	// One application can cover several people; each gets their own permit.
	const [people, setPeople] = useState<PermitPerson[]>(
		draft?.people?.length ? draft.people : [blankPerson()],
	);
	const named = cleanPeople(people);
	const duplicates = duplicateNames(named);
	const setPerson = (i: number, patch: Partial<PermitPerson>) =>
		setPeople((prev) => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
	const [formData, setFormData] = useState(
		draft?.formData ?? {
			permitType: "",
			validFrom: "",
			validUntil: "",
			accessLevel: "" as AccessLevel | "",
		},
	);

	// Data fetching
	const { data: permitsData, isLoading } = useStakeholderPermits(orgId, {
		status: statusFilter !== "all" ? statusFilter : undefined,
	});
	const createPermit = useCreateStakeholderPermits(orgId);
	// Contractors name the department they work for; its HOD confirms them with a letter of introduction.
	const { data: company } = useStakeholderOrg(orgId);
	const isContractor = company?.stakeholderType === "contractor";
	const sponsors = useSponsorDepartments(isContractor);
	const [sponsor, setSponsor] = useState(draft?.sponsor ?? "");
	useEffect(() => {
		const typed =
			people.some((p) => p.personName.trim() || p.personDesignation?.trim()) ||
			Object.values(formData).some(Boolean) ||
			!!sponsor.trim();
		if (typed)
			saveDraft<PermitDraft>(draftId, {
				people,
				formData,
				sponsor,
				queued: loadDraft<PermitDraft>(draftId)?.queued,
			});
		else clearDraft(draftId);
	}, [draftId, people, formData, sponsor]);

	const permits = permitsData?.data ?? [];

	// Filter permits
	const filteredPermits = useMemo(() => {
		return permits.filter((permit) => {
			const matchesSearch =
				permit.personName.toLowerCase().includes(search.toLowerCase()) ||
				permit.permitNumber.toLowerCase().includes(search.toLowerCase());
			return matchesSearch;
		});
	}, [permits, search]);

	// Stats
	const stats = useMemo(() => {
		return {
			total: permits.length,
			active: permits.filter((p) => p.status === "approved" && p.isActive)
				.length,
			pending: permits.filter((p) => p.status === "pending").length,
			expired: permits.filter((p) => p.status === "expired").length,
		};
	}, [permits]);

	const handleCreatePermit = async () => {
		if (
			!formData.permitType ||
			named.length === 0 ||
			(isContractor && !sponsor.trim()) ||
			!formData.validFrom ||
			!formData.validUntil ||
			!formData.accessLevel
		)
			return;
		if (duplicates.length > 0) {
			toast.error(`${duplicates.join(", ")} ${duplicates.length === 1 ? "is" : "are"} listed more than once.`);
			return;
		}
		// QA finding STK-02: a permit valid from 31 Dec until 15 Nov was accepted and approved.
		if (formData.validUntil < formData.validFrom) {
			toast.error("“Valid Until” must be on or after “Valid From”.");
			return;
		}

		if (!navigator.onLine) {
			saveDraft<PermitDraft>(draftId, { people, formData, sponsor, queued: true });
			setShowCreateDialog(false);
			toast.info(
				"You're offline. The application is saved on this phone and will be sent as soon as you're back online.",
			);
			return;
		}
		await sendApplication({ people, formData, sponsor });
	};

	// Send an application (typed now, or saved while offline). Anyone the server refuses is kept
	// in the form so they can be corrected and sent again.
	const sendApplication = async (d: PermitDraft): Promise<boolean> => {
		const { failed } = await createPermit.mutateAsync({
			shared: {
				permitType: d.formData.permitType,
				validFrom: d.formData.validFrom,
				validUntil: d.formData.validUntil,
				accessLevel: d.formData.accessLevel as AccessLevel,
				...(isContractor
					? sponsors.data
						? {
								sponsorDepartmentId: d.sponsor,
								sponsorDepartmentName:
									sponsors.data.find((x) => x.id === d.sponsor)?.name ?? d.sponsor,
							}
						: { sponsorDepartmentName: d.sponsor.trim() }
					: {}),
			},
			people: cleanPeople(d.people),
		});
		if (failed.length > 0) {
			setPeople(failed.map((f) => ({ ...f.person, personDesignation: f.person.personDesignation ?? "" })));
			saveDraft<PermitDraft>(draftId, { ...d, queued: false });
			return false;
		}
		setShowCreateDialog(false);
		setPeople([blankPerson()]);
		setFormData({ permitType: "", validFrom: "", validUntil: "", accessLevel: "" });
		setSponsor("");
		clearDraft(draftId);
		return true;
	};

	// An application saved while offline is sent when the connection comes back (or on the next
	// visit, if the page was closed). The company's details must have loaded first.
	useEffect(() => {
		if (!orgId || !company || (isContractor && sponsors.isLoading)) return;
		let sending = false;
		const trySend = async () => {
			const d = loadDraft<PermitDraft>(draftId);
			if (!d?.queued || sending || !navigator.onLine) return;
			sending = true;
			try {
				if (await sendApplication(d))
					toast.success("Your permit application, saved while you were offline, has been sent.");
				else toast.error("Some names in your saved application were refused. Check the form and send again.");
			} catch {
				toast.error("Your saved application could not be sent yet. It stays on this phone; we'll try again.");
			} finally {
				sending = false;
			}
		};
		trySend();
		window.addEventListener("online", trySend);
		return () => window.removeEventListener("online", trySend);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [draftId, orgId, company, isContractor, sponsors.data, sponsors.isLoading]);

	return (
		<div className="min-h-screen bg-linear-to-br from-slate-900 via-slate-800 to-slate-900 p-6">
			<div className="max-w-7xl mx-auto space-y-6">
				{/* Header */}
				<div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
					<div>
						<h1 className="text-3xl font-bold text-white flex items-center gap-3">
							<Shield className="h-8 w-8 text-emerald-400" />
							Access Permits
						</h1>
						<p className="text-slate-400 mt-1">
							Apply for and manage access permits for your personnel
						</p>
					</div>
					<Button
						onClick={() => setShowCreateDialog(true)}
						className="bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white border-0"
					>
						<Plus className="h-4 w-4 mr-2" />
						Apply for Permit
					</Button>
				</div>

				{/* Stats Cards */}
				<div className="grid grid-cols-2 md:grid-cols-4 gap-4">
					{[
						{
							label: "Total Permits",
							value: stats.total,
							icon: CreditCard,
							color: "from-slate-500 to-slate-600",
						},
						{
							label: "Active",
							value: stats.active,
							icon: BadgeCheck,
							color: "from-emerald-500 to-emerald-600",
						},
						{
							label: "Pending",
							value: stats.pending,
							icon: Clock,
							color: "from-amber-500 to-amber-600",
						},
						{
							label: "Expired",
							value: stats.expired,
							icon: XCircle,
							color: "from-red-500 to-red-600",
						},
					].map((stat) => (
						<div
							key={stat.label}
							className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-4"
						>
							<div className="flex items-center gap-3">
								<div
									className={`w-10 h-10 bg-gradient-to-br ${stat.color} rounded-lg flex items-center justify-center`}
								>
									<stat.icon className="h-5 w-5 text-white" />
								</div>
								<div>
									<p className="text-slate-400 text-sm">{stat.label}</p>
									<p className="text-2xl font-bold text-white">{stat.value}</p>
								</div>
							</div>
						</div>
					))}
				</div>

				{/* Filters */}
				<div className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-4">
					<div className="flex flex-col md:flex-row gap-4">
						<div className="flex-1 relative">
							<Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
							<Input
								placeholder="Search by name or permit number..."
								value={search}
								onChange={(e) => setSearch(e.target.value)}
								className="pl-10 bg-slate-800/50 border-slate-700 text-white"
							/>
						</div>
						<Select value={statusFilter} onValueChange={setStatusFilter}>
							<SelectTrigger className="w-full md:w-48 bg-slate-800/50 border-slate-700 text-white">
								<Filter className="h-4 w-4 mr-2" />
								<SelectValue placeholder="Status" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">All Status</SelectItem>
								<SelectItem value="pending">Pending</SelectItem>
								<SelectItem value="approved">Approved</SelectItem>
								<SelectItem value="rejected">Rejected</SelectItem>
								<SelectItem value="expired">Expired</SelectItem>
							</SelectContent>
						</Select>
					</div>
				</div>

				{/* Permits List */}
				<div className="space-y-4">
					{isLoading ? (
						<div className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-12 text-center">
							<Loader2 className="h-8 w-8 text-emerald-400 mx-auto animate-spin mb-4" />
							<p className="text-slate-400">Loading permits...</p>
						</div>
					) : filteredPermits.length === 0 ? (
						<div className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-12 text-center">
							<AlertCircle className="h-12 w-12 text-slate-500 mx-auto mb-4" />
							<h3 className="text-lg font-semibold text-white mb-2">
								No Permits Found
							</h3>
							<p className="text-slate-400 mb-4">
								{search
									? "Try adjusting your search or filters"
									: "Start by applying for your first permit"}
							</p>
							<Button
								onClick={() => setShowCreateDialog(true)}
								className="bg-emerald-500 hover:bg-emerald-600"
							>
								<Plus className="h-4 w-4 mr-2" />
								Apply for Permit
							</Button>
						</div>
					) : (
						<div className="grid gap-4">
							{filteredPermits.map((permit) => (
								<div
									key={permit.id}
									className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-4 hover:bg-white/10 transition-colors cursor-pointer"
									onClick={() => {
										setSelectedPermit(permit);
										setShowDetailDialog(true);
									}}
								>
									<div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
										<div className="flex items-start gap-4">
											<div className="w-14 h-14 bg-gradient-to-br from-emerald-500/20 to-teal-500/20 rounded-xl flex items-center justify-center border border-emerald-500/30">
												<User className="h-6 w-6 text-emerald-400" />
											</div>
											<div>
												<h3 className="text-white font-medium">
													{permit.personName}
												</h3>
												<p className="text-sm text-slate-400">
													{permit.personDesignation || "Staff Member"}
												</p>
												<div className="flex flex-wrap items-center gap-2 mt-2">
													{getStatusBadge(permit.status)}
													<Badge
														variant="outline"
														className="border-slate-600 text-slate-300"
													>
														{
															permitTypes.find(
																(t) => t.value === permit.permitType,
															)?.label
														}
													</Badge>
												</div>
											</div>
										</div>
										<div className="flex items-center gap-4">
											<div className="text-right text-sm">
												<p className="text-slate-400 flex items-center gap-1">
													<Calendar className="h-3 w-3" />
													Valid From
												</p>
												<p className="text-white">
													{new Date(permit.validFrom).toLocaleDateString()}
												</p>
											</div>
											<div className="text-right text-sm">
												<p className="text-slate-400">Valid Until</p>
												<p className="text-white">
													{new Date(permit.validUntil).toLocaleDateString()}
												</p>
											</div>
											<Button
												size="sm"
												variant="outline"
												className="border-slate-700 text-slate-300"
											>
												<Eye className="h-4 w-4" />
											</Button>
										</div>
									</div>

									{/* Access level, and why FAAN said no if it did */}
									<div className="mt-3 pt-3 border-t border-white/10 space-y-2">
										<p className="text-xs text-slate-400 flex items-center gap-1">
											<MapPin className="h-3 w-3" />
											{accessLevels.find((l) => l.value === permit.accessLevel)?.label ?? "Access level not set"}
										</p>
										{permit.status === "pending" && <CurrentlyWith item={permit} surface="portal" />}
										{permit.status === "rejected" && permit.rejectionReason && (
											<p className="text-sm rounded-md border border-red-500/30 bg-red-500/10 text-red-100 p-2">
												<span className="font-medium">Rejected: </span>
												{permit.rejectionReason}
											</p>
										)}
									</div>
								</div>
							))}
						</div>
					)}
				</div>
			</div>

			{/* Create Permit Dialog */}
			<Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
				<DialogContent className="bg-slate-900 border-slate-800 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
					<DialogHeader>
						<DialogTitle className="text-xl font-semibold">
							Apply for Access Permit
						</DialogTitle>
						<DialogDescription className="text-slate-400">
							Submit a new permit application for personnel access. What you
							type is kept on this device until you submit it.
						</DialogDescription>
					</DialogHeader>

					<div className="space-y-4 py-4">
						<div className="space-y-2">
							<Label className="text-slate-300">Permit Type *</Label>
							<Select
								value={formData.permitType}
								onValueChange={(v) =>
									setFormData((prev) => ({ ...prev, permitType: v }))
								}
							>
								<SelectTrigger className="bg-slate-800 border-slate-700">
									<SelectValue placeholder="Select permit type" />
								</SelectTrigger>
								<SelectContent>
									{permitTypes.map((type) => (
										<SelectItem key={type.value} value={type.value}>
											{type.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						{isContractor && (
							<div className="space-y-2">
								<Label htmlFor="permit-sponsor" className="text-slate-300">Department you are working for *</Label>
								{sponsors.data ? (
									<Select value={sponsor} onValueChange={setSponsor}>
										<SelectTrigger id="permit-sponsor" className="bg-slate-800 border-slate-700">
											<SelectValue placeholder="Choose the department" />
										</SelectTrigger>
										<SelectContent>
											{sponsors.data.map((d) => (
												<SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
											))}
										</SelectContent>
									</Select>
								) : (
									<Input
										id="permit-sponsor"
										value={sponsor}
										onChange={(e) => setSponsor(e.target.value)}
										placeholder="e.g. Environmental Services"
										className="bg-slate-800 border-slate-700"
									/>
								)}
								<p className="text-xs text-slate-400">
									Its Head of Department confirms your company with a letter of introduction before the permit can be approved.
								</p>
							</div>
						)}

						<fieldset className="space-y-2">
							<div className="flex items-center justify-between gap-2">
								<legend className="text-sm font-medium text-slate-300">
									People this application covers *
								</legend>
								<span className="text-xs text-slate-400">
									{named.length} {named.length === 1 ? "person" : "people"}
								</span>
							</div>
							<p className="text-xs text-slate-400">
								Add everyone who needs this permit. Each person gets their own permit with the same type,
								dates and access level.
							</p>
							<ul className="space-y-2">
								{people.map((person, i) => (
									// biome-ignore lint/suspicious/noArrayIndexKey: rows have no identity until submitted
									<li key={i} className="flex items-start gap-2">
										<span className="mt-2.5 w-5 shrink-0 text-right text-xs text-slate-500">{i + 1}.</span>
										<Input
											aria-label={`Person ${i + 1} full name`}
											value={person.personName}
											onChange={(e) => setPerson(i, { personName: e.target.value })}
											placeholder="Full name"
											className="bg-slate-800 border-slate-700"
										/>
										<Input
											aria-label={`Person ${i + 1} designation`}
											value={person.personDesignation ?? ""}
											onChange={(e) => setPerson(i, { personDesignation: e.target.value })}
											placeholder="Job title (optional)"
											className="bg-slate-800 border-slate-700"
										/>
										<Button
											type="button"
											size="icon"
											variant="ghost"
											aria-label={`Remove person ${i + 1}`}
											disabled={people.length === 1}
											onClick={() => setPeople((prev) => prev.filter((_, idx) => idx !== i))}
											className="shrink-0 text-slate-400 hover:text-red-300"
										>
											<Trash2 className="h-4 w-4" />
										</Button>
									</li>
								))}
							</ul>
							{duplicates.length > 0 && (
								<p role="alert" className="text-xs text-red-300">
									Listed more than once: {duplicates.join(", ")}
								</p>
							)}
							<Button
								type="button"
								size="sm"
								variant="outline"
								disabled={people.length >= MAX_PEOPLE_PER_APPLICATION}
								onClick={() => setPeople((prev) => [...prev, blankPerson()])}
								className="border-emerald-500/50 text-emerald-300"
							>
								<Plus className="h-3 w-3 mr-1" />
								Add another person
							</Button>
							{people.length >= MAX_PEOPLE_PER_APPLICATION && (
								<p className="text-xs text-slate-400">
									Up to {MAX_PEOPLE_PER_APPLICATION} people per application. Submit this one, then start another.
								</p>
							)}
						</fieldset>

						<div className="grid grid-cols-2 gap-4">
							<div className="space-y-2">
								<Label className="text-slate-300">Valid From *</Label>
								<Input
									type="date"
									value={formData.validFrom}
									onChange={(e) =>
										setFormData((prev) => ({
											...prev,
											validFrom: e.target.value,
										}))
									}
									className="bg-slate-800 border-slate-700"
								/>
							</div>
							<div className="space-y-2">
								<Label className="text-slate-300">Valid Until *</Label>
								<Input
									type="date"
									min={formData.validFrom || undefined}
									value={formData.validUntil}
									onChange={(e) =>
										setFormData((prev) => ({
											...prev,
											validUntil: e.target.value,
										}))
									}
									className="bg-slate-800 border-slate-700"
								/>
							</div>
						</div>

						<div className="space-y-2">
							<Label className="text-slate-300">Access level *</Label>
							<p className="text-xs text-slate-500 mb-2">
								Choose the highest level of access these people need
							</p>
							<div className="grid grid-cols-2 gap-2">
								{accessLevels.map((level) => (
									<button
										key={level.value}
										type="button"
										onClick={() => setFormData((prev) => ({ ...prev, accessLevel: level.value }))}
										className={`p-3 rounded-lg border text-left text-sm transition-colors ${
											formData.accessLevel === level.value
												? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400"
												: "bg-slate-800/50 border-slate-700 text-slate-300 hover:bg-slate-800"
										}`}
									>
										<MapPin className="h-4 w-4 mb-1" />
										<span className="block font-medium">{level.label}</span>
										<span className="block text-xs opacity-70">{level.hint}</span>
									</button>
								))}
							</div>
						</div>
					</div>

					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setShowCreateDialog(false)}
							className="border-slate-700 text-slate-300"
						>
							Cancel
						</Button>
						<Button
							onClick={handleCreatePermit}
							disabled={
								!formData.permitType ||
								named.length === 0 ||
								(isContractor && !sponsor.trim()) ||
								duplicates.length > 0 ||
								!formData.validFrom ||
								!formData.validUntil ||
								!formData.accessLevel ||
								createPermit.isPending
							}
							className="bg-emerald-500 hover:bg-emerald-600"
						>
							{createPermit.isPending ? (
								<Loader2 className="h-4 w-4 mr-2 animate-spin" />
							) : (
								<Plus className="h-4 w-4 mr-2" />
							)}
							{named.length > 1 ? `Submit for ${named.length} people` : "Submit Application"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Permit Detail Dialog */}
			<Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
				<DialogContent className="bg-slate-900 border-slate-800 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
					<DialogHeader>
						<DialogTitle className="text-xl font-semibold flex items-center gap-3">
							<Shield className="h-5 w-5 text-emerald-400" />
							Permit Details
						</DialogTitle>
						<DialogDescription className="text-slate-400">
							{selectedPermit?.permitNumber}
						</DialogDescription>
					</DialogHeader>

					{selectedPermit && (
						<div className="space-y-4 py-4">
							<div className="flex items-center gap-3">
								{getStatusBadge(selectedPermit.status)}
								{selectedPermit.isActive && (
									<Badge className="bg-emerald-500/20 text-emerald-400">
										Active
									</Badge>
								)}
							</div>

							<div className="grid grid-cols-2 gap-4">
								{selectedPermit.concessionaireCode && (
									<div className="bg-slate-800/50 rounded-lg p-3 col-span-2">
										<p className="text-slate-400 text-sm">Company code</p>
										<p className="text-white font-medium">{selectedPermit.concessionaireCode}</p>
									</div>
								)}
								<div className="bg-slate-800/50 rounded-lg p-3">
									<p className="text-slate-400 text-sm">Person Name</p>
									<p className="text-white font-medium">
										{selectedPermit.personName}
									</p>
								</div>
								<div className="bg-slate-800/50 rounded-lg p-3">
									<p className="text-slate-400 text-sm">Designation</p>
									<p className="text-white">
										{selectedPermit.personDesignation || "N/A"}
									</p>
								</div>
								<div className="bg-slate-800/50 rounded-lg p-3">
									<p className="text-slate-400 text-sm">Permit Type</p>
									<p className="text-white">
										{
											permitTypes.find(
												(t) => t.value === selectedPermit.permitType,
											)?.label
										}
									</p>
								</div>
								<div className="bg-slate-800/50 rounded-lg p-3">
									<p className="text-slate-400 text-sm">Created</p>
									<p className="text-white">
										{new Date(selectedPermit.createdAt).toLocaleDateString()}
									</p>
								</div>
							</div>

							<div className="bg-slate-800/50 rounded-lg p-4">
								<p className="text-slate-400 text-sm mb-2">Validity Period</p>
								<div className="flex items-center gap-4">
									<div>
										<p className="text-xs text-slate-500">From</p>
										<p className="text-white font-medium">
											{new Date(selectedPermit.validFrom).toLocaleDateString()}
										</p>
									</div>
									<div className="text-slate-600">→</div>
									<div>
										<p className="text-xs text-slate-500">Until</p>
										<p className="text-white font-medium">
											{new Date(selectedPermit.validUntil).toLocaleDateString()}
										</p>
									</div>
								</div>
							</div>

							<div className="bg-slate-800/50 rounded-lg p-4">
								<p className="text-slate-400 text-sm mb-3">Access level</p>
								<Badge variant="secondary" className="bg-emerald-500/20 text-emerald-400">
									<MapPin className="h-3 w-3 mr-1" />
									{accessLevels.find((l) => l.value === selectedPermit.accessLevel)?.label ?? "Not set"}
								</Badge>
							</div>

							<div className="bg-slate-800/50 rounded-lg p-4 space-y-3">
								<p className="text-slate-400 text-sm">Where your application is</p>
								{selectedPermit.status === "pending" && (
									<CurrentlyWith item={selectedPermit} surface="portal" />
								)}
								<TrailSection kind="permits" item={selectedPermit} surface="portal" />
							</div>

							{selectedPermit.status === "approved" && selectedPermit.approvedAt && (
								<div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-4">
									<p className="text-emerald-400 text-sm">Approved</p>
									<p className="text-white">{new Date(selectedPermit.approvedAt).toLocaleDateString()}</p>
								</div>
							)}

							{selectedPermit.status === "rejected" && (
								<div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
									<p className="text-red-300 text-sm font-medium">FAAN rejected this application</p>
									<p className="text-white mt-1">
										{selectedPermit.rejectionReason || "No reason was recorded."}
									</p>
									<p className="text-slate-400 text-sm mt-2">
										You can submit a corrected application with "Apply for Permit".
									</p>
								</div>
							)}
						</div>
					)}

					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setShowDetailDialog(false)}
							className="border-slate-700 text-slate-300"
						>
							Close
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
