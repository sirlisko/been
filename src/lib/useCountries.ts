import type { User } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import type { CountryCode, Years } from "../types";
import {
	type Profile,
	addCountries,
	addYears,
	loadCountries,
	loadProfile,
	removeCountry,
	removeYear,
} from "./countriesDB";
import {
	ACCOUNT_CACHE_KEY,
	ACCOUNT_YEARS_KEY,
	readLocalCountries,
	readLocalYears,
	readOwnCountries,
	readOwnYears,
	writeLocalCountries,
	writeLocalYears,
} from "./localCountries";
import { supabase } from "./supabase";

interface Options {
	// Read once, when the auth listener starts: only touch state setters and refs
	onSignedIn: () => void;
	onSignedOut: () => void;
}

function withYears(years: Years, code: CountryCode, list: number[]): Years {
	const { [code]: _, ...rest } = years;
	return list.length > 0 ? { ...rest, [code]: list } : rest;
}

const plus = (list: number[], year: number) =>
	[...new Set([...list, year])].sort((a, b) => a - b);
const minus = (list: number[], year: number) => list.filter((y) => y !== year);

// The visitor's countries and the years they went: in the browser when signed
// out, in their account when signed in
export function useCountries({ onSignedIn, onSignedOut }: Options) {
	const [user, setUser] = useState<User | null>(null);
	const [profile, setProfile] = useState<Profile | null>(null);
	const [countries, setCountries] = useState<CountryCode[]>(readOwnCountries);
	const [years, setYears] = useState<Years>(readOwnYears);
	// Editing is blocked unless the account's list loaded: saving on top of a
	// failed load would make the UI disagree with what's stored.
	// Starts loading until the stored session is known.
	const [remote, setRemote] = useState<"loading" | "ok" | "failed">(
		supabase ? "loading" : "ok",
	);
	// Saves per country run in order, so a quick add+remove can't land reversed
	const saves = useRef(new Map<CountryCode, Promise<void>>());
	// The account whose list is loading or loaded; null lets the next sign-in event load it
	const syncedUser = useRef<string | null>(null);

	const show = (loaded: { codes: CountryCode[]; years: Years }) => {
		setCountries(loaded.codes);
		setYears(loaded.years);
	};

	const showSignedOut = () => {
		writeLocalCountries([], ACCOUNT_CACHE_KEY);
		writeLocalYears({}, ACCOUNT_YEARS_KEY);
		const codes = readLocalCountries();
		show({ codes, years: readLocalYears(codes) });
		setRemote("ok");
	};

	const syncUser = async (signedIn: User) => {
		syncedUser.current = signedIn.id;
		setUser(signedIn);
		onSignedIn();
		setRemote("loading");
		try {
			const local = readLocalCountries();
			if (local.length > 0) {
				await addCountries(signedIn.id, local);
				await addYears(signedIn.id, readLocalYears(local));
				writeLocalCountries([]);
				writeLocalYears({});
			}
			const [loaded, loadedProfile] = await Promise.all([
				loadCountries(signedIn.id),
				// Without it sharing falls back to a link with the codes, so don't block on it
				loadProfile(signedIn.id).catch(() => null),
			]);
			show(loaded);
			setProfile(loadedProfile);
			setRemote("ok");
		} catch (e) {
			console.error("Sync failed:", e);
			syncedUser.current = null;
			setRemote("failed");
		}
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: these functions only touch state setters and refs
	useEffect(() => {
		if (!supabase) return;
		const { data } = supabase.auth.onAuthStateChange((event, session) => {
			// Deferred: awaiting supabase calls inside this callback can deadlock the auth lock.
			setTimeout(() => {
				if (event === "SIGNED_OUT") {
					syncedUser.current = null;
					setUser(null);
					setProfile(null);
					showSignedOut();
					onSignedOut();
				} else if (
					(event === "INITIAL_SESSION" || event === "SIGNED_IN") &&
					session
				) {
					// Supabase repeats SIGNED_IN whenever the tab regains focus; the
					// visibility refresh below covers that without pausing edits
					if (syncedUser.current !== session.user.id) syncUser(session.user);
				} else if (event === "INITIAL_SESSION") {
					showSignedOut();
				}
			}, 0);
		});
		return () => data.subscription.unsubscribe();
	}, []);

	useEffect(() => {
		if (user && remote === "ok") {
			writeLocalCountries(countries, ACCOUNT_CACHE_KEY);
			writeLocalYears(years, ACCOUNT_YEARS_KEY);
		}
	}, [user, remote, countries, years]);

	// Pick up changes made on another device while this tab was in the background
	useEffect(() => {
		if (!user || remote !== "ok") return;
		const refresh = async () => {
			if (document.visibilityState !== "visible") return;
			try {
				const latest = await loadCountries(user.id);
				if (saves.current.size > 0) return;
				setCountries(latest.codes);
				setYears(latest.years);
			} catch {}
		};
		document.addEventListener("visibilitychange", refresh);
		return () => document.removeEventListener("visibilitychange", refresh);
	}, [user, remote]);

	const queueSave = async (code: CountryCode, run: () => Promise<void>) => {
		const save = (saves.current.get(code) ?? Promise.resolve())
			.catch(() => {})
			.then(run);
		saves.current.set(code, save);
		try {
			await save;
		} finally {
			if (saves.current.get(code) === save) saves.current.delete(code);
		}
	};

	// These show the change at once, and reject after rolling it back if it
	// can't be saved.
	// `restored` brings back a removed stamp's years with it
	const toggle = async (code: CountryCode, restored: number[] = []) => {
		const adding = !countries.includes(code);
		const next = adding
			? [...countries, code]
			: countries.filter((c) => c !== code);
		const nextYears = withYears(years, code, restored);
		const removed = years[code] ?? [];
		setCountries(next);
		setYears(nextYears);
		if (!user) {
			writeLocalCountries(next);
			writeLocalYears(nextYears);
			return;
		}
		try {
			await queueSave(code, async () => {
				if (!adding) return removeCountry(user.id, code);
				await addCountries(user.id, [code]);
				await addYears(user.id, { [code]: restored });
			});
		} catch (e) {
			setCountries((current) => {
				const without = current.filter((c) => c !== code);
				return adding ? without : [...without, code];
			});
			setYears((current) => withYears(current, code, adding ? [] : removed));
			throw e;
		}
	};

	const toggleYear = async (code: CountryCode, year: number) => {
		const list = years[code] ?? [];
		const adding = !list.includes(year);
		const next = withYears(
			years,
			code,
			adding ? plus(list, year) : minus(list, year),
		);
		setYears(next);
		if (!user) {
			writeLocalYears(next);
			return;
		}
		try {
			await queueSave(code, () =>
				adding
					? addYears(user.id, { [code]: [year] })
					: removeYear(user.id, code, year),
			);
		} catch (e) {
			setYears((current) => {
				const now = current[code] ?? [];
				return withYears(
					current,
					code,
					adding ? minus(now, year) : plus(now, year),
				);
			});
			throw e;
		}
	};

	const retry = () => {
		if (user) syncUser(user);
	};

	return {
		user,
		profile,
		setProfile,
		countries,
		years,
		remote,
		retry,
		toggle,
		toggleYear,
	};
}
