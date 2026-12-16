import path from "node:path";
import { glob, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { rolldown } from "rolldown";
import { dts } from "rolldown-plugin-dts";

const ROOT = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
const JS_ENTRY = path.join(ROOT, "src", "js", "index.ts");
const JS_OUTPUT_DIR = path.join(ROOT, "dist", "js");
const TYPES_OUTPUT = path.join(ROOT, "dist", "js", "types", "index.d.ts");
const TSCONFIG = path.join(ROOT, "tsconfig.json");

async function writeBundle(bundle, output) {
	try {
		await bundle.write(output);
	} finally {
		await bundle.close();
	}
}

export async function buildJs() {
	await mkdir(JS_OUTPUT_DIR, { recursive: true });
	await mkdir(path.dirname(TYPES_OUTPUT), { recursive: true });
	// await rm(path.join(JS_OUTPUT_DIR, "common_ui.js"), { force: true });
	/*
	await Promise.all(
		["common_ui.js", "common_ui.esm.js", "common_ui.module.js", "common_ui.commonjs.js"].map((file) =>
			rm(path.join(JS_OUTPUT_DIR, file), { force: true }),
		),
	);
	*/
	const previousBundles = await Array.fromAsync(glob("common_ui*.js", { cwd: JS_OUTPUT_DIR }));
	await Promise.all(previousBundles.map((file) => rm(path.join(JS_OUTPUT_DIR, file), { force: true })));

	const jsBundle = await rolldown({ input: JS_ENTRY });
	try {
		for (const format of [
			/*
				es/esm/module 是等价的, cjs/commonjs 是等价的，都是 ES Module 和 CommonJS 的不同写法
				通常只需 IIFE、CJS、UMD、ESM 四种实际格式。
			*/
			{ name: "es", format: "es" },
			{ name: "cjs", format: "cjs" },
			// { name: "esm", format: "esm" },
			// { name: "module", format: "module" },
			// { name: "commonjs", format: "commonjs" },
			{ name: "iife", format: "iife", globalName: "CommonUI", exports: "named" },
			{ name: "umd", format: "umd", globalName: "CommonUI", exports: "named" },
		]) {
			await jsBundle.write({
				file: path.join(JS_OUTPUT_DIR, `common_ui.${format.name}.js`),
				format: format.format,
				...(["iife", "umd"].includes(format.format) ? { name: format.globalName, exports: format.exports } : {}),
			});
		}
	} finally {
		await jsBundle.close();
	}

	const typesBundle = await rolldown({
		input: JS_ENTRY,
		plugins: [
			dts({
				dtsOnly: true,
				generator: "oxc",
				tsconfig: TSCONFIG,
			}),
		],
	});
	await writeBundle(typesBundle, {
		file: TYPES_OUTPUT,
		format: "es",
	});
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	buildJs().catch((error) => {
		console.error("JavaScript build failed:", error);
		process.exitCode = 1;
	});
}
