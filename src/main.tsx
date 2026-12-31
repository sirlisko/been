import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./styles/index.css";
import App from "./App.tsx";
import PrintPage from "./components/PrintPage.tsx";
import SharedMap, { ProfileMap } from "./components/SharedMap.tsx";
import { loadAnalytics } from "./lib/analytics.ts";
import { rememberSharedMap } from "./lib/localCountries.ts";
import { applyTheme, storedTheme } from "./lib/theme.ts";
import { parseShareParam } from "./utils/countries.ts";
import { parsePosterParams } from "./utils/poster.ts";
import { parseShareName } from "./utils/shareMeta.ts";

applyTheme(storedTheme());
loadAnalytics();

const params = new URLSearchParams(location.search);
const shared = parseShareParam(params.get("visited"));
const printing = location.pathname === "/print";
const poster = printing ? parsePosterParams(params) : null;
const username = location.pathname.match(/^\/@([\w-]{3,20})\/?$/)?.[1];
// A poster link lists countries too, but it isn't a map someone sent
if (!printing && (shared || username))
	rememberSharedMap(location.pathname + location.search);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
	navigator.serviceWorker.register("/sw.js");
}

// biome-ignore lint/style/noNonNullAssertion: #root is defined in index.html
createRoot(document.getElementById("root")!).render(
	<StrictMode>
		{poster?.visited.length ? (
			<PrintPage
				spec={poster}
				fulfil={params.has("fulfil")}
				ordered={params.get("ordered") ?? undefined}
			/>
		) : username ? (
			<ProfileMap username={username.toLowerCase()} />
		) : shared ? (
			<SharedMap countries={shared} name={parseShareName(params.get("name"))} />
		) : (
			<App />
		)}
	</StrictMode>,
);
