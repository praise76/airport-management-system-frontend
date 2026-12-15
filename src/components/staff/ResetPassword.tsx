import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/api/client";
import { useAuthStore } from "@/stores/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
export function ResetStaffPassword({
	staffId,
	name,
}: {
	staffId: string;
	name: string;
}) {
	const user = useAuthStore((s) => s.user);
	const [password, P] = useState(""),
		[confirmation, C] = useState(""),
		[reason, R] = useState("");
	const reset = useMutation({
		mutationFn: () =>
			api.post(`/admin/staff/${staffId}/reset-password`, { password, reason }),
		onSuccess: () => {
			P("");
			C("");
			R("");
			toast.success("Password reset. The employee must change it at sign-in.");
		},
		onError: (error: any) =>
			toast.error(error.message || "Could not reset the password"),
	});
	if (
		String(user?.role).toLowerCase() !== "super_admin" ||
		(user?.userId ?? user?.id) === staffId
	)
		return null;
	return (
		<section className="mt-6 space-y-4 rounded-lg border bg-card p-5">
			<h2 className="text-lg font-semibold">Reset staff password</h2>
			<p className="text-sm text-muted-foreground">
				Set a temporary password for {name}. Existing sessions will end and the
				employee must choose a new password at the next sign-in.
			</p>
			<form
				className="space-y-3"
				onSubmit={(e) => {
					e.preventDefault();
					reset.mutate();
				}}
			>
				<label className="block text-sm">
					Temporary password
					<Input
						type="password"
						autoComplete="new-password"
						value={password}
						onChange={(e) => P(e.target.value)}
						minLength={8}
						maxLength={100}
						required
					/>
				</label>
				<label className="block text-sm">
					Confirm temporary password
					<Input
						type="password"
						autoComplete="new-password"
						value={confirmation}
						onChange={(e) => C(e.target.value)}
						required
					/>
				</label>
				{confirmation && confirmation !== password && (
					<p role="alert" className="text-sm text-destructive">
						The passwords do not match.
					</p>
				)}
				<label className="block text-sm">
					Reason for password reset
					<Input
						value={reason}
						onChange={(e) => R(e.target.value)}
						minLength={3}
						maxLength={2000}
						required
					/>
				</label>
				<Button
					type="submit"
					disabled={
						reset.isPending ||
						password.length < 8 ||
						password !== confirmation ||
						reason.trim().length < 3
					}
				>
					Reset password and end sessions
				</Button>
			</form>
		</section>
	);
}
