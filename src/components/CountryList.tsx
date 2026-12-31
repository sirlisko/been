import type { ReactNode } from "react";
import type { CountryCode, Years } from "../types";
import { getCountryName, sortByName } from "../utils/countries";
import type { Flags } from "../utils/flagArt";
import type { StampStyle } from "../utils/poster";
import Stamp from "./Stamp";

interface Props {
	countries: CountryCode[];
	style?: StampStyle;
	flags?: Flags | null;
	// Written under each stamp
	years?: Years;
	onOpen?: (code: CountryCode) => void;
	// A last cell after the stamps, e.g. a slot for adding one
	after?: ReactNode;
}

export const stampGridClass =
	"m-0 p-0 list-none grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-3 md:gap-4";

// Only the last two fit under a stamp
const caption = (years: number[]) =>
	(years.length > 2 ? "… " : "") + years.slice(-2).join(", ");

const CountryList = ({
	countries,
	style,
	flags,
	years = {},
	onOpen,
	after,
}: Props) => (
	<ul className={stampGridClass}>
		{sortByName(countries).map((code) => {
			const name = getCountryName(code);
			const visited = years[code];
			const label = visited ? `${name}, ${visited.join(", ")}` : name;
			return (
				<li key={code}>
					<button
						type="button"
						onClick={() => onOpen?.(code)}
						disabled={!onOpen}
						aria-label={onOpen ? `Edit ${label}` : label}
						title={onOpen ? `Edit ${name}` : undefined}
						className="block w-full p-0 border-0 bg-transparent text-left transition-transform enabled:hover:-translate-y-0.5 disabled:cursor-default"
					>
						<Stamp code={code} style={style} flag={flags?.[code]} />
						{visited && (
							<span className="block mt-1 text-xs text-center text-muted truncate">
								{caption(visited)}
							</span>
						)}
					</button>
				</li>
			);
		})}
		{after && <li>{after}</li>}
	</ul>
);

export default CountryList;
