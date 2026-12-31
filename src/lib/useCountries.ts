import type { User } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import type { CountryCode } from "../types";
import {
	type Profile,
	addCountries,
	loadCountries,
	loadProfile,
	removeCountry,
} from "./countriesDB";
import {
	ACCOUNT_CACHE_KEY,
	readLocalCountries,
	readOwnCountries,
	writeLocalCountries,
} from "./localCountries";
import { supabase } from "./supabase";

interface Options {
	// Read once, when the auth listener starts: only touch state setters and refs
	onSignedIn: () => void;
	onSignedOut: () => void;
}

// The visitor's countries: in the browser when signed out, in their account
// when signed in
export function useCountries({ onSignedIn, onSignedOut }: Options) {
	const [user, setUser] = useState<User | null>(null);
	const [profile, setProfile] = useState<Profile | null>(null);
	const [countries, setCountries] = useState<CountryCode[]>(readOwnCountries);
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

	const syncUser = async (signedIn: User) => {
		syncedUser.current = signedIn.id;
		setUser(signedIn);
		onSignedIn();
		setRemote("loading");
		try {
			const local = readLocalCountries();
			if (local.length > 0) {
				await addCountries(signedIn.id, local);
				writeLocalCountries([]);
			}
			const [codes, loadedProfile] = await Promise.all([
				loadCountries(signedIn.id),
				// Without it sharing falls back to a link with the codes, so don't block on it
				loadProfile(signedIn.id).catch(() => null),
			]);
			setCountries(codes);
			setProfile(loadedProfile);
			setRemote("ok");
		} catch (e) {
			console.error("Sync failed:", e);
			syncedUser.current = null;
			setRemote("failed");
		}
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: syncUser and the callbacks only touch state setters and refs
	useEffect(() => {
		if (!supabase) return;
		const { data } = supabase.auth.onAuthStateChange((event, session) => {
			// Deferred: awaiting supabase calls inside this callback can deadlock the auth lock.
			setTimeout(() => {
				if (event === "SIGNED_OUT") {
					syncedUser.current = null;
					writeLocalCountries([], ACCOUNT_CACHE_KEY);
					setUser(null);
					setProfile(null);
					setRemote("ok");
					setCountries(readLocalCountries());
					onSignedOut();
				} else if (
					(event === "INITIAL_SESSION" || event === "SIGNED_IN") &&
					session
				) {
					// Supabase repeats SIGNED_IN whenever the tab regains focus; the
					// visibility refresh below covers that without pausing edits
					if (syncedUser.current !== session.user.id) syncUser(session.user);
				} else if (event === "INITIAL_SESSION") {
					writeLocalCountries([], ACCOUNT_CACHE_KEY);
					setCountries(readLocalCountries());
					setRemote("ok");
				}
			}, 0);
		});
		return () => data.subscription.unsubscribe();
	}, []);

	useEffect(() => {
		if (user && remote === "ok") {
			writeLocalCountries(countries, ACCOUNT_CACHE_KEY);
		}
	}, [user, remote, countries]);

	// Pick up changes made on another device while this tab was in the background
	useEffect(() => {
		if (!user || remote !== "ok") return;
		const refresh = async () => {
			if (document.visibilityState !== "visible") return;
			try {
				const latest = await loadCountries(user.id);
				if (saves.current.size === 0) setCountries(latest);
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

	// Shows the change at once; rejects after rolling it back if it can't be saved
	const toggle = async (code: CountryCode) => {
		const adding = !countries.includes(code);
		const next = adding
			? [...countries, code]
			: countries.filter((c) => c !== code);
		setCountries(next);
		if (!user) {
			writeLocalCountries(next);
			return;
		}
		try {
			await queueSave(code, () =>
				adding ? addCountries(user.id, [code]) : removeCountry(user.id, code),
			);
		} catch (e) {
			setCountries((current) => {
				const without = current.filter((c) => c !== code);
				return adding ? without : [...without, code];
			});
			throw e;
		}
	};

	const retry = () => {
		if (user) syncUser(user);
	};

	return { user, profile, setProfile, countries, remote, retry, toggle };
}
