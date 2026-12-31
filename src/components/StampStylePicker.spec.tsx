import { render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { CountryCode } from "../types";
import StampStylePicker from "./StampStylePicker";

it("previews the real flag before a style that uses it is chosen", async () => {
	const { container } = render(
		<StampStylePicker
			value="ground"
			onChange={vi.fn()}
			sample={"US" as CountryCode}
		/>,
	);
	await waitFor(() => expect(container.innerHTML).toContain("flag-US-"));
});
