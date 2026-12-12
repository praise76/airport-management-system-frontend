// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const { access, checklist } = vi.hoisted(() => ({
	access: { data: { canReview: true }, isLoading: false, isError: false },
	checklist: vi.fn(() => ({
		data: { ready: true, items: [], additional: [] },
	})),
}));
vi.mock("@/hooks/stakeholder-documents", () => ({
	useStakeholderDocumentAccess: () => access,
	useDocumentChecklist: checklist,
	useReviewStakeholderDocument: () => ({ mutate: vi.fn() }),
	useOrgDocumentHistory: () => ({ data: [] }),
}));
vi.mock("@/stores/auth", () => ({
	useAuthStore: (select: any) =>
		select({
			user: { userId: "hod", role: "hod", canManageStakeholders: false },
		}),
}));
vi.mock("./useDocumentFileViewer", () => ({
	useDocumentFileViewer: () => ({
		open: vi.fn(),
		close: vi.fn(),
		dialog: null,
	}),
}));
import { CompanyDocumentsReview } from "./CompanyDocumentsReview";
afterEach(cleanup);
beforeEach(() => {
	vi.clearAllMocks();
	access.data = { canReview: true };
	access.isLoading = false;
	access.isError = false;
});
it("uses server-confirmed Commercial HOD document authority without a reviewer flag", () => {
	render(<CompanyDocumentsReview orgId="company-1" />);
	expect(checklist).toHaveBeenCalledWith("company-1");
	expect(screen.queryByText(/Ask an administrator/)).toBeNull();
});
it("keeps company documents disabled when the server denies reviewer authority", () => {
	access.data = { canReview: false };
	render(<CompanyDocumentsReview orgId="company-1" />);
	expect(checklist).toHaveBeenCalledWith("");
	expect(screen.getByText(/Ask an administrator/)).toBeTruthy();
});
