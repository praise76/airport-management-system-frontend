/**
 * The headings of the chat list. Every chat lands in exactly one: the last section takes whatever
 * the others don't, so a chat type nobody planned for is still listed. (Emergency alert groups and
 * urgent pings once matched no heading and never showed.)
 */
type Chat = {
	type: string;
	settings?: { isStationChannel?: boolean; isStationMasterChannel?: boolean };
};

const isStation = (c: Chat) =>
	c.type === "unit" &&
	!!(c.settings?.isStationChannel || c.settings?.isStationMasterChannel);

export function chatSections<T extends Chat>(chats: T[]) {
	const emergency = chats.filter((c) => c.type === "emergency");
	const stations = chats
		.filter(isStation)
		// Shift channels first, then the all-shifts channel.
		.sort(
			(a, b) =>
				Number(!!b.settings?.isStationChannel) -
				Number(!!a.settings?.isStationChannel),
		);
	const units = chats.filter(
		(c) => (c.type === "unit" || c.type === "department") && !isStation(c),
	);
	const claimed = new Set<T>([...emergency, ...stations, ...units]);
	return [
		{ title: "Emergency", chats: emergency },
		{ title: "Station Channels", chats: stations },
		{ title: "Unit & Department Channels", chats: units },
		{ title: "Direct & Group Messages", chats: chats.filter((c) => !claimed.has(c)) },
	].filter((section) => section.chats.length > 0);
}
