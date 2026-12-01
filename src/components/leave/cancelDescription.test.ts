import { describe, expect, it } from "vitest";
import { cancelDescription } from "./MyApplicationsTable";

const leave = { leaveType: "Annual" as const, startDate: "2026-12-04", endDate: "2026-12-06" };

describe("the leave cancel confirmation", () => {
	it("tells someone with approved leave that days and shifts come back", () => {
		const text = cancelDescription({ ...leave, status: "approved" });
		expect(text).toContain("go back to your balance");
		expect(text).not.toContain("no longer see it");
	});

	it("keeps the pending wording for a request not yet approved", () => {
		expect(cancelDescription({ ...leave, status: "pending" })).toContain("no longer see it");
	});
});
