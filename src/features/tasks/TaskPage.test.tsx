// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const { task, state } = vi.hoisted(() => ({
	state: { detailError: false },
	task: {
		id: "task-1",
		title: "Synthetic handover",
		status: "open",
		priority: "normal",
	},
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
	...(await importOriginal<any>()),
	createFileRoute: () => (options: any) => ({ options }),
	redirect: vi.fn(),
}));
vi.mock("@/components/layout/areas", () => ({ TasksTabs: () => null }));
vi.mock("@/hooks/tasks", () => ({
	useTasks: () => ({ data: { data: [task] } }),
	useTask: () => ({
		data: state.detailError ? undefined : { ...task, status: "done" },
		isError: state.detailError,
	}),
	useCreateTask: () => ({ mutate: vi.fn() }),
	useUpdateTask: () => ({ mutate: vi.fn() }),
	useDeleteTask: () => ({ mutate: vi.fn() }),
	useTaskComments: () => ({ data: [] }),
	useAddTaskComment: () => ({ mutate: vi.fn() }),
}));
import { Route } from "../../routes/tasks/index";
import { Suspense } from "react";
afterEach(cleanup);
beforeEach(() => {
	state.detailError = false;
});
it("shows the current server status when opening a task from an older list row", async () => {
	const Page = Route.options.component as any;
	render(
		<Suspense fallback={null}>
			<Page />
		</Suspense>,
	);
	fireEvent.click(await screen.findByText(task.title, {}, { timeout: 10000 }));
	expect(screen.getByRole("button", { name: "done" }).className).toContain(
		"bg-green-500/20",
	);
	expect(screen.getByRole("button", { name: "open" }).className).not.toContain(
		"bg-blue-500/20",
	);
});

it("hides stale task details and actions when the server refuses access", async () => {
	state.detailError = true;
	const Page = Route.options.component as any;
	render(
		<Suspense fallback={null}>
			<Page />
		</Suspense>,
	);
	fireEvent.click(await screen.findByText(task.title, {}, { timeout: 10000 }));
	expect(screen.getByRole("alert").textContent).toContain(
		"no longer be available",
	);
	expect(
		screen.queryByRole("button", { name: "done", exact: true }),
	).toBeNull();
});
