import { expect, it } from "vitest";
import og from "../../netlify/functions/og.mts";
import type { CountryCode } from "../types";
import { PRINT_FILL } from "./posterTheme";
import { shareImage } from "./shareImage";

const draw = (codes: string, name?: string) => {
	const parsed = new DOMParser().parseFromString(
		shareImage(codes.split(" ") as CountryCode[], name),
		"image/svg+xml",
	);
	expect(parsed.querySelector("parsererror")).toBeNull();
	return parsed;
};
const texts = (image: Document) =>
	[...image.querySelectorAll("text")].map((t) => t.textContent);

it("fills in the shared countries and counts them", () => {
	const image = draw("IT FR");
	expect(
		image.querySelectorAll(`path[fill="${PRINT_FILL.selected}"]`),
	).toHaveLength(2);
	expect(texts(image)).toEqual([
		"Where they’ve been",
		"Been",
		"2",
		"countries, 1.0% of the world",
	]);
});

it("names the sharer", () => {
	expect(texts(draw("IT", "Zoë <&>"))).toContain("Where Zoë <&> has been");
});

it.each(["日本", "Łukasz", "Ana\u0000", "Ana 🎒"])(
	"leaves out a name the font can't draw: %s",
	(name) => {
		expect(texts(draw("IT", name))).toContain("Where they’ve been");
	},
);

it("serves the image as a PNG", async () => {
	const response = og(new Request("https://been.test/og/FR.IT.png?name=Ana"));
	expect(response.headers.get("Content-Type")).toBe("image/png");
	const bytes = new Uint8Array(await response.arrayBuffer());
	expect([...bytes.slice(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
});

it.each(["/og/XX.png", "/og/.png", "/og/IT", "/og/<svg>.png"])(
	"has no image for %s",
	(path) => {
		expect(og(new Request(`https://been.test${path}`)).status).toBe(404);
	},
);
