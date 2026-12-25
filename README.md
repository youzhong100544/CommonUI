# CommonUI

## 1. 相关文档

TypeScript：[https://www.typescriptlang.org/](https://www.typescriptlang.org/)  
TypeScript Documentation：[https://www.typescriptlang.org/docs/](https://www.typescriptlang.org/docs/)  

Oxc：[https://oxc.rs/](https://oxc.rs/)  
Oxc Getting Started：[https://oxc.rs/docs/guide/introduction.html](https://oxc.rs/docs/guide/introduction.html)  

## 2. 项目架构

```text
Node.js
  └─ npm
       ├─ dependencies
       └─ devDependencies
            ├─ Lightning CSS
            ├─ Rolldown
            ├─ Oxlint
            ├─ Oxfmt
            └─ TypeScript
```

## 3. 依赖说明

**TypeScript**  

基础最小依赖（只做 TS 开发、类型检查、编译，不含打包）

```text
npm install -D typescript
```

|    包名     |       作用        |                                                                                                          说明                                                                                  |
|:-----------:|:-----------------:|:----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------:|
| typescript  | TypeScript 编译器 | 提供 `tsc` 命令，用于语法校验和类型检查，也可以将 `.ts` 编译成 JS、生成类型声明 `.d.ts`。本项目通过 `noEmit` 配置让 `tsc` 只做类型检查；项目里必须安装，不要只依赖全局 `tsc`，保证团队版本一致 |

如果 TypeScript 需要 Node.js API 类型时，需要安装 @types/node

|    包名     |       作用        |                                                                          说明                                                                           |
|:-----------:|:-----------------:|:-------------------------------------------------------------------------------------------------------------------------------------------------------:|
| @types/node | Node.js 类型定义  | Node.js 内置 API 的类型定义文件。使用 `fs`、`path`、`process`、`Buffer` 等 Node 原生模块时，TS 能识别类型、给提示、不飘红；**浏览器前端项目不需要这个** |

如果你要在 Node 里直接运行 TS（开发调试，不用先 tsc 编译）

|      包名      |        作用         |                             说明                               |
|:--------------:|:-------------------:|:--------------------------------------------------------------:|
| ts-node 或 tsx | TS 代码直接运行工具 | 无需预编译即可直接执行 .ts 文件，tsx 通常更快，对 ESM 支持更好 |
|    nodemon     | 文件监听与自动重启  |    配合 ts-node 使用，文件变更时自动重启服务，提升开发效率     |

---

**Rolldown**  

|         包名          |        作用        |                                      说明                                       |
|:---------------------:|:------------------:|:-------------------------------------------------------------------------------:|
|       rolldown        |    JavaScript 打包 |             将 TypeScript 入口打包为 ESM、CJS、IIFE 和 UMD 格式                 |
|  rolldown-plugin-dts  |    类型声明生成    |                  在构建过程中生成 TypeScript `.d.ts` 声明文件                   |

**Lightning CSS**  

|   包名       |       作用       |                                  说明                                  |
|:------------:|:----------------:|:----------------------------------------------------------------------:|
| lightningcss |  CSS 打包与压缩  | 打包 CSS 入口及其导入，并生成普通和压缩后的 CSS 文件                   |

**Oxlint 和 Oxfmt**  

| 组织 |      包名       |       作用       |                          说明                          |
|:----:|:---------------:|:----------------:|:------------------------------------------------------:|
| Oxc  |     oxlint      | 代码静态检查工具 |                    检查 JavaScript 和 TypeScript 代码  |
|      | oxlint-tsgolint | 类型感知规则支持 | 为 Oxlint 提供 TypeScript 类型感知规则                 |
|      |      oxfmt      |  代码格式化工具  |                    格式化项目源代码                    |

## 4. 项目规划

### 4.1. 项目目标

- 使用原生 HTML、CSS、TypeScript + ES Modules 开发静态 UI 组件库。
- 类似 Layui，服务后台管理、博客等页面。
- 浏览器负责组件展示和交互；Node.js 仅用于开发、检查和构建。
- 不使用 Vue、React、Webpack、Vite 等框架或重型构建工具。

### 4.2. 技术路线

- 开发环境：Node.js >=26.0.0、npm >=11.20.0
- JavaScript：TypeScript + ES Modules
- 类型检查：tsc --noEmit
- JS 构建：Rolldown
- 类型声明：rolldown-plugin-dts
- CSS 构建：Lightning CSS
- 代码检查：Oxlint
- 格式化：Oxfmt
- 包管理：npm + package-lock.json

### 4.3. 首版构建产物

```text
dist/
├─ css/
│  ├─ common_ui.css
│  └─ common_ui.min.css
└─ js/
   ├─ common_ui.es.js
   ├─ common_ui.cjs.js
   ├─ common_ui.iife.js
   ├─ common_ui.umd.js
   └─ types/
      └─ index.d.ts
```

- 只输出四种实际格式：ESM、CJS、IIFE、UMD。
- .cjs.js 保留为形式说明，不作为 Node 模块导入。
- IIFE 全局变量为 CommonUI。
- 构建前通过 Node 原生 glob 清理旧的 common_ui*.js 文件。

CSS 和 JS 分开引入；
纯样式组件无需加载 JS。
JS 产物提供 ESM、CJS、IIFE 和 UMD 四种格式，类型声明放在 dist/js/types/index.d.ts。

### 4.4. 组件与命名约定

- 样式类统一使用 c_ui- 前缀，例如 c_ui-btn、c_ui-btn--primary。
- CSS 自定义属性建议使用 --c_ui- 前缀。
- HTML 负责组件结构，CSS 负责外观，TypeScript 负责必要的交互。
- 交互组件应有明确的初始化、事件和销毁约定，并考虑键盘操作、焦点管理及必要的无障碍属性。
- 组件的公共调用方式在实现前确定一种主模式，避免首版并行维护多套 API。

### 4.5. 建议源码组织

```text
docs/                # 安装、组件和 API 文档
examples/            # 纯 HTML 示例，直接使用构建产物
src/
├─ css/
│  ├─ tokens/        # 颜色、间距、字体等设计变量
│  ├─ base/          # 重置、排版和基础样式
│  ├─ components/    # 组件样式
│  └─ index.css      # CSS 构建入口
└─ js/
   ├─ components/    # 交互组件逻辑
   ├─ core/          # 必要的 DOM、事件等共享能力
   └─ index.ts       # 公共 API 入口
scripts/             # 构建辅助脚本
```

### 4.6. 首版组件范围

优先覆盖常见后台及内容页面需求：

- 基础样式：按钮、徽标、卡片、排版、间距和颜色。
- 表单：输入框、选择框、复选框、单选框、开关。
- 信息展示：提示框、表格、分页、空状态。
- 交互：下拉菜单、折叠面板、标签页、模态框、通知。

首版表格以静态展示为主。
复杂数据网格、图表、日期选择器、富文本编辑器等先不纳入核心范围。

### 4.7. 开发阶段

1. 确定规范：浏览器支持范围、命名、组件 API、主题和无障碍要求。
2. 打通构建链路：验证 TypeScript → Rolldown、CSS → Lightning CSS、类型声明生成及 dist 输出。
3. 建设样式基础：设计变量、重置、排版、颜色和通用规则。
4. 开发核心组件：先做基础与展示组件，再扩展交互组件。
5. 完善示例和文档：使用纯 HTML 加载 dist，确保文档对应真实使用方式。
6. 建立质量检查：oxfmt、oxlint、TypeScript 类型检查、构建和关键交互验证。

## 5. 开发文档

### 5.1. 项目初始化

1. 创建项目文件目录：CommonUI

```bash
Microsoft Windows [版本 10.0.19045.6466]
(c) Microsoft Corporation。保留所有权利。

D:\Develop\My Repositories\Github\CommonUI>
```

2. 初始化

```bash
npm init
或者
npm init -y
```

### 5.2. 安装依赖

克隆本项目后，使用锁文件安装依赖：

```bash
npm ci
```

在新项目中安装 CommonUI 使用的开发工具：

```bash
npm install -D typescript rolldown rolldown-plugin-dts lightningcss oxlint oxlint-tsgolint oxfmt
```

### 5.3. 初始化相关包配置

#### 5.3.1. 初始化 TypeScript

```bash
npx tsc --init
```

```bash
# 生成带全注释的默认配置（新手推荐）即生成默认配置文件
tsc --init

# 生成极简配置（仅保留核心项）
tsc --init --minimal
```

#### 5.3.2. 初始化 Oxlint

```bash
D:\Develop\My Repositories\Github\CommonUI>npx oxlint --init
Configuration file created

D:\Develop\My Repositories\Github\CommonUI>
D:\Develop\My Repositories\Github\CommonUI>
```

#### 5.3.3. 初始化 Oxfmt

```bash
D:\Develop\My Repositories\Github\CommonUI>npx oxfmt --init
Created `.oxfmtrc.json`.

D:\Develop\My Repositories\Github\CommonUI>
D:\Develop\My Repositories\Github\CommonUI>
```

```bash
Microsoft Windows [版本 10.0.19045.6466]
(c) Microsoft Corporation。保留所有权利。

D:\Develop\My Repositories\Github\CommonUI>.\node_modules\.bin\oxfmt --check .oxfmtrc.json
Checking formatting...

.oxfmtrc.json (0ms)

Format issues found in above 1 files. Run without `--check` to fix.
Finished in 6ms on 1 files using 4 threads.

D:\Develop\My Repositories\Github\CommonUI>
D:\Develop\My Repositories\Github\CommonUI>.\node_modules\.bin\oxfmt --check .oxfmtrc.json
Checking formatting...

All matched files use the correct format.
Finished in 2ms on 1 files using 4 threads.

D:\Develop\My Repositories\Github\CommonUI>
```

#### 5.3.4. 其他工具示例

```bash
Microsoft Windows [版本 10.0.19045.6466]
(c) Microsoft Corporation。保留所有权利。

D:\Develop\My Repositories\Github\CommonUI>
D:\Develop\My Repositories\Github\CommonUI>npm add -D oxlint-tsgolint

added 2 packages, and audited 65 packages in 8s

9 packages are looking for funding
  run `npm fund` for details

2 moderate severity vulnerabilities

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.

D:\Develop\My Repositories\Github\CommonUI>
D:\Develop\My Repositories\Github\CommonUI>
```

```bash
PS D:\Develop\My Repositories\Github\CommonUI> .\node_modules\.bin\rolldown
Fast JavaScript/TypeScript bundler in Rust with Rollup-compatible API. (rolldown v1.5.0)

USAGE rolldown -c <config> or rolldown <input> <options>

OPTIONS

  --config -c, <filename>     Path to the config file (default: rolldown.config.js).
  --dir -d, <dir>             Output directory, defaults to dist if file is not set.
  --external -e, <external>   Comma-separated list of module ids to exclude from the bundle <module-id>,....
  --format -f, <format>       Output format of the generated bundle (supports esm, cjs, iife, and umd).
  --globals -g, <globals>     Global variable of UMD / IIFE dependencies (syntax: key:value).
  --help -h,                  Show help.
  --minify -m,                Minify the bundled file.
  --name -n, <name>           Name for UMD / IIFE format outputs.
  --file -o, <file>           Single output file.
  --platform -p, <platform>   Platform for which the code should be generated (node, browser, neutral).
  --sourcemap -s, <sourcemap> Generate sourcemap (-s inline for inline, or -s for .map file).
  --version -v,               Show version number.
  --watch -w,                 Watch files in bundle and rebuild on changes.
  --advancedChunks.minShareCount <advancedChunks.minShareCount>Minimum share count of the chunk.
  --advancedChunks.minSize <advancedChunks.minSize>Minimum size of the chunk.
  --assetFileNames <name>     Name pattern for asset files.
  --banner <banner>           Code to insert the top of the bundled file (outside the wrapper function).
  --charset <charset>         Character set to use in generated JavaScript.
  --checks.bundlerTimings     Whether to emit warnings when plugins and option callbacks take significant time during the build process.
  --checks.cannotCallNamespace Whether to emit warnings when a namespace is called as a function.
  --checks.circularDependency Whether to emit warnings when detecting circular dependency.
  --checks.commonJsVariableInEsm Whether to emit warnings when a CommonJS variable is used in an ES module.
  --checks.configurationFieldConflict Whether to emit warnings when a config value is overridden by another config value with a higher priority.
  --checks.couldNotCleanDirectory Whether to emit warnings when Rolldown could not clean the output directory.
  --checks.deprecatedImportAssertion Whether to emit warnings when an import uses the legacy assert keyword instead of with.
  --checks.droppedImportAttribute Whether to emit warnings when the import attributes of an external module are dropped because the output format is not ESM.
  --checks.duplicateShebang   Whether to emit warnings when both the code and postBanner contain shebang.
  --checks.emptyImportMeta    Whether to emit warnings when import.meta is not supported with the output format and is replaced with an empty object ({}).
  --checks.eval               Whether to emit warnings when detecting uses of direct evals.
  --checks.filenameConflict   Whether to emit warnings when files generated have the same name with different contents.
  --checks.importIsUndefined  Whether to emit warnings when an imported variable is not exported.
  --checks.ineffectiveChunkOptimization Whether to emit warnings when experimental.chunkOptimization.avoidRedundantChunkLoads cannot fold modules into the chunks that already load them, because the chunk graph it plans on has an import cycle before any fold.
  --checks.ineffectiveDynamicImport Whether to emit warnings when a module is dynamically imported but also statically imported, making the dynamic import ineffective for code splitting.
  --checks.invalidAnnotation  Whether to emit warnings when a #__PURE__ / @__PURE__ annotation has no effect due to its position.
  --checks.invalidImportAttribute Whether to emit warnings when the options of a dynamic import are not statically analyzable while experimental.importAttributes is on.
  --checks.largeBarrelModules Whether to emit info logs when a barrel module has a very large number of re-exports (more than 5000).
  --checks.missingGlobalName  Whether to emit warnings when the output.globals option is missing when needed.
  --checks.missingNameOptionForIifeExport Whether to emit warnings when the output.name option is missing when needed.
  --checks.mixedExports       Whether to emit warnings when the way to export values is ambiguous.
  --checks.moduleLevelDirective Whether to emit warnings for module-level directives other than use strict.
  --checks.namespaceConflict  Whether to emit warnings when multiple star re-exports provide the same name from different modules.
  --checks.pluginTimings      Deprecated alias for bundlerTimings. Rolldown uses bundlerTimings if both options have values.
  --checks.preferBuiltinFeature Whether to emit warnings when a plugin that is covered by a built-in feature is used.
  --checks.shimmedExport      Whether to emit warnings when a missing export is replaced with an undefined binding.
  --checks.sourcemapBroken    Whether to emit warnings when a plugin transforms code without generating a sourcemap.
  --checks.toleratedTransform Whether to emit warnings when detecting tolerated transform.
  --checks.unresolvedEntry    Whether to emit warnings when an entrypoint cannot be resolved.
  --checks.unresolvedImport   Whether to emit warnings when an import cannot be resolved.
  --checks.unsupportedTsconfigOption Whether to emit warnings when a tsconfig option or combination of options is not supported.
  --chunkFileNames <name>     Name pattern for emitted secondary chunks.
  --cleanDir                  Clean output directory before emitting output.
  --codeSplitting <codeSplitting>Code splitting options. Enabled by default; use --no-codeSplitting to disable, or --codeSplitting.minSize / --codeSplitting.minShareCount to configure.
  --comments <comments>       Control comments in the output.
  --configLoader <loader>     How to load the config file (bundle, native).
  --context <context>         The entity top-level this represents.
  --cwd <cwd>                 Current working directory.
  --devtools.mode <devtools.mode>'full' (default): write JSON-lines devtools logs. 'report': write a small build report to node_modules/.rolldown/report/ instead.
  --devtools.sessionId <devtools.sessionId>Name of the 'full' mode log folder, node_modules/.rolldown/<sessionId>/.
  --dynamicImportInCjs        Dynamic import in CJS output.
  --entryFileNames <name>     Name pattern for emitted entry chunks.
  --environment <environment> Pass additional settings to the config file via process.ENV.
  --esModule                  Always generate __esModule marks in non-ESM formats, defaults to if-default-prop (use --no-esModule to always disable).
  --exports <exports>         Specify a export mode (auto, named, default, none).
  --extend                    Extend global variable defined by name in IIFE / UMD formats.
  --footer <footer>           Code to insert the bottom of the bundled file (outside the wrapper function).
  --generatedCode.preset <generatedCode.preset>.
  --generatedCode.profilerNames Whether to add readable names to internal variables for profiling purposes.
  --generatedCode.symbols     Whether to use Symbol.toStringTag for namespace objects.
  --hashCharacters <hashCharacters>Use the specified character set for file hashes.
  --inlineDynamicImports      Inline dynamic imports.
  --input <input>             Entry file.
  --intro <intro>             Code to insert the top of the bundled file (inside the wrapper function).
  --keepNames                 Keep function and class names after bundling.
  --legalComments <legalComments>Control legal comments in the output.
  --logLevel <logLevel>       Log level (silent, info, debug, warn).
  --minifyInternalExports     Minify internal exports.
  --moduleTypes <types>       Module types for customized extensions.
  --no-externalLiveBindings   Disable external live bindings.
  --no-makeAbsoluteExternalsRelative Disable normalization of external imports.
  --no-polyfillRequire        Disable require polyfill injection.
  --no-preserveEntrySignatures Avoid facade chunks for entry points.
  --no-treeshake              Disable treeshaking.
  --optimization.inlineConst <optimization.inlineConst>Enable crossmodule constant inlining.
  --optimization.pifeForModuleWrappers Use PIFE pattern for module wrappers.
  --outro <outro>             Code to insert the bottom of the bundled file (inside the wrapper function).
  --paths <paths>             Maps external module IDs to paths.
  --postBanner <postBanner>   A string to prepend to the top of each chunk. Applied after the renderChunk hook and minification.
  --postFooter <postFooter>   A string to append to the bottom of each chunk. Applied after the renderChunk hook and minification.
  --preserveModules           Preserve module structure.
  --preserveModulesRoot <preserveModulesRoot>Put preserved modules under this path at root level.
  --sanitizeFileName          Sanitize file name.
  --shimMissingExports        Create shim variables for missing exports.
  --sourcemapBaseUrl <sourcemapBaseUrl>Base URL used to prefix sourcemap paths.
  --sourcemapDebugIds         Inject sourcemap debug IDs.
  --sourcemapExcludeSources   Exclude source content from sourcemaps.
  --sourcemapFileNames <sourcemapFileNames>Name pattern for emitted sourcemaps.
  --strict <strict>           Whether to always output "use strict" directive in non-ES module outputs.
  --strictExecutionOrder      Preserve source module execution order across generated chunks.
  --topLevelVar               Rewrite top-level declarations to use var.
  --transform.assumptions.ignoreFunctionLength .
  --transform.assumptions.noDocumentAll .
  --transform.assumptions.objectRestNoSymbols .
  --transform.assumptions.pureGetters .
  --transform.assumptions.setPublicClassFields .
  --transform.decorator.emitDecoratorMetadata .
  --transform.decorator.legacy .
  --transform.decorator.strictNullChecks .
  --transform.define <transform.define>Define global variables (syntax: key:value,key2:value2).
  --transform.dropLabels <transform.dropLabels>Remove labeled statements with these label names.
  --transform.helpers.mode <transform.helpers.mode>.
  --transform.inject <transform.inject>Inject import statements on demand.
  --transform.jsx <transform.jsx>.
  --transform.plugins.styledComponents <transform.plugins.styledComponents>.
  --transform.target <transform.target>The JavaScript target environment.
  --transform.typescript.allowDeclareFields .
  --transform.typescript.allowNamespaces .
  --transform.typescript.declaration.sourcemap .
  --transform.typescript.declaration.stripInternal .
  --transform.typescript.jsxPragma <transform.typescript.jsxPragma>.
  --transform.typescript.jsxPragmaFrag <transform.typescript.jsxPragmaFrag>.
  --transform.typescript.onlyRemoveTypeImports .
  --transform.typescript.removeClassFieldsWithoutInitializer .
  --transform.typescript.rewriteImportExtensions <transform.typescript.rewriteImportExtensions>.
  --tsconfig <tsconfig>       Path to the tsconfig.json file.
  --virtualDirname <virtualDirname>.

EXAMPLES

  1. Bundle with a config file rolldown.config.mjs:
    rolldown -c rolldown.config.mjs

  2. Bundle the src/main.ts to dist with cjs format:
    rolldown src/main.ts -d dist -f cjs

  3. Bundle the src/main.ts and handle the .png assets to Data URL:
    rolldown src/main.ts -d dist --moduleTypes .png=dataurl

  4. Bundle the src/main.tsx and minify the output with sourcemap:
    rolldown src/main.tsx -d dist -m -s

  5. Create self-executing IIFE using external jQuery as $ and _:
    rolldown src/main.ts -d dist -n bundle -f iife -e jQuery,window._ -g jQuery=$

NOTES

  * CLI options will override the configuration file.
  * For more information, please visit https://rolldown.rs/.
PS D:\Develop\My Repositories\Github\CommonUI> 
```

### 5.4. 开发环境配置

项目要求 Node.js `>=26.0.0` 和 npm `>=11.20.0`，与 `package.json` 中的 `engines` 声明一致。
VS Code 是可选开发工具；本仓库的 `.vscode/extensions.json` 推荐安装 Oxc 扩展。

### 5.5. 构建项目

运行完整构建：

```bash
npm run build
```

也可以分别运行 `npm run build:css` 和 `npm run build:js`。构建产物写入 `dist/`，具体文件见“首版构建产物”。

### 5.6. npm scripts

当前 `package.json` 中定义的脚本如下：

```text
"scripts": {
	"fmt": "oxfmt",
	"fmt:check": "oxfmt --check",
	"lint": "oxlint",
	"lint:fix": "oxlint --fix",
	"typecheck": "tsc --noEmit",
	"typecheck:watch": "tsc --noEmit --watch",
	"build:css": "node scripts/build_css.js",
	"build:js": "node scripts/build_js.js",
	"build": "node scripts/build.js",
	"test": "echo \"Error: no test specified\" && exit 1"
}
```

## 6. 版本与开发文档规划

### 6.1. 版本号规划

CommonUI 使用以下版本号规则：

```text
0.1.0 -> 0.2.0 -> 0.3.0
0.1.1、0.2.1 为对应版本的修复版本
```

- `0.x.0`：新增功能、组件或阶段性里程碑。
- `0.x.y`：修复已发布版本的问题，不增加新功能。
- `1.0.0`：API 基本稳定，开始承诺兼容性。

尚未发布的版本发现问题时，直接修正该版本，不必创建补丁版本。
已发布或已打 Git tag 的版本发现问题时，创建补丁版本，例如 `0.1.0 -> 0.1.1`。

版本号与 Git tag 对应，例如：

```text
0.1.0 -> v0.1.0
0.1.1 -> v0.1.1
0.2.0 -> v0.2.0
```

### 6.2. 开发文档目录

每个版本新增独立的开发文档：

```text
docs/
└─ development/
   ├─ README.md
   ├─ v0.1.0.md
   ├─ v0.1.1.md
   └─ v0.2.0.md
```

- `docs/development/README.md`：文档目录、版本规则和索引。
- `v0.1.0.md`：只记录 `0.1.0` 的开发过程。
- `v0.1.1.md`：只记录 `0.1.1` 的修复过程。
- `v0.2.0.md`：只记录 `0.2.0` 的新增功能和变更。

已发布版本的文档尽量保持不可变；发现文档错误可以修正，但不要把其他版本的内容混入其中。

### 6.3. 版本文档内容

每个版本文档至少记录：

1. 版本目标
2. 开发范围
3. 开发流程
4. 新增文件
5. 修改文件
6. 删除文件
7. 关键设计决策
8. 验证结果
9. 问题及处理
10. 未完成事项
11. Git 提交和 tag

文件变更记录只需说明文件用途、增加或修改原因，以及是否影响构建、API 或兼容性，不需要记录每一行代码变化。

### 6.4. Git 提交与 tag

实现和开发文档分别提交：

```text
feat: complete v0.1.0 implementation
docs: add v0.1.0 development notes
```

文档提交后，为对应实现版本创建 Git tag：

```text
v0.1.0
```

文档需要引用 Git 提交哈希时，应引用已经提交的实现提交，不修改或重写已有提交。

## 7. 版本更新日志

### 7.1. 0.0.0

1. 初始化项目
2. 初始化相关文档、配置文件
3. 编写构建代码
4. 跑通开发流程
