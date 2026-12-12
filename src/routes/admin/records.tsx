import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { requireStaff } from "@/lib/access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
export const Route = createFileRoute("/admin/records")({
	beforeLoad: requireStaff(["SUPER_ADMIN"]),
	component: Records,
});
function Records() {
	const [type, T] = useState("tasks"),
		[id, I] = useState(""),
		[selected, S] = useState(""),
		[reason, R] = useState("");
	const client = useQueryClient();
	const types = useQuery({
		queryKey: ["record-types"],
		queryFn: async () =>
			(await api.get("/admin/records/types")).data.data as Array<{
				type: string;
				operation: string;
			}>,
	});
	const preview = useQuery({
		queryKey: ["record-preview", type, selected],
		queryFn: async () =>
			(await api.get(`/admin/records/${type}/${selected}`)).data.data,
		enabled: !!selected,
	});
	const change = useMutation({
		mutationFn: async (restore: boolean) =>
			restore
				? api.post(`/admin/records/${type}/${selected}/restore`, { reason })
				: api.delete(`/admin/records/${type}/${selected}`, {
						data: { reason },
					}),
		onSuccess: () => {
			toast.success("Record updated; audit saved");
			R("");
			void client.invalidateQueries({ queryKey: ["record-preview"] });
			void client.invalidateQueries({ queryKey: ["tasks"] });
			void client.invalidateQueries({ queryKey: ["documents"] });
		},
		onError: (e: any) => toast.error(e?.message || "Could not update record"),
	});
	const record = preview.data?.record,
		operation = preview.data?.operation;
	const archived =
		record?.status === "archived" ||
		(type === "staff" && record?.isActive === false);
	return (
		<main className="mx-auto max-w-3xl space-y-5">
			<h1 className="text-2xl font-semibold">Record maintenance</h1>
			<p>
				Super administrators can archive tasks and documents, deactivate staff,
				or delete other records. Every change records your reason and the
				previous state.
			</p>
			<form
				className="space-y-3"
				onSubmit={(e) => {
					e.preventDefault();
					S(id.trim());
					R("");
				}}
			>
				<label className="block">
					Record type
					<select
						className="ml-3 rounded border bg-background p-2"
						value={type}
						onChange={(e) => {
							T(e.target.value);
							S("");
						}}
					>
						{types.data?.map((row) => (
							<option key={row.type} value={row.type}>
								{row.type.replaceAll("-", " ")}
							</option>
						))}
					</select>
				</label>
				<label className="block">
					Record ID
					<Input
						value={id}
						onChange={(e) => I(e.target.value)}
						required
						placeholder="Record identifier from the item's details"
					/>
				</label>
				<Button disabled={types.isError}>Find record</Button>
			</form>
			{preview.isError && (
				<p role="alert">Record not found or unavailable to your airport.</p>
			)}
			{record && (
				<section className="rounded border p-5 space-y-4">
					<h2 className="font-semibold">
						{record.title ||
							record.subject ||
							record.organizationName ||
							record.firstName ||
							type}
					</h2>
					<p>
						Status:{" "}
						{record.status ||
							(record.isActive === false ? "Inactive" : "Available")}
					</p>
					<p className="text-sm">ID: {record.id}</p>
					{operation === "delete" && (
						<p className="text-destructive">
							Deletion is permanent and can remove related records. Review this
							record before proceeding. Approved leave must be cancelled first.
						</p>
					)}
					<label className="block">
						Reason
						<Input
							value={reason}
							onChange={(e) => R(e.target.value)}
							minLength={3}
							maxLength={2000}
						/>
					</label>
					<Button
						variant={archived ? "outline" : "destructive"}
						disabled={reason.trim().length < 3 || change.isPending}
						onClick={() => {
							if (
								operation === "delete" &&
								!window.confirm(
									"Permanently delete this record and any dependent records?",
								)
							)
								return;
							change.mutate(archived);
						}}
					>
						{archived
							? "Restore record"
							: operation === "archive"
								? "Archive record"
								: operation === "deactivate"
									? "Deactivate staff"
									: "Delete record"}
					</Button>
				</section>
			)}
		</main>
	);
}
