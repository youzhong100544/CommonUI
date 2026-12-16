import { buildCss } from "./build_css.js";
import { buildJs } from "./build_js.js";

async function build() {
	await Promise.all([buildCss(), buildJs()]);
	console.log("CommonUI build completed.");
}

build().catch((error) => {
	console.error("CommonUI build failed:", error);
	process.exitCode = 1;
});
