import { vi } from "vitest";
import type { CountryCode } from "../types";
import { loadFlags, parseFlag } from "./flagArt";

it("gives each flag's internal ids the country, so flags can share a poster", () => {
	const art = parseFlag(
		"US" as CountryCode,
		'<svg xmlns="http://www.w3.org/2000/svg" id="flag-icons-us" viewBox="0 0 640 480"><defs><path id="a" d="M0 0h1"/></defs><use href="#a"/><use xlink:href="#a"/><g clip-path="url(#a)"/></svg>',
	);
	expect(art?.viewBox).toBe("0 0 640 480");
	expect(art?.body).toBe(
		'<defs><path id="flag-US-a" d="M0 0h1"/></defs><use href="#flag-US-a"/><use xlink:href="#flag-US-a"/><g clip-path="url(#flag-US-a)"/>',
	);
});

it("loads the poster's flags and skips codes without one", async () => {
	const flags = await loadFlags(["IT", "ZZ"] as CountryCode[]);
	expect(flags["IT" as CountryCode]?.body).toContain("#009246");
	expect(flags).not.toHaveProperty("ZZ");
});

it("downloads a flag again after a failed attempt", async () => {
	const file = vi
		.fn()
		.mockRejectedValueOnce(new Error("offline"))
		.mockResolvedValue('<svg viewBox="0 0 4 3"><path d="M0 0h1"/></svg>');
	vi.resetModules();
	vi.doMock("./flagFiles", () => ({
		FLAG_FILES: { "/node_modules/flag-icons/flags/4x3/fr.svg": file },
	}));
	const { loadFlags } = await import("./flagArt");
	const codes = ["FR"] as CountryCode[];
	await expect(loadFlags(codes)).rejects.toThrow("offline");
	expect(await loadFlags(codes)).toHaveProperty("FR");
	vi.doUnmock("./flagFiles");
});
