import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { bundle, transform } from "lightningcss";

/*
import.meta
https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import.meta
https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/import.meta

URL
https://developer.mozilla.org/en-US/docs/Web/API/URL
https://developer.mozilla.org/zh-CN/docs/Web/API/URL

How to read environment variables from Node.js
https://nodejs.org/learn/command-line/how-to-read-environment-variables-from-nodejs?f_link_type=inline&flow_extra=eyJkb2NfaWQiOiI2NjU5OWQyYTczMDUwOGVhLTJmOWM5OWNiMTMwOTU0NmUiLCJpbmxpbmVfZGlzcGxheV9wb3NpdGlvbiI6MCwiZmxvd19leHRyYSI6eyJkb2NfaWQiOiI2NjU5OWQyYTczMDUwOGVhLTJmOWM5OWNiMTMwOTU0NmUiLCJpbmxpbmVfZGlzcGxheV9wb3NpdGlvbiI6MCwidXJsIjoiLi4ifX0%3D#processenv

1. import.meta.url
	import.meta.url 是 ES Module 的内置属性，返回当前模块的完整文件 URL。
	它是模块自省的入口点，让模块能够获取自身信息：

2. new URL()
	new URL() 是浏览器原生 API，用于解析 URL。
	关键特性在于第二个参数提供基准 URL，使相对路径解析成为可能：

3. fileURLToPath()
	fileURLToPath() 是 Node.js url 模块提供的函数，用于将 file:// URL 转换为当前操作系统可识别的本地文件系统路径。

4. path.resolve()
	path.resolve() 会将一系列路径片段从右到左解析为一个绝对路径。

5. process
	process 对象提供关于当前 Node.js 进程的信息，并可对其进行控制。
*/

// import.meta.url: file:///D:/Develop/My%20Repositories/Github/CommonUI/scripts/build_css.js
// console.log(`import.meta.url: ${import.meta.url}`);

// new URL(".", import.meta.url): file:///D:/Develop/My%20Repositories/Github/CommonUI/scripts/
// console.log(`new URL(".", import.meta.url): ${new URL(".", import.meta.url)}`);

// new URL(".", import.meta.url).toString(): file:///D:/Develop/My%20Repositories/Github/CommonUI/scripts/
// console.log(`new URL(".", import.meta.url).toString(): ${new URL(".", import.meta.url).toString()}`);

// fileURLToPath(new URL(".", import.meta.url)): D:\Develop\My Repositories\Github\CommonUI\scripts\
// console.log(`fileURLToPath(new URL(".", import.meta.url)): ${fileURLToPath(new URL(".", import.meta.url))}`);

const ROOT = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
const CSS_ENTRY = path.join(ROOT, "src", "css", "index.css");
const CSS_OUTPUT = path.join(ROOT, "dist", "css");
const CSS_TARGETS = {
	chrome: 100 << 16,
};

export async function buildCss() {
	await mkdir(CSS_OUTPUT, { recursive: true });

	const result = bundle({
		filename: CSS_ENTRY,
		targets: CSS_TARGETS,
	});
	await writeFile(path.join(CSS_OUTPUT, "common_ui.css"), result.code);

	const minified = transform({
		filename: CSS_ENTRY,
		code: result.code,
		minify: true,
		targets: CSS_TARGETS,
	});
	await writeFile(path.join(CSS_OUTPUT, "common_ui.min.css"), minified.code);
}

/**
 * Node.js 中的 process.argv
 *
 * process.argv 是 Node.js 提供的一个数组，用于获取启动进程时传入的命令行参数。
 * 它是 process 全局对象的一个属性，无需 require 即可直接使用。
 *
 * 数组结构
 *     argv[0]：Node.js 可执行文件路径（process.execPath）。
 *     argv[1]：当前执行的 JavaScript 文件路径。
 *     argv[2] 及之后：用户传入的命令行参数。
 */

/*
process.argv.forEach((val, index) => {
	console.log(`${index}: ${val}`);
	// 0: C:\Users\youzh\AppData\Local\fnm_multishells\19568_1797331515691\node.exe
	// 1: D:\Develop\My Repositories\Github\CommonUI\scripts\build_css.js
});
*/

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	buildCss().catch((error) => {
		console.error("CSS build failed:", error);
		process.exitCode = 1;
	});
}
