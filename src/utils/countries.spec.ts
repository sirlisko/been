import { describe, expect, it } from "vitest";
import type { CountryCode } from "../types";
import {
	ALL_COUNTRY_CODES,
	TOTAL_COUNTRIES,
	UN_STATES,
	filterCountries,
	getCountryName,
	getNativeName,
	migrateCodes,
	parseShareParam,
	toShareParam,
} from "./countries";

describe("getCountryName", () => {
	it("returns the country name for a known code", () => {
		expect(getCountryName("US" as CountryCode)).toBe("United States");
	});

	it("falls back to the code for an unknown code", () => {
		expect(getCountryName("XX" as CountryCode)).toBe("XX");
	});
});

describe("getNativeName", () => {
	it("gives the name in the country's own language", () => {
		expect(getNativeName("DE" as CountryCode)).toEqual({
			name: "Deutschland",
			lang: "de-Latn-DE",
		});
		expect(getNativeName("GR" as CountryCode)?.name).toBe("Ελλάδα");
	});

	it("is null when that's the English name", () => {
		expect(getNativeName("GB" as CountryCode)).toBeNull();
		expect(getNativeName("FR" as CountryCode)).toBeNull();
	});
});

describe("filterCountries", () => {
	const codes = ["US", "GB", "FR"] as CountryCode[];

	it("filters by country code (case-insensitive)", () => {
		expect(filterCountries(codes, "us")).toEqual(["US"]);
	});

	it("filters by country name", () => {
		expect(filterCountries(codes, "france")).toEqual(["FR"]);
	});

	it("also matches the official ISO name", () => {
		expect(filterCountries(codes, "america")).toEqual(["US"]);
	});

	it("matches the name in the country's own language", () => {
		expect(filterCountries(["DE", "JP"] as CountryCode[], "日本")).toEqual([
			"JP",
		]);
	});

	it("returns multiple matches", () => {
		expect(filterCountries(codes, "united")).toHaveLength(2);
	});

	it("returns empty array when no match", () => {
		expect(filterCountries(codes, "zzz")).toEqual([]);
	});

	it("is case-insensitive for names", () => {
		expect(filterCountries(codes, "FRANCE")).toEqual(["FR"]);
	});

	it.each([
		["usa", "US"],
		["uk", "GB"],
		["scotland", "GB"],
		["turkey", "TR"],
		["ivory coast", "CI"],
		["czech republic", "CZ"],
		["holland", "NL"],
		["uae", "AE"],
		["korea", "KR"],
	])("puts the everyday name %s first", (search, code) => {
		expect(filterCountries(ALL_COUNTRY_CODES, search)[0]).toBe(code);
	});

	it.each([
		["cote d'ivoire", "CI"],
		["curacao", "CW"],
		["reunion", "RE"],
		["st lucia", "LC"],
		["guinea bissau", "GW"],
		["Italy ", "IT"],
	])("ignores accents, punctuation and stray spaces in %s", (search, code) => {
		expect(filterCountries(ALL_COUNTRY_CODES, search)[0]).toBe(code);
	});

	it("ranks whole names over names that only contain the search", () => {
		expect(filterCountries(ALL_COUNTRY_CODES, "ireland")).toEqual(["IE", "GB"]);
		expect(filterCountries(ALL_COUNTRY_CODES, "samoa")).toEqual(["WS", "AS"]);
		expect(filterCountries(ALL_COUNTRY_CODES, "oman")).toEqual(["OM", "RO"]);
	});

	it("finds nothing for a blank search", () => {
		expect(filterCountries(codes, " ")).toEqual([]);
	});
});

describe("ALL_COUNTRY_CODES", () => {
	it("contains known country codes", () => {
		expect(ALL_COUNTRY_CODES).toContain("US");
		expect(ALL_COUNTRY_CODES).toContain("FR");
	});

	it("is sorted alphabetically", () => {
		expect(ALL_COUNTRY_CODES).toEqual([...ALL_COUNTRY_CODES].sort());
	});

	it("has no duplicates", () => {
		expect(new Set(ALL_COUNTRY_CODES).size).toBe(ALL_COUNTRY_CODES.length);
	});
});

describe("UN_STATES", () => {
	it("has 195 states, all known country codes", () => {
		expect(TOTAL_COUNTRIES).toBe(195);
		for (const code of UN_STATES) expect(ALL_COUNTRY_CODES).toContain(code);
	});
});

describe("share param", () => {
	it("round-trips a list of codes", () => {
		const codes = ["IT", "FR"] as CountryCode[];
		expect(parseShareParam(toShareParam(codes))).toEqual(["FR", "IT"]);
	});

	it("drops unknown codes and duplicates", () => {
		expect(parseShareParam("it.xx.IT.<script>")).toEqual(["IT"]);
	});

	it("returns null when there's no param", () => {
		expect(parseShareParam(null)).toBeNull();
	});
});

it("reads the Canary Islands, once their own shape, as Spain", () => {
	expect(migrateCodes(["IC", "IT"] as CountryCode[])).toEqual(["ES", "IT"]);
	expect(migrateCodes(["ES", "IC"] as CountryCode[])).toEqual(["ES"]);
});
