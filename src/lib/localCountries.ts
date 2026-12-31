import type { CountryCode, Years } from "../types";
import { migrateCodes } from "../utils/countries";

const LOCAL_STORAGE_KEY = "visitedCountries";
const LOCAL_YEARS_KEY = "visitYears";
// Last list loaded for the signed-in account, shown on reload while it refreshes
export const ACCOUNT_CACHE_KEY = "accountCountries";
export const ACCOUNT_YEARS_KEY = "accountYears";

// Empty lists and records remove the key rather than being stored
function write(key: string, value: object) {
	try {
		if (Object.keys(value).length > 0) {
			localStorage.setItem(key, JSON.stringify(value));
		} else {
			localStorage.removeItem(key);
		}
	} catch (e) {
		console.warn("Could not save to localStorage:", e);
	}
}

export function readLocalCountries(key = LOCAL_STORAGE_KEY): CountryCode[] {
	try {
		const raw = localStorage.getItem(key);
		return raw ? migrateCodes(JSON.parse(raw)) : [];
	} catch {
		return [];
	}
}

export function writeLocalCountries(
	codes: CountryCode[],
	key = LOCAL_STORAGE_KEY,
) {
	write(key, codes);
}

// Only for the countries given: an app version from before years existed can
// remove a stamp and leave its years behind, which the database would refuse
export function readLocalYears(
	codes: CountryCode[],
	key = LOCAL_YEARS_KEY,
): Years {
	try {
		const stored: Years = JSON.parse(localStorage.getItem(key) ?? "{}");
		return Object.fromEntries(
			codes.filter((code) => stored[code]).map((code) => [code, stored[code]]),
		);
	} catch {
		return {};
	}
}

export function writeLocalYears(years: Years, key = LOCAL_YEARS_KEY) {
	write(key, years);
}

// The last shared map opened here, so "Make your own" doesn't lose it
const SHARED_MAP_KEY = "lastSharedMap";

export function rememberSharedMap(url: string) {
	try {
		localStorage.setItem(SHARED_MAP_KEY, url);
	} catch {}
}

export function readSharedMap(): string | null {
	try {
		const url = localStorage.getItem(SHARED_MAP_KEY);
		// Older versions remembered poster links as well
		return url?.startsWith("/print") ? null : url;
	} catch {
		return null;
	}
}

export function forgetSharedMap() {
	try {
		localStorage.removeItem(SHARED_MAP_KEY);
	} catch {}
}

// The account's cached list if signed in on this device, else the anonymous one
export function readOwnCountries(): CountryCode[] {
	const cached = readLocalCountries(ACCOUNT_CACHE_KEY);
	return cached.length > 0 ? cached : readLocalCountries();
}

export function readOwnYears(): Years {
	const cached = readLocalCountries(ACCOUNT_CACHE_KEY);
	return cached.length > 0
		? readLocalYears(cached, ACCOUNT_YEARS_KEY)
		: readLocalYears(readLocalCountries());
}
