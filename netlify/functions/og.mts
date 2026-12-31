import { Resvg } from "@resvg/resvg-js";
import { parseShareParam } from "../../src/utils/countries.ts";
import { SHARE_IMAGE, shareImage } from "../../src/utils/shareImage.ts";
import { parseShareName } from "../../src/utils/shareMeta.ts";

// This file is .mts because Netlify would otherwise run it as CommonJS, which
// can't load the map shapes there.

// Shipped with the function by included_files in netlify.toml
const FONTS = [
	"netlify/fonts/bricolage-800.ttf",
	"netlify/fonts/instrument-sans-600.ttf",
];

export default (request: Request) => {
	const url = new URL(request.url);
	const list = url.pathname.match(/^\/og\/([\w.]+)\.png$/)?.[1];
	const codes = parseShareParam(list ?? null);
	if (!codes?.length) return new Response("Not found", { status: 404 });

	const name = parseShareName(url.searchParams.get("name"));
	const png = new Resvg(shareImage(codes, name), {
		fitTo: { mode: "width", value: SHARE_IMAGE.width },
		font: { fontFiles: FONTS, loadSystemFonts: false },
	})
		.render()
		.asPng();
	return new Response(new Uint8Array(png), {
		headers: {
			"Content-Type": "image/png",
			"Cache-Control": "public, max-age=86400",
			// Kept by Netlify until the next deploy, which may redraw it
			"Netlify-CDN-Cache-Control": "public, durable, max-age=31536000",
		},
	});
};

export const config = { path: "/og/:file" };
