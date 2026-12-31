import { expect, it } from "vitest";
import { shareMeta } from "./shareMeta";

const html = ["title", "description", "url", "image", "image:alt"]
	.map((name) => `<meta property="og:${name}" content="Been." />`)
	.join("");
const page = (path: string) => new URL(path, "https://been.test");

const preview = (path: string, visited: string, name?: string) => {
	const parsed = new DOMParser().parseFromString(
		shareMeta(html, page(path), visited, name),
		"text/html",
	);
	expect(parsed.querySelectorAll("*")).toHaveLength(8);
	return (property: string) =>
		parsed
			.querySelector(`[property="og:${property}"]`)
			?.getAttribute("content");
};

it("puts the shared map's stats in the preview tags", () => {
	const og = preview("/?visited=it.fr.pr.xx", "it.fr.pr.xx");
	expect(og("title")).toBe("2 countries, 1.0% of the world");
	expect(og("description")).toBe("See where they've been on Been.");
	expect(og("image:alt")).toBe("World map: 2 countries, 1.0% of the world");
});

it("points to an image of the map, the same whatever the order", () => {
	const image = "https://been.test/og/FR.IT.png";
	expect(preview("/?visited=it.fr", "it.fr")("image")).toBe(image);
	expect(preview("/?visited=FR.IT.FR", "FR.IT.FR")("image")).toBe(image);
	expect(preview("/@ana", "FR.IT", "ana")("image")).toBe(`${image}?name=ana`);
});

it("gives the shared map's own address, without tracking params", () => {
	expect(preview("/?visited=IT&name=Ana&fbclid=1", "IT", "Ana")("url")).toBe(
		"https://been.test/?visited=IT&name=Ana",
	);
	expect(preview("/@ana?fbclid=1", "IT", "ana")("url")).toBe(
		"https://been.test/@ana",
	);
});

it.each(['Lu"ca<', "A$'$1$`", "Ana & Bo"])(
	"names the sharer in the preview: %s",
	(name) => {
		const og = preview("/", "it", name);
		expect(og("description")).toBe(`See where ${name}'s been on Been.`);
		expect(new URL(og("image") ?? "").searchParams.get("name")).toBe(name);
	},
);

it("survives a name cut in the middle of an emoji", () => {
	expect(preview("/", "it", "Ana\ud83c")("image")).toContain("/og/IT.png");
});

it("leaves the page alone without any countries", () => {
	expect(shareMeta(html, page("/?visited=pr"), "pr")).toBe(html);
});
