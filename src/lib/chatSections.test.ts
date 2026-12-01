import { describe, expect, it } from "vitest";
import { chatSections } from "./chatSections";

const titles = (chats: Parameters<typeof chatSections>[0]) =>
	chatSections(chats).map((s) => s.title);

describe("chat list sections", () => {
	it("lists emergency alert groups and urgent pings, above everything else", () => {
		const sections = chatSections([
			{ type: "direct" },
			{ type: "emergency" },
			{ type: "department" },
		]);
		expect(sections.map((s) => s.title)).toEqual([
			"Emergency",
			"Unit & Department Channels",
			"Direct & Group Messages",
		]);
	});

	it("puts every chat in exactly one section, including types with no heading of their own", () => {
		const chats = [
			"direct", "group", "department", "unit", "cross_dept", "broadcast", "emergency", "something_new",
		].map((type) => ({ type }));
		const listed = chatSections(chats).flatMap((s) => s.chats);
		expect(listed).toHaveLength(chats.length);
		expect(new Set(listed)).toEqual(new Set(chats));
	});

	it("keeps shift channels ahead of the all-shifts station channel", () => {
		const master = { type: "unit", settings: { isStationMasterChannel: true } };
		const shift = { type: "unit", settings: { isStationChannel: true } };
		expect(chatSections([master, shift])).toEqual([
			{ title: "Station Channels", chats: [shift, master] },
		]);
	});

	it("shows no empty headings", () => {
		expect(titles([])).toEqual([]);
		expect(titles([{ type: "group" }])).toEqual(["Direct & Group Messages"]);
	});
});
