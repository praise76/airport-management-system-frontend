import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	useCorrectPublishedEntry,
	useAddPublishedRosterEntry,
	useAddRosterEntry,
	useUpdateRosterEntry,
	useDeleteRosterEntry,
	useGetShiftDefinitions,
} from "../api";
import { useTerminals } from "@/hooks/terminals";
import { useGeofenceZones } from "@/hooks/attendance";
import { RosterEntry, ShiftType } from "../types";
import { toast } from "sonner";
import { format } from "date-fns";

interface ManageEntryModalProps {
	correctionMode?: boolean;
	rosterId: string;
	userId: string;
	date: Date;
	existingEntry?: RosterEntry;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	unitDepartmentId?: string; // Passed to filter shifts
}

export function ManageEntryModal({
	correctionMode = false,
	rosterId,
	userId,
	date,
	existingEntry,
	open,
	onOpenChange,
	unitDepartmentId,
}: ManageEntryModalProps) {
	const [reason, setReason] = useState("");
	const correction = useCorrectPublishedEntry();
	const addition = useAddPublishedRosterEntry();
	const [dutyDate, setDutyDate] = useState(format(date, "yyyy-MM-dd"));
	const [shift, setShift] = useState<ShiftType>("morning");
	const [shiftDefinitionId, setShiftDefinitionId] = useState<string>(""); // Selection state
	const [startTime, setStartTime] = useState("08:00");
	const [endTime, setEndTime] = useState("16:00");
	const [position, setPosition] = useState("");
	const [location, setLocation] = useState("");
	const [terminalId, setTerminalId] = useState<string>("");

	const { data: shiftDefinitions } = useGetShiftDefinitions({
		unitDepartmentId,
	});

	const { data: terminals } = useTerminals();
	const { data: zones } = useGeofenceZones();

	const addMutation = useAddRosterEntry();
	const updateMutation = useUpdateRosterEntry();
	const deleteMutation = useDeleteRosterEntry();

	useEffect(() => {
		setReason("");
		setDutyDate(existingEntry?.dutyDate || format(date, "yyyy-MM-dd"));
		if (existingEntry) {
			setShift(existingEntry.shift);
			setShiftDefinitionId(existingEntry.shiftDefinitionId || "custom");
			setStartTime(existingEntry.shiftStartTime?.slice(0, 5) || "08:00");
			setEndTime(existingEntry.shiftEndTime?.slice(0, 5) || "16:00");
			setPosition(existingEntry.dutyPosition || "");
			setLocation(existingEntry.dutyLocation || "");
			setTerminalId((existingEntry as any).terminalId || "");
		} else {
			// Defaults
			setShift("morning");
			setShiftDefinitionId("custom");
			setStartTime("08:00");
			setEndTime("16:00");
			setPosition("");
			setLocation("");
			setTerminalId("");
		}
	}, [existingEntry, open, date]);

	// Handle Shift Definition Selection
	/** Shift type from the preset's name, else from its start hour (05-12 morning, 12-20 afternoon). */
	const inferShiftType = (name?: string, start?: string): string => {
		const n = (name ?? "").toLowerCase();
		if (n.includes("night")) return "night";
		if (n.includes("afternoon") || n.includes("evening")) return "afternoon";
		if (n.includes("morning")) return "morning";
		const h = Number((start ?? "").slice(0, 2));
		if (Number.isFinite(h)) {
			if (h >= 5 && h < 12) return "morning";
			if (h >= 12 && h < 20) return "afternoon";
		}
		return "night";
	};

	const handleShiftSelect = (val: string) => {
		setShiftDefinitionId(val);
		if (val === "custom") return;

		const selected = shiftDefinitions?.find((s) => s.id === val);
		if (selected) {
			setStartTime(selected.startTime?.slice(0, 5) || "08:00");
			setEndTime(selected.endTime?.slice(0, 5) || "16:00");
			// QA finding RST-04: choosing the Afternoon or Night preset left Shift Type on
			// "Morning", so 14:00-22:00 shifts were saved and shown as morning.
			setShift(inferShiftType(selected.name, selected.startTime) as ShiftType);
		}
	};

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		const entryData: any = {
			staffId: userId,
			unitDepartmentId: unitDepartmentId,
			dutyDate: correctionMode ? dutyDate : format(date, "yyyy-MM-dd"),

			shift,
			shiftStartTime: startTime,
			shiftEndTime: endTime,
			dutyPosition: position,
			dutyLocation: location && location !== "none" ? location : undefined,
			terminalId: terminalId && terminalId !== "none" ? terminalId : undefined,
		};

		// Only send if not custom
		if (shiftDefinitionId !== "custom") {
			entryData.shiftDefinitionId = shiftDefinitionId;
		}

		if (existingEntry && correctionMode) {
			correction.mutate(
				{
					rosterId,
					entryId: existingEntry.id,
					reason,
					updates: {
						dutyDate,
						shift,
						shiftStartTime: startTime,
						shiftEndTime: endTime,
						dutyPosition: position,
						dutyLocation: location,
						terminalId: terminalId && terminalId !== "none" ? terminalId : null,
					},
				},
				{
					onSuccess: () => {
						toast.success("Published shift corrected");
						onOpenChange(false);
					},
					onError: (error: any) =>
						toast.error(error?.message || "Could not correct this shift"),
				},
			);
		} else if (correctionMode) {
			addition.mutate(
				{ rosterId, reason, entry: entryData },
				{
					onSuccess: () => {
						toast.success("Future shift added");
						onOpenChange(false);
					},
					onError: (error: any) =>
						toast.error(error?.message || "Could not add this shift"),
				},
			);
		} else if (existingEntry) {
			updateMutation.mutate(
				{ rosterId, entryId: existingEntry.id, updates: entryData },
				{
					onSuccess: () => {
						toast.success("Shift updated");
						onOpenChange(false);
					},
					onError: () => toast.error("Failed to update shift"),
				},
			);
		} else {
			addMutation.mutate(
				{ rosterId, entry: entryData },
				{
					onSuccess: () => {
						toast.success("Shift added");
						onOpenChange(false);
					},
					onError: () => toast.error("Failed to add shift"),
				},
			);
		}
	};

	const handleDelete = () => {
		if (!existingEntry) return;
		if (confirm("Are you sure you want to remove this shift?")) {
			deleteMutation.mutate(
				{ rosterId, entryId: existingEntry.id },
				{
					onSuccess: () => {
						toast.success("Shift removed");
						onOpenChange(false);
					},
				},
			);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-[425px]">
				<DialogHeader>
					<DialogTitle>
						{existingEntry ? "Edit Shift" : "Add Shift"}
					</DialogTitle>
					<DialogDescription>
						{format(date, "EEEE, MMM d, yyyy")}
					</DialogDescription>
				</DialogHeader>
				<form onSubmit={handleSubmit} className="space-y-4">
					{/* Shift Preset Selection */}
					<div className="space-y-2">
						<Label>Shift Preset</Label>
						<Select value={shiftDefinitionId} onValueChange={handleShiftSelect}>
							<SelectTrigger>
								<SelectValue placeholder="Select a preset..." />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="custom">Custom Hours</SelectItem>
								{shiftDefinitions?.map((def) => (
									<SelectItem key={def.id} value={def.id}>
										{def.name} ({def.startTime?.slice(0, 5)} -{" "}
										{def.endTime?.slice(0, 5)})
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					<div className="space-y-2">
						<Label>Shift Type</Label>
						<Select
							value={shift}
							onValueChange={(val) => setShift(val as ShiftType)}
						>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="morning">Morning</SelectItem>
								<SelectItem value="afternoon">Afternoon</SelectItem>
								<SelectItem value="night">Night</SelectItem>
							</SelectContent>
						</Select>
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label>Start Time</Label>
							<Input
								type="time"
								value={startTime}
								onChange={(e) => setStartTime(e.target.value)}
								required
							/>
						</div>
						<div className="space-y-2">
							<Label>End Time</Label>
							<Input
								type="time"
								value={endTime}
								onChange={(e) => setEndTime(e.target.value)}
								required
							/>
						</div>
					</div>
					<div className="space-y-2">
						<Label>Position</Label>
						<Input
							value={position}
							onChange={(e) => setPosition(e.target.value)}
							placeholder="e.g. Supervisor"
						/>
					</div>
					<div className="space-y-2">
						<Label>Location / Zone</Label>
						<Select value={location} onValueChange={setLocation}>
							<SelectTrigger>
								<SelectValue placeholder="Select Location Zone" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="none">None</SelectItem>
								{zones?.map((zone) => (
									<SelectItem key={zone.id} value={zone.id}>
										{zone.name} {zone.type === "circle" ? "(Point)" : "(Area)"}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					<div className="space-y-2">
						<Label>Terminal (Optional)</Label>
						<Select value={terminalId} onValueChange={setTerminalId}>
							<SelectTrigger>
								<SelectValue placeholder="Select Terminal" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="none">None</SelectItem>
								{terminals?.map((t) => (
									<SelectItem key={t.id} value={t.id}>
										{t.terminalName} ({t.terminalCode})
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					{correctionMode && (
						<div className="space-y-2">
							<Label htmlFor="future-duty-date">Shift date</Label>
							<Input
								id="future-duty-date"
								type="date"
								value={dutyDate}
								onChange={(e) => setDutyDate(e.target.value)}
								required
							/>
						</div>
					)}
					{correctionMode && existingEntry && (
						<Button
							type="button"
							variant="destructive"
							disabled={reason.trim().length < 3 || correction.isPending}
							onClick={() =>
								correction.mutate(
									{
										rosterId,
										entryId: existingEntry.id,
										reason,
										updates: { status: "cancelled" },
									},
									{
										onSuccess: () => {
											toast.success("Future shift cancelled");
											onOpenChange(false);
										},
										onError: (error: any) =>
											toast.error(
												error?.message || "Could not cancel this shift",
											),
									},
								)
							}
						>
							Cancel future shift
						</Button>
					)}
					{correctionMode && (
						<div className="space-y-2">
							<Label htmlFor="correction-reason">Reason for correction</Label>
							<Input
								id="correction-reason"
								value={reason}
								onChange={(e) => setReason(e.target.value)}
								required
								minLength={3}
								maxLength={2000}
							/>
						</div>
					)}
					<DialogFooter className="fle sm:justify-between">
						{existingEntry && !correctionMode && (
							<Button
								type="button"
								variant="destructive"
								onClick={handleDelete}
								disabled={deleteMutation.isPending}
							>
								Delete
							</Button>
						)}
						<div className="flex gap-2">
							<Button
								type="button"
								variant="outline"
								onClick={() => onOpenChange(false)}
							>
								Cancel
							</Button>
							<Button
								type="submit"
								disabled={
									addMutation.isPending ||
									updateMutation.isPending ||
									correction.isPending ||
									(correctionMode && reason.trim().length < 3)
								}
							>
								{existingEntry ? "Save Changes" : "Add Shift"}
							</Button>
						</div>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
