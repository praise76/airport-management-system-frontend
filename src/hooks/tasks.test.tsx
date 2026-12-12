// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { useAuthStore } from "@/stores/auth";
import { getTasks } from "@/api/tasks";
import { useTasks } from "./tasks";
vi.mock("@/api/tasks", () => ({ getTasks: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	useAuthStore.setState({ user: null, accessToken: null });
});
it("never shows the previous officer private tasks while another account loads", async () => {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, staleTime: Infinity } },
	});
	const officer = (id: string) => ({
		userId: id,
		firstName: id,
		lastName: "Synthetic",
		email: `${id}@example.test`,
		organizationId: "org-1",
		role: "staff",
	});
	useAuthStore.setState({
		user: officer("alice"),
		accessToken: "synthetic-token",
	});
	vi.mocked(getTasks).mockResolvedValueOnce({
		data: [{ id: "private", title: "Alice private handover" } as any],
	});
	let finish: (value: any) => void = () => {};
	vi.mocked(getTasks).mockImplementationOnce(
		() =>
			new Promise((resolve) => {
				finish = resolve;
			}),
	);
	function Tasks() {
		const query = useTasks();
		return (
			<output>
				{query.data?.data.map((t) => t.title).join(",") || "Loading tasks"}
			</output>
		);
	}
	const view = render(
		<QueryClientProvider client={client}>
			<Tasks />
		</QueryClientProvider>,
	);
	await screen.findByText("Alice private handover");
	act(() => useAuthStore.setState({ user: officer("bob") }));
	view.rerender(
		<QueryClientProvider client={client}>
			<Tasks />
		</QueryClientProvider>,
	);
	expect(screen.queryByText("Alice private handover")).toBeNull();
	await waitFor(() => expect(getTasks).toHaveBeenCalledTimes(2));
	await act(async () =>
		finish({ data: [{ id: "bob", title: "Bob handover" }] }),
	);
	await screen.findByText("Bob handover");
	client.clear();
});
