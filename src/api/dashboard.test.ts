import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./client";
import {
	getAdminDashboardSummary,
	getHRDashboardSummary,
	getOpsDashboardSummary,
} from "./dashboard";
vi.mock("./client", () => ({ api: { get: vi.fn() } }));
beforeEach(() => vi.clearAllMocks());
describe("dashboard response envelopes", () => {
	it.each([
		[getAdminDashboardSummary, "/dashboard/summary", { totalStaff: 12 }],
		[getHRDashboardSummary, "/dashboard/hr", { staffOnLeaveToday: 2 }],
		[getOpsDashboardSummary, "/dashboard/ops", { todayScheduledShifts: 4 }],
	])("unwraps metric payloads for %s", async (fn, path, payload) => {
		vi.mocked(api.get).mockResolvedValue({
			data: { success: true, data: payload },
		});
		expect(await (fn as () => Promise<unknown>)()).toEqual(payload);
		expect(api.get).toHaveBeenCalledWith(path);
	});
});
