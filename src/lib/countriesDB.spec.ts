import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CountryCode } from "../types";

const { mockSelectEq, mockUpsert, mockDeleteEq, mockYearEq } = vi.hoisted(
	() => ({
		mockSelectEq: vi.fn(),
		mockUpsert: vi.fn(),
		mockDeleteEq: vi.fn(),
		mockYearEq: vi.fn(),
	}),
);

vi.mock("./supabase", () => ({
	supabase: {
		from: vi.fn().mockReturnValue({
			select: vi.fn().mockReturnValue({ eq: mockSelectEq }),
			upsert: mockUpsert,
			delete: vi.fn().mockReturnValue({
				eq: vi.fn().mockReturnValue({ eq: mockDeleteEq }),
			}),
		}),
	},
}));

import {
	addCountries,
	addYears,
	loadCountries,
	removeCountry,
	removeYear,
} from "./countriesDB";

beforeEach(() => {
	vi.clearAllMocks();
});

describe("loadCountries", () => {
	it("returns the user's countries with their years, oldest first", async () => {
		mockSelectEq.mockResolvedValue({
			data: [
				{ code: "US", country_visits: [{ year: 2019 }, { year: 2016 }] },
				{ code: "FR", country_visits: [] },
			],
			error: null,
		});
		await expect(loadCountries("user-1")).resolves.toEqual({
			codes: ["US", "FR"],
			years: { US: [2016, 2019] },
		});
	});

	it("throws on database errors", async () => {
		const err = { code: "PGRST301", message: "Unauthorized" };
		mockSelectEq.mockResolvedValue({ data: null, error: err });
		await expect(loadCountries("user-1")).rejects.toEqual(err);
	});
});

describe("addCountries", () => {
	it("upserts one row per country, ignoring duplicates", async () => {
		mockUpsert.mockResolvedValue({ error: null });
		await addCountries("user-1", ["US", "FR"] as CountryCode[]);
		expect(mockUpsert).toHaveBeenCalledWith(
			[
				{ user_id: "user-1", code: "US" },
				{ user_id: "user-1", code: "FR" },
			],
			{ onConflict: "user_id,code", ignoreDuplicates: true },
		);
	});

	it("throws when the upsert fails", async () => {
		const err = { code: "500", message: "Internal error" };
		mockUpsert.mockResolvedValue({ error: err });
		await expect(addCountries("user-1", [])).rejects.toEqual(err);
	});
});

describe("removeCountry", () => {
	it("deletes the row", async () => {
		mockDeleteEq.mockResolvedValue({ error: null });
		await removeCountry("user-1", "US" as CountryCode);
		expect(mockDeleteEq).toHaveBeenCalledWith("code", "US");
	});

	it("throws when the delete fails", async () => {
		const err = { code: "500", message: "Internal error" };
		mockDeleteEq.mockResolvedValue({ error: err });
		await expect(removeCountry("user-1", "US" as CountryCode)).rejects.toEqual(
			err,
		);
	});
});

describe("addYears", () => {
	it("upserts one row per year, ignoring duplicates", async () => {
		mockUpsert.mockResolvedValue({ error: null });
		await addYears("user-1", { US: [2016, 2019], FR: [2020] });
		expect(mockUpsert).toHaveBeenCalledWith(
			[
				{ user_id: "user-1", code: "US", year: 2016 },
				{ user_id: "user-1", code: "US", year: 2019 },
				{ user_id: "user-1", code: "FR", year: 2020 },
			],
			{ onConflict: "user_id,code,year", ignoreDuplicates: true },
		);
	});

	it("doesn't call the database without any", async () => {
		await addYears("user-1", { US: [] });
		expect(mockUpsert).not.toHaveBeenCalled();
	});
});

describe("removeYear", () => {
	it("deletes just that year", async () => {
		mockDeleteEq.mockReturnValue({ eq: mockYearEq });
		mockYearEq.mockResolvedValue({ error: null });
		await removeYear("user-1", "US" as CountryCode, 2016);
		expect(mockDeleteEq).toHaveBeenCalledWith("code", "US");
		expect(mockYearEq).toHaveBeenCalledWith("year", 2016);
	});
});
