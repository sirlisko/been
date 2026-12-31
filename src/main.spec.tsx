import { act } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("./lib/supabase", () => ({ supabase: null }));

const open = async (url: string) => {
	history.replaceState(null, "", url);
	document.body.innerHTML = '<div id="root"></div>';
	vi.resetModules();
	await act(() => import("./main"));
};

beforeEach(() => localStorage.clear());

it("remembers the shared map it opens", async () => {
	await open("/?visited=IT.FR&name=Luca");
	expect(localStorage.getItem("lastSharedMap")).toBe(
		"/?visited=IT.FR&name=Luca",
	);
});

it("keeps the shared map when a poster is opened after it", async () => {
	localStorage.setItem("lastSharedMap", "/?visited=JP");
	await open("/print?visited=IT.FR");
	expect(localStorage.getItem("lastSharedMap")).toBe("/?visited=JP");
});
