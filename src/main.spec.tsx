import { beforeEach, expect, it, vi } from "vitest";

vi.mock("./lib/supabase", () => ({ supabase: null }));
// Only the setup around the page is tested: a mounted one would outlive the test
vi.mock("react-dom/client", () => ({
	createRoot: () => ({ render: vi.fn() }),
}));

const open = async (url: string) => {
	history.replaceState(null, "", url);
	vi.resetModules();
	await import("./main");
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
