import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { CountryCode } from "../types";
import CountryList from "./CountryList";
import { stampTilt } from "./PosterStamp";

const us = "US" as CountryCode;
const fr = "FR" as CountryCode;

describe("CountryList", () => {
	it("renders country names sorted alphabetically", () => {
		render(<CountryList countries={[us, fr]} onOpen={vi.fn()} />);
		expect(
			screen.getAllByRole("button").map((b) => b.getAttribute("aria-label")),
		).toEqual(["Edit France", "Edit United States"]);
	});

	it("renders nothing when the list is empty", () => {
		const { container } = render(
			<CountryList countries={[]} onOpen={vi.fn()} />,
		);
		expect(container.querySelectorAll("button")).toHaveLength(0);
	});

	it("calls onOpen with the clicked country", async () => {
		const onOpen = vi.fn();
		render(<CountryList countries={[us, fr]} onOpen={onOpen} />);
		await userEvent.click(screen.getByRole("button", { name: /france/i }));
		expect(onOpen).toHaveBeenCalledExactlyOnceWith(fr);
	});

	it("is read-only without onOpen", () => {
		render(<CountryList countries={[us]} />);
		expect(
			screen.getByRole("button", { name: "United States" }),
		).toBeDisabled();
	});

	it("titles each stamp with the name as the country writes it", () => {
		render(<CountryList countries={["JP" as CountryCode, fr]} />);
		expect(screen.getByText("日本")).toHaveAttribute("lang", "ja-Jpan-JP");
		expect(screen.getByText("Japan")).toBeInTheDocument();
		// Same in English: no second name underneath
		expect(screen.getAllByText("France")).toHaveLength(1);
	});

	it("writes the years under the stamps that have them", () => {
		render(<CountryList countries={[fr, us]} years={{ FR: [2016, 2019] }} />);
		expect(screen.getByText("2016, 2019")).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "France, 2016, 2019" }),
		).toBeInTheDocument();
	});

	it("shortens a long list of years to the last two", () => {
		render(
			<CountryList countries={[fr]} years={{ FR: [2011, 2014, 2022, 2024] }} />,
		);
		expect(screen.getByText("… 2022, 2024")).toBeInTheDocument();
	});

	it("ends with an extra cell when given one", () => {
		render(<CountryList countries={[fr]} after={<span>Add a stamp</span>} />);
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
	});

	it("tilts each country the same wherever it sits in the list", () => {
		expect(stampTilt(fr)).toBe(stampTilt("FR" as CountryCode));
		const tilts = ["IT", "FR", "JP", "BR", "US", "EG"].map((c) =>
			stampTilt(c as CountryCode),
		);
		expect(new Set(tilts).size).toBeGreaterThan(1);
	});
});
