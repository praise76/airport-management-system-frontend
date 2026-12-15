// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const { decide } = vi.hoisted(() => ({ decide: vi.fn(async () => ({})) }));
vi.mock("@/api/station-approvals", () => ({
	decideStation: decide,
	getStationApprovals: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { CompanyStationCard } from "./CompanyStationCard";

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const station = (id: string, approved: boolean) => ({
	id,
	name: `Post ${id}`,
	code: id,
	requested: true,
	approved,
});
const show = () =>
	render(
		<QueryClientProvider client={new QueryClient()}>
			<CompanyStationCard
				company={{
					id: "c",
					organizationName: "Duty Free",
					stakeholderType: "tenant",
					status: "active",
					isVerified: true,
					waiting: 1,
					stations: [station("a", false), station("b", true)],
				}}
				allStations={[
					{ id: "a", name: "Post a", code: "a" },
					{ id: "b", name: "Post b", code: "b" },
					{ id: "z", name: "Post z", code: "z" },
				]}
			/>
		</QueryClientProvider>,
	);

it("decides one station at a time", async () => {
	show();
	fireEvent.click(screen.getByRole("button", { name: "Approve Post a" }));
	await waitFor(() => expect(decide).toHaveBeenCalledWith("c", "a", true));
	expect(decide).toHaveBeenCalledTimes(1);
});

it("withdraws an approval", async () => {
	show();
	fireEvent.click(screen.getByRole("button", { name: "Withdraw Post b" }));
	await waitFor(() => expect(decide).toHaveBeenCalledWith("c", "b", false));
});

it("offers only stations not already listed as another one to approve", async () => {
	show();
	const options = screen.getAllByRole("option").map((o) => o.textContent);
	expect(options).toEqual([
		"Choose a station",
		"Post z — z · Terminal scope not configured",
	]);
	fireEvent.change(screen.getByLabelText("Approve another station"), {
		target: { value: "z" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Approve station" }));
	await waitFor(() => expect(decide).toHaveBeenCalledWith("c", "z", true));
});
