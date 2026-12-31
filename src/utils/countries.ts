import { getCodes, getName } from "country-list";
import type { CountryCode } from "../types";
import { COUNTRY_ALIASES } from "./countryAliases";
import { UN_STATES } from "./unStates";

export { UN_STATES };

export const TOTAL_COUNTRIES = UN_STATES.size;

export const ALL_COUNTRY_CODES: CountryCode[] =
	getCodes().sort() as CountryCode[];

const KNOWN_CODES = new Set<string>(ALL_COUNTRY_CODES);

const displayNames = new Intl.DisplayNames(["en"], { type: "region" });

// Everyday names ("United States") rather than ISO ones ("United States of America (the)")
export function getCountryName(code: CountryCode): string {
	try {
		return displayNames.of(code) ?? getName(code) ?? code;
	} catch {
		return getName(code) ?? code;
	}
}

export interface NativeName {
	name: string;
	lang: string;
}

const nativeNames = new Map<CountryCode, NativeName | null>();

// The name in the country's most spoken language, as CLDR has it ("日本",
// "Deutschland"); null when that's the English name anyway
export function getNativeName(code: CountryCode): NativeName | null {
	if (nativeNames.has(code)) return nativeNames.get(code) ?? null;
	let native: NativeName | null = null;
	try {
		const lang = new Intl.Locale(`und-${code}`).maximize().baseName;
		const name = new Intl.DisplayNames([lang], { type: "region" }).of(code);
		if (name && name !== code && name !== getCountryName(code))
			native = { name, lang };
	} catch {}
	nativeNames.set(code, native);
	return native;
}

// So names compare alike however they're typed: no case, accents or punctuation
const normalise = (text: string) =>
	text
		.toLowerCase()
		.normalize("NFD")
		.replace(/\p{Diacritic}|[.'’]/gu, "")
		.replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
		.trim();

const searchNames = new Map<CountryCode, string[]>();

function getSearchNames(code: CountryCode): string[] {
	let names = searchNames.get(code);
	if (!names) {
		names = [
			code,
			getCountryName(code),
			getName(code) ?? "",
			getNativeName(code)?.name ?? "",
			...(COUNTRY_ALIASES[code] ?? []),
		].map(normalise);
		searchNames.set(code, names);
	}
	return names;
}

// Lower is better: the whole name, its start, the start of a later word, anywhere
function matchRank(name: string, term: string): number {
	if (name === term) return 0;
	if (name.startsWith(term)) return 1;
	if (name.includes(` ${term}`)) return 2;
	return name.includes(term) ? 3 : Number.POSITIVE_INFINITY;
}

// Best match first: Enter in the search box picks the top one
export function filterCountries(
	codes: CountryCode[],
	search: string,
): CountryCode[] {
	const term = normalise(search);
	if (!term) return [];
	return codes
		.map((code) => ({
			code,
			rank: Math.min(
				...getSearchNames(code).map((name) => matchRank(name, term)),
			),
		}))
		.filter(({ rank }) => Number.isFinite(rank))
		.sort((a, b) => a.rank - b.rank)
		.map(({ code }) => code);
}

export function sortByName(codes: CountryCode[]): CountryCode[] {
	return [...codes].sort((a, b) =>
		getCountryName(a).localeCompare(getCountryName(b)),
	);
}

export function countStates(codes: CountryCode[]) {
	const count = codes.filter((code) => UN_STATES.has(code)).length;
	return {
		count,
		territories: codes.length - count,
		percentage: ((count / TOTAL_COUNTRIES) * 100).toFixed(1),
	};
}

// The map used to draw the Canary Islands as their own shape, IC (not an ISO
// code), so tapping them saved IC; they're part of Spain now
export function migrateCodes(codes: CountryCode[]): CountryCode[] {
	return [
		...new Set(codes.map((code) => (code === "IC" ? "ES" : code))),
	] as CountryCode[];
}

export function toShareParam(codes: CountryCode[]): string {
	return [...codes].sort().join(".");
}

export function parseShareParam(param: string | null): CountryCode[] | null {
	if (param === null) return null;
	const codes = param
		.toUpperCase()
		.split(".")
		.filter((code) => KNOWN_CODES.has(code));
	return [...new Set(codes)] as CountryCode[];
}
