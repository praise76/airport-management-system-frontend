import { api } from "./client";
import { positionLevelNumber } from "@/lib/positionLevel";
import type {
	Position,
	PositionInput,
	PositionUpdate,
	PositionHierarchy,
	PositionAssignment,
	PositionAssignInput,
} from "@/types/position";

const positionView = (row: any): Position => ({
	...row,
	level: positionLevelNumber(row.positionLevel ?? row.level),
	reportsToId: row.reportsToPositionId ?? row.reportsToId,
});
const positionInput = (input: PositionInput | PositionUpdate) => {
	const { level, reportsToId, ...rest } = input;
	return {
		...rest,
		...(level === undefined ? {} : { positionLevel: level }),
		...(reportsToId === undefined
			? {}
			: { reportsToPositionId: reportsToId || null }),
	};
};

export async function getPositions(): Promise<Position[]> {
	const res = await api.get("/positions");
	return res.data.data.map(positionView);
}

export async function getPosition(id: string): Promise<Position> {
	const res = await api.get(`/positions/${id}`);
	return positionView(res.data.data);
}

export async function createPosition(input: PositionInput): Promise<Position> {
	const res = await api.post("/positions", positionInput(input));
	return positionView(res.data.data);
}

export async function updatePosition(
	id: string,
	input: PositionUpdate,
): Promise<Position> {
	const res = await api.patch(`/positions/${id}`, positionInput(input));
	return positionView(res.data.data);
}

export async function deletePosition(id: string): Promise<void> {
	await api.delete(`/positions/${id}`);
}

export async function getPositionHierarchy(): Promise<PositionHierarchy[]> {
	const res = await api.get("/positions/hierarchy");
	const mapNode = (row: any): PositionHierarchy => ({
		...positionView(row),
		children: (row.children || []).map(mapNode),
	});
	return res.data.data.map(mapNode);
}

export async function assignPosition(
	positionId: string,
	input: PositionAssignInput,
): Promise<PositionAssignment> {
	const res = await api.post(`/positions/${positionId}/assign`, input);
	return res.data.data;
}

export async function getPositionAssignments(
	positionId: string,
): Promise<PositionAssignment[]> {
	const res = await api.get(`/positions/${positionId}/assignments`);
	return res.data.data;
}
