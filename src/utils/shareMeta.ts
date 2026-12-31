import { UN_STATES } from "./unStates.ts";

export function parseShareName(param: string | null): string | undefined {
	return param?.trim().slice(0, 40) || undefined;
}

export const escapeAttr = (s: string) =>
	s.replace(
		/[&<>"]/g,
		(c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c,
	);

// A function as replacement, so a "$" in the content isn't read as a pattern
const setMeta = (html: string, property: string, content: string) =>
	html.replace(
		new RegExp(`(property="${property}" content=")[^"]*`),
		(_, start) => start + escapeAttr(content),
	);

// The shared map's own address, without whatever else the link picked up
function pageUrl({ origin, pathname, searchParams }: URL): string {
	if (pathname !== "/") return origin + pathname;
	const params = new URLSearchParams();
	for (const key of ["visited", "name"]) {
		const value = searchParams.get(key);
		if (value) params.set(key, value);
	}
	return `${origin}/?${params}`;
}

// Drawn by netlify/functions/og.mts. The countries are in the address, so it
// can be cached for good: a map that changes gets another image
function imageUrl(origin: string, codes: string[], name?: string): string {
	const query = name ? `?${new URLSearchParams({ name })}` : "";
	return `${origin}/og/${codes.join(".")}.png${query}`;
}

// Link previews don't run JS, so shared maps get their stats in the HTML here
export function shareMeta(
	html: string,
	url: URL,
	visited: string,
	name?: string,
): string {
	const codes = [...new Set(visited.toUpperCase().split("."))]
		.filter((code) => /^[A-Z]{2}$/.test(code))
		.sort();
	const count = codes.filter((code) => UN_STATES.has(code)).length;
	if (count === 0) return html;
	const percentage = ((count / UN_STATES.size) * 100).toFixed(1);
	const title = `${count} ${count === 1 ? "country" : "countries"}, ${percentage}% of the world`;
	const who = name ? `${name}'s` : "they've";
	return Object.entries({
		"og:title": title,
		"og:description": `See where ${who} been on Been.`,
		"og:url": pageUrl(url),
		"og:image": imageUrl(url.origin, codes, name),
		"og:image:alt": `World map: ${title}`,
	}).reduce(
		(page, [property, content]) => setMeta(page, property, content),
		html,
	);
}
