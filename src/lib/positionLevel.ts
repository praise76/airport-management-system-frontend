const names: Record<number, string> = {
	1: "Executive",
	2: "Senior management",
	3: "Middle management",
	4: "Supervisor",
	5: "Staff",
};
export function positionLevelNumber(value: unknown): number {
	return typeof value === "number" &&
		Number.isInteger(value) &&
		value >= 1 &&
		value <= 5
		? value
		: 0;
}
export function positionLevelBadge(value: unknown): string {
	const level = positionLevelNumber(value);
	return level ? `L${level}` : "Level not set";
}
export function positionLevelName(value: unknown): string {
	return names[positionLevelNumber(value)] || "Unspecified";
}
