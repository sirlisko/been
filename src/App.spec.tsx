import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, vi } from "vitest";

const { authCallback, db } = vi.hoisted(() => ({
	authCallback: { current: null as null | ((e: string, s: unknown) => void) },
	db: {
		loadCountries: vi.fn(),
		addCountries: vi.fn(),
		removeCountry: vi.fn(),
		addYears: vi.fn(),
		removeYear: vi.fn(),
		loadProfile: vi.fn(),
	},
}));

vi.mock("./lib/supabase", () => ({
	supabase: {
		auth: {
			onAuthStateChange: vi.fn((cb) => {
				authCallback.current = cb;
				return { data: { subscription: { unsubscribe: vi.fn() } } };
			}),
			signOut: vi.fn(),
		},
	},
}));
vi.mock("./lib/countriesDB", () => db);

import App from "./App";

const signIn = async () => {
	await act(async () => {
		authCallback.current?.("INITIAL_SESSION", { user: { id: "user-1" } });
		await new Promise((r) => setTimeout(r, 0));
	});
};

// Supabase repeats SIGNED_IN every time the tab comes back to the front
const refocus = async () => {
	await act(async () => {
		authCallback.current?.("SIGNED_IN", { user: { id: "user-1" } });
		document.dispatchEvent(new Event("visibilitychange"));
		await new Promise((r) => setTimeout(r, 0));
	});
};

const signedOut = async () => {
	await act(async () => {
		authCallback.current?.("INITIAL_SESSION", null);
		await new Promise((r) => setTimeout(r, 0));
	});
};

const onMap = (name: string) =>
	[...document.querySelectorAll("path > title")].find(
		(title) => title.textContent === name,
	)?.parentElement as Element;

beforeEach(() => {
	vi.clearAllMocks();
	db.loadProfile.mockResolvedValue(null);
	localStorage.clear();
});

it("renders the header", () => {
	render(<App />);
	expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
		"Where have you been?",
	);
});

it("waits for the stored session before showing the signed-out state", async () => {
	render(<App />);
	expect(screen.queryByRole("button", { name: /sign in/i })).toBeNull();
	await signedOut();
	expect(screen.getByRole("button", { name: /sign in/i })).toBeInTheDocument();
});

it("counts a single country in the page title", () => {
	localStorage.setItem("visitedCountries", '["IT"]');
	render(<App />);
	expect(document.title).toBe("Been — 1 country (0.5%)");
});

it("saves to localStorage when signed out", async () => {
	render(<App />);
	await signedOut();
	await userEvent.type(screen.getByRole("combobox"), "italy{Enter}");
	expect(localStorage.getItem("visitedCountries")).toBe('["IT"]');
});

it("adds a single country for signed-in users", async () => {
	db.loadCountries.mockResolvedValue({ codes: ["FR"], years: {} });
	db.addCountries.mockResolvedValue(undefined);
	render(<App />);
	await signIn();
	await userEvent.type(screen.getByRole("combobox"), "italy{Enter}");
	expect(db.addCountries).toHaveBeenCalledWith("user-1", ["IT"]);
});

it("blocks saving when the account's countries failed to load", async () => {
	db.loadCountries.mockRejectedValue(new Error("offline"));
	render(<App />);
	await signIn();
	expect(screen.getByRole("alert")).toHaveTextContent(
		"Couldn't load your stamps",
	);
	await userEvent.type(screen.getByRole("combobox"), "italy{Enter}");
	expect(db.addCountries).not.toHaveBeenCalled();
	expect(db.removeCountry).not.toHaveBeenCalled();
});

it("keeps editing open while the tab's return refreshes the list", async () => {
	db.loadCountries.mockResolvedValue({ codes: ["FR"], years: {} });
	db.addCountries.mockResolvedValue(undefined);
	render(<App />);
	await signIn();
	db.loadCountries.mockClear();
	db.loadCountries.mockReturnValue(new Promise(() => {}));
	await refocus();
	expect(db.loadCountries).toHaveBeenCalledTimes(1);
	await userEvent.type(screen.getByRole("combobox"), "italy{Enter}");
	expect(db.addCountries).toHaveBeenCalledWith("user-1", ["IT"]);
});

it("keeps the loaded stamps when the tab comes back offline", async () => {
	db.loadCountries.mockResolvedValue({ codes: ["FR"], years: {} });
	render(<App />);
	await signIn();
	db.loadCountries.mockRejectedValue(new Error("offline"));
	await refocus();
	expect(screen.queryByRole("alert")).toBeNull();
	expect(
		screen.getByRole("button", { name: "Edit France" }),
	).toBeInTheDocument();
});

it("keeps a stamp still being saved when the tab comes back", async () => {
	db.loadCountries.mockResolvedValue({ codes: ["FR"], years: {} });
	let saved = () => {};
	db.addCountries.mockReturnValue(
		new Promise<void>((resolve) => {
			saved = resolve;
		}),
	);
	render(<App />);
	await signIn();
	await userEvent.type(screen.getByRole("combobox"), "italy{Enter}");
	await refocus();
	await act(async () => saved());
	expect(
		screen.getByRole("button", { name: "Edit Italy" }),
	).toBeInTheDocument();
});

it("retries a failed load when the tab comes back", async () => {
	db.loadCountries.mockRejectedValueOnce(new Error("offline"));
	render(<App />);
	await signIn();
	expect(screen.getByRole("alert")).toBeInTheDocument();
	db.loadCountries.mockResolvedValue({ codes: ["FR"], years: {} });
	await refocus();
	expect(screen.queryByRole("alert")).toBeNull();
	expect(
		screen.getByRole("button", { name: "Edit France" }),
	).toBeInTheDocument();
});

it("celebrates a completed collection", async () => {
	render(<App />);
	await signedOut();
	const search = screen.getByRole("combobox");
	await userEvent.type(search, "estonia{Enter}");
	await userEvent.type(search, "latvia{Enter}");
	const banner = () => screen.queryByText("Baltic states: complete");
	expect(banner()).not.toBeInTheDocument();
	await userEvent.type(search, "lithuania{Enter}");
	expect(banner()).toBeInTheDocument();
	await userEvent.click(banner() as HTMLElement);
	expect(banner()).toBeInTheDocument();
	await userEvent.click(document.body);
	expect(banner()).not.toBeInTheDocument();
});

it("nudges anonymous users with many stamps to sign in", async () => {
	localStorage.setItem(
		"visitedCountries",
		JSON.stringify("IT FR ES PT DE AT CH BE NL LU".split(" ")),
	);
	render(<App />);
	await signedOut();
	expect(screen.getByText(/only saved in this browser/)).toBeInTheDocument();
	await userEvent.click(screen.getByRole("button", { name: "Not now" }));
	expect(screen.queryByText(/only saved in this browser/)).toBeNull();
	expect(localStorage.getItem("signInNudgeDismissed")).toBe("1");
});

it("links back to the last shared map until forgotten", async () => {
	localStorage.setItem("lastSharedMap", "/?visited=IT.FR&name=Luca");
	render(<App />);
	expect(
		screen.getByRole("link", { name: "Compare with the map you were sent" }),
	).toHaveAttribute("href", "/?visited=IT.FR&name=Luca");
	await userEvent.click(screen.getByRole("button", { name: "Forget it" }));
	expect(screen.queryByText("Compare with the map you were sent")).toBeNull();
	expect(localStorage.getItem("lastSharedMap")).toBeNull();
});

it("ignores a print page remembered as a shared map", () => {
	localStorage.setItem("lastSharedMap", "/print?visited=IT.FR");
	render(<App />);
	expect(screen.queryByText("Compare with the map you were sent")).toBeNull();
});

it("shows the account's cached countries while the session is restored", async () => {
	localStorage.setItem("accountCountries", '["IT","FR"]');
	render(<App />);
	expect(
		screen.getByRole("button", { name: "Edit Italy" }),
	).toBeInTheDocument();
	await signedOut();
	expect(screen.queryByRole("button", { name: "Edit Italy" })).toBeNull();
	expect(localStorage.getItem("accountCountries")).toBeNull();
});

it("caches the account's countries once loaded", async () => {
	db.loadCountries.mockResolvedValue({ codes: ["JP"], years: {} });
	render(<App />);
	await signIn();
	expect(localStorage.getItem("accountCountries")).toBe('["JP"]');
});

it("opens a collected country from the map or the search, without removing it", async () => {
	localStorage.setItem("visitedCountries", '["IT"]');
	render(<App />);
	await signedOut();
	await userEvent.click(onMap("Italy"));
	expect(screen.getByRole("dialog")).toHaveTextContent("Italy");
	await userEvent.click(screen.getByRole("button", { name: "Close" }));
	await userEvent.type(screen.getByLabelText("Add a country"), "italy{Enter}");
	expect(screen.getByRole("dialog")).toHaveTextContent("Italy");
	expect(localStorage.getItem("visitedCountries")).toBe('["IT"]');
});

it("adds a country tapped on the map", async () => {
	render(<App />);
	await signedOut();
	await userEvent.click(onMap("Italy"));
	expect(localStorage.getItem("visitedCountries")).toBe('["IT"]');
	expect(screen.queryByRole("dialog")).toBeNull();
});

it("undoes the last stamp from the toast", async () => {
	render(<App />);
	await signedOut();
	await userEvent.type(screen.getByRole("combobox"), "italy{Enter}");
	expect(screen.getByText(/Added Italy/)).toBeInTheDocument();
	await userEvent.click(screen.getByRole("button", { name: "Undo" }));
	expect(localStorage.getItem("visitedCountries")).toBeNull();
	expect(screen.queryByText(/Added Italy/)).toBeNull();
});

it("leaves more time to undo a removal than an addition", async () => {
	localStorage.setItem("visitedCountries", '["FR"]');
	render(<App />);
	await signedOut();
	vi.useFakeTimers();
	const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
	fireEvent.click(onMap("Italy"));
	wait(6000);
	expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
	fireEvent.click(onMap("France"));
	fireEvent.click(screen.getByRole("button", { name: "Remove stamp" }));
	wait(14_000);
	expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
	wait(2000);
	expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
	vi.useRealTimers();
});

it("saves a quick add then remove in order", async () => {
	db.loadCountries.mockResolvedValue({ codes: [], years: {} });
	let finishAdd = () => {};
	db.addCountries.mockReturnValue(
		new Promise<void>((resolve) => {
			finishAdd = resolve;
		}),
	);
	db.removeCountry.mockResolvedValue(undefined);
	render(<App />);
	await signIn();
	await userEvent.type(screen.getByRole("combobox"), "italy{Enter}");
	await userEvent.click(screen.getByRole("button", { name: "Edit Italy" }));
	await userEvent.click(screen.getByRole("button", { name: "Remove stamp" }));
	expect(db.removeCountry).not.toHaveBeenCalled();
	await act(async () => finishAdd());
	expect(db.removeCountry).toHaveBeenCalledWith("user-1", "IT");
});

it("shares /@username when the profile is public", async () => {
	const user = userEvent.setup();
	db.loadCountries.mockResolvedValue({ codes: ["IT", "FR"], years: {} });
	db.loadProfile.mockResolvedValue({ username: "ada", isPublic: true });
	render(<App />);
	await signIn();
	await user.click(screen.getByRole("button", { name: "Share map" }));
	expect(await navigator.clipboard.readText()).toBe(`${location.origin}/@ada`);
});

it("shares a snapshot link when the profile is private", async () => {
	const user = userEvent.setup();
	db.loadCountries.mockResolvedValue({ codes: ["IT", "FR"], years: {} });
	db.loadProfile.mockResolvedValue({ username: "ada", isPublic: false });
	render(<App />);
	await signIn();
	await user.click(screen.getByRole("button", { name: "Share map" }));
	expect(await navigator.clipboard.readText()).toBe(
		`${location.origin}/?visited=FR.IT`,
	);
});

it("sends the empty stamp slot to the search", async () => {
	render(<App />);
	await signedOut();
	await userEvent.click(screen.getByRole("button", { name: /Add a stamp/ }));
	expect(screen.getByRole("combobox")).toHaveFocus();
});

it("hides printing until the shop opens", async () => {
	vi.stubEnv("VITE_PRINT", "0");
	render(<App />);
	await signedOut();
	await userEvent.type(screen.getByRole("combobox"), "italy{Enter}");
	expect(screen.queryByRole("link", { name: "Print" })).toBeNull();
	vi.unstubAllEnvs();
});

it("links to printing once there's a stamp", async () => {
	vi.stubEnv("VITE_PRINT", "1");
	render(<App />);
	await signedOut();
	expect(screen.queryByRole("link", { name: "Print" })).toBeNull();
	await userEvent.type(screen.getByRole("combobox"), "italy{Enter}");
	expect(screen.getByRole("link", { name: "Print" })).toHaveAttribute(
		"href",
		"/print?visited=IT",
	);
	vi.unstubAllEnvs();
});

it("draws the stamps in the chosen style and remembers it", async () => {
	vi.stubEnv("VITE_PRINT", "1");
	const { unmount } = render(<App />);
	await signedOut();
	expect(
		screen.queryByRole("radiogroup", { name: "Stamp style" }),
	).not.toBeInTheDocument();
	await userEvent.type(screen.getByRole("combobox"), "italy{Enter}");
	await userEvent.click(screen.getByRole("radio", { name: "Native name" }));
	expect(screen.getByRole("link", { name: "Print" })).toHaveAttribute(
		"href",
		"/print?visited=IT&style=type",
	);
	unmount();
	render(<App />);
	await signedOut();
	expect(screen.getByRole("radio", { name: "Native name" })).toBeChecked();
	vi.unstubAllEnvs();
});

it("remembers a manual dark mode choice", async () => {
	render(<App />);
	await userEvent.click(
		screen.getByRole("button", { name: "Switch to dark mode" }),
	);
	expect(document.documentElement.dataset.theme).toBe("dark");
	expect(localStorage.getItem("theme")).toBe("dark");
	expect(
		screen.getByRole("button", { name: "Switch to light mode" }),
	).toBeInTheDocument();
	delete document.documentElement.dataset.theme;
});

const openItaly = () =>
	userEvent.click(screen.getByRole("button", { name: /^Edit Italy/ }));
const addYear = async (year: string) => {
	await userEvent.type(screen.getByLabelText("Year"), year);
	await userEvent.click(screen.getByRole("button", { name: "Add year" }));
};

describe("years", () => {
	it("keeps them in the browser when signed out, oldest first", async () => {
		localStorage.setItem("visitedCountries", '["IT"]');
		render(<App />);
		await signedOut();
		await openItaly();
		await addYear("2019");
		await addYear("2016");
		await addYear("2019");
		expect(localStorage.getItem("visitYears")).toBe('{"IT":[2016,2019]}');
		await userEvent.click(screen.getByRole("button", { name: "Remove 2019" }));
		expect(localStorage.getItem("visitYears")).toBe('{"IT":[2016]}');
	});

	it("saves each one to the account", async () => {
		db.loadCountries.mockResolvedValue({
			codes: ["IT"],
			years: { IT: [2016] },
		});
		db.addYears.mockResolvedValue(undefined);
		db.removeYear.mockResolvedValue(undefined);
		render(<App />);
		await signIn();
		await openItaly();
		await addYear("2019");
		expect(db.addYears).toHaveBeenCalledWith("user-1", { IT: [2019] });
		await userEvent.click(screen.getByRole("button", { name: "Remove 2016" }));
		expect(db.removeYear).toHaveBeenCalledWith("user-1", "IT", 2016);
		expect(localStorage.getItem("accountYears")).toBe('{"IT":[2019]}');
	});

	it("takes back a year that couldn't be saved and says so", async () => {
		db.loadCountries.mockResolvedValue({
			codes: ["IT"],
			years: { IT: [2016] },
		});
		db.addYears.mockRejectedValue(new Error("offline"));
		render(<App />);
		await signIn();
		await openItaly();
		await addYear("2019");
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Couldn't save the year for Italy",
		);
		expect(screen.queryByRole("button", { name: "Remove 2019" })).toBeNull();
		expect(
			screen.getByRole("button", { name: "Remove 2016" }),
		).toBeInTheDocument();
	});

	it("brings them back when removing a stamp is undone", async () => {
		db.loadCountries.mockResolvedValue({
			codes: ["IT"],
			years: { IT: [2016] },
		});
		db.addCountries.mockResolvedValue(undefined);
		db.addYears.mockResolvedValue(undefined);
		db.removeCountry.mockResolvedValue(undefined);
		render(<App />);
		await signIn();
		await openItaly();
		await userEvent.click(screen.getByRole("button", { name: "Remove stamp" }));
		expect(screen.queryByRole("button", { name: /^Edit Italy/ })).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Undo" }));
		expect(
			screen.getByRole("button", { name: "Edit Italy, 2016" }),
		).toBeInTheDocument();
		expect(db.addYears).toHaveBeenCalledWith("user-1", { IT: [2016] });
	});

	it("moves them to the account on sign-in, without ones left by removed stamps", async () => {
		localStorage.setItem("visitedCountries", '["IT"]');
		localStorage.setItem("visitYears", '{"IT":[2016],"JP":[2001]}');
		db.addCountries.mockResolvedValue(undefined);
		db.addYears.mockResolvedValue(undefined);
		db.loadCountries.mockResolvedValue({
			codes: ["IT"],
			years: { IT: [2016] },
		});
		render(<App />);
		await signIn();
		expect(db.addYears).toHaveBeenCalledWith("user-1", { IT: [2016] });
		expect(localStorage.getItem("visitYears")).toBeNull();
	});

	it("keeps the local ones when moving them fails", async () => {
		localStorage.setItem("visitedCountries", '["IT"]');
		localStorage.setItem("visitYears", '{"IT":[2016]}');
		db.addCountries.mockResolvedValue(undefined);
		db.addYears.mockRejectedValue(new Error("offline"));
		render(<App />);
		await signIn();
		expect(localStorage.getItem("visitedCountries")).toBe('["IT"]');
		expect(localStorage.getItem("visitYears")).toBe('{"IT":[2016]}');
	});
});
