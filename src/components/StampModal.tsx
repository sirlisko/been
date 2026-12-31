import { useState } from "react";
import type { CountryCode } from "../types";
import { getCountryName } from "../utils/countries";
import type { FlagArt } from "../utils/flagArt";
import type { StampStyle } from "../utils/poster";
import Modal from "./Modal";
import { secondaryButtonClass } from "./Page";
import Stamp from "./Stamp";

// Mirrors the check on country_visits.year
const FIRST_YEAR = 1900;

interface Props {
	code: CountryCode;
	style?: StampStyle;
	flag?: FlagArt;
	years: number[];
	error?: string;
	onToggleYear: (year: number) => void;
	onRemove: () => void;
	onClose: () => void;
}

const StampModal = ({
	code,
	style,
	flag,
	years,
	error,
	onToggleYear,
	onRemove,
	onClose,
}: Props) => {
	const [value, setValue] = useState("");
	const thisYear = new Date().getFullYear();

	const add = (e: React.FormEvent) => {
		e.preventDefault();
		const year = Number(value);
		if (!years.includes(year)) onToggleYear(year);
		setValue("");
	};

	return (
		<Modal onClose={onClose}>
			<div className="flex flex-col gap-6">
				<div className="flex items-center gap-5 pr-8">
					<div className="shrink-0 w-24">
						<Stamp code={code} style={style} flag={flag} />
					</div>
					<h2 className="m-0 font-display font-bold text-3xl tracking-tight">
						{getCountryName(code)}
					</h2>
				</div>

				<div className="flex flex-col gap-3">
					<h3 className="m-0 font-semibold">Years you went</h3>
					{years.length > 0 && (
						<ul className="m-0 p-0 list-none flex flex-wrap gap-2">
							{years.map((year) => (
								<li
									key={year}
									className="flex items-center rounded-lg border border-line pl-3.5 font-semibold"
								>
									{year}
									<button
										type="button"
										aria-label={`Remove ${year}`}
										onClick={() => onToggleYear(year)}
										className="w-11 h-11 text-xl leading-none text-muted hover:text-red"
									>
										×
									</button>
								</li>
							))}
						</ul>
					)}
					<form onSubmit={add} className="flex gap-2">
						<input
							type="number"
							inputMode="numeric"
							aria-label="Year"
							required
							min={FIRST_YEAR}
							max={thisYear}
							placeholder={thisYear.toString()}
							value={value}
							onChange={(e) => setValue(e.target.value)}
							className="w-28 h-12 px-3.5 rounded-lg border-[1.5px] border-line bg-page text-base text-ink placeholder:text-muted focus:outline-none focus:border-blue"
						/>
						<button type="submit" className={secondaryButtonClass}>
							Add year
						</button>
					</form>
					{error && (
						<p role="alert" className="m-0 text-sm text-red font-semibold">
							{error}
						</p>
					)}
				</div>

				<div className="pt-4 border-t border-line">
					<button
						type="button"
						onClick={onRemove}
						className="inline-flex items-center min-h-11 px-1 font-semibold text-red underline underline-offset-4"
					>
						Remove stamp
					</button>
				</div>
			</div>
		</Modal>
	);
};

export default StampModal;
