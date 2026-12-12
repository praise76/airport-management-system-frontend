// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-router", () => ({
	Link: ({ children }: any) => <a>{children}</a>,
}));
vi.mock("@/hooks/documents", () => ({
	useDocuments: () => ({
		data: {
			data: Array.from({ length: 5 }, (_, i) => ({
				id: String(i),
				subject: `Doc ${i}`,
				status: "pending",
			})),
			pagination: { total: 37 },
		},
	}),
}));
vi.mock("@/hooks/attendance", () => ({
	useAttendanceSummary: () => ({
		data: { checkedIn: 3, totalEmployees: 10, absent: 5, onLeave: 2 },
	}),
}));
vi.mock("@/hooks/certifications", () => ({
	useCertificationTypes: () => ({ data: [] }),
}));
vi.mock("@/hooks/messaging", () => ({
	useUnreadCounts: () => ({ data: { total: 0, byConversation: [] } }),
}));
vi.mock("@/stores/auth", () => ({
	useAuthStore: (select: any) => select({ user: { role: "super_admin" } }),
}));
vi.mock("@/components/ui/stat-tile", () => ({
	StatTile: ({ label, value }: any) => (
		<div>
			{label}
			<output aria-label={label}>{value}</output>
		</div>
	),
}));
import { Overview } from "./Overview";
afterEach(cleanup);
it("shows the total accessible document count rather than the five-row preview", () => {
	render(<Overview />);
	expect(screen.getByRole("status", { name: /Documents/i }).textContent).toBe(
		"37",
	);
});
