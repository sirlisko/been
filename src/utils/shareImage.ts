import countriesShapes, {
	HEIGHT,
	VIEW_BOX,
	WIDTH,
} from "world-map-country-shapes";
import type { CountryCode } from "../types";
import { countStates } from "./countries";
import { fillFor } from "./mapFill";
import { BLUE, INK, MUTED, PAPER, PRINT_FILL, RED } from "./posterTheme";
import { escapeAttr } from "./shareMeta";

// The size link previews are shown at
export const SHARE_IMAGE = { width: 1200, height: 630 };

const { width: W, height: H } = SHARE_IMAGE;
const BORDER = 20;
const STRIPE = 20;
const LEFT = 60;
const MAP_WIDTH = 1010;
const TITLE_WIDTH = 900;

const DISPLAY = 'font-family="Bricolage Grotesque" font-weight="800"';
const BODY = 'font-family="Instrument Sans" font-weight="600"';

// What the bundled font can draw; a name beyond it would come out as boxes
const DRAWABLE = /^[\x20-\x7e\xc0-\xff’]+$/;

// SVG text can't be measured before it renders, so widths are estimated
const titleSize = (title: string) => {
	const ems = [...title].reduce(
		(sum, char) => sum + (/[A-Zmw@]/.test(char) ? 0.8 : 0.5),
		0,
	);
	return Math.min(54, TITLE_WIDTH / ems);
};

function airmailEdge() {
	const reach = W + H;
	const stripes = [];
	for (let x = -reach; x < reach; x += STRIPE * 4) {
		for (const [offset, fill] of [
			[0, RED],
			[STRIPE * 2, BLUE],
		] as const)
			stripes.push(
				`<rect x="${x + offset}" y="${-reach}" width="${STRIPE}" height="${reach * 2}" fill="${fill}"/>`,
			);
	}
	return `<rect width="${W}" height="${H}" fill="#fff"/><g transform="rotate(45)">${stripes.join("")}</g><rect x="${BORDER}" y="${BORDER}" width="${W - BORDER * 2}" height="${H - BORDER * 2}" fill="${PAPER}"/>`;
}

function worldMap(codes: CountryCode[]) {
	const fill = fillFor({ selected: codes });
	const paths = countriesShapes.map(
		({ id, shape }) =>
			`<path d="${shape}" fill="${PRINT_FILL[fill(id as CountryCode)]}"/>`,
	);
	return `<svg x="155" y="92" width="${MAP_WIDTH}" height="${(MAP_WIDTH * HEIGHT) / WIDTH}" viewBox="${VIEW_BOX}" stroke="${PAPER}">${paths.join("")}</svg>`;
}

// The link preview for a shared map
export function shareImage(codes: CountryCode[], name?: string): string {
	const { count, percentage } = countStates(codes);
	const title =
		name && DRAWABLE.test(name)
			? `Where ${name} has been`
			: "Where they’ve been";
	const size = titleSize(title);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${airmailEdge()}${worldMap(codes)}
<text x="${LEFT}" y="98" ${DISPLAY} font-size="${size}" letter-spacing="${-size * 0.028}" fill="${INK}">${escapeAttr(title)}</text>
<text x="${W - LEFT}" y="96" text-anchor="end" ${DISPLAY} font-size="40" fill="${BLUE}">Been</text>
<text x="${LEFT}" y="540" ${DISPLAY} font-size="120" letter-spacing="-4" fill="${INK}">${count}</text>
<text x="${LEFT}" y="580" ${BODY} font-size="28" fill="${MUTED}">${count === 1 ? "country" : "countries"}, ${percentage}% of the world</text></svg>`;
}
