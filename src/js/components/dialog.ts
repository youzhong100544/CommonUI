/**
 * CommonUI Dialog 组件：使用原生 dialog API 管理模态对话框和初始化清理。
 */

/** 对话框和打开按钮的选择器。 */
const DIALOG_SELECTOR = "dialog[data-c-ui-dialog]";
const OPEN_BUTTON_SELECTOR = "[data-c-ui-dialog-open]";

/** Dialog 初始化根元素的支持类型。 */
type DialogRoot = Document | HTMLElement;

/** Dialog 组件验证后的结构。 */
interface DialogConfiguration {
	/** Dialog 所属初始化根元素。 */
	root: DialogRoot;
	/** 根元素内受组件管理的对话框。 */
	dialogs: HTMLDialogElement[];
	/** 打开按钮与目标对话框的关联。 */
	openButtons: Map<HTMLButtonElement, HTMLDialogElement>;
}

/** 单个初始化根元素上的事件监听和引用计数状态。 */
interface DialogState extends DialogConfiguration {
	/** 根元素上的 click 委托监听器。 */
	clickListener: EventListener;
	/** 根元素上的 Escape 键委托监听器。 */
	keydownListener: EventListener;
	/** 已获取页面滚动锁的打开 Dialog。 */
	activeDialogs: Set<HTMLDialogElement>;
	/** 关闭 Dialog 时释放页面滚动锁的监听器。 */
	closeListeners: Map<HTMLDialogElement, EventListener>;
	/** 当前根元素的初始化引用数量。 */
	references: number;
}

/** 要恢复的内联 CSS 属性值和优先级。 */
interface InlineStyleValue {
	value: string;
	priority: string;
}

/** 同一文档中活动模态对话框的页面滚动锁状态。 */
interface DocumentScrollLock {
	references: number;
	rootStyle: CSSStyleDeclaration;
	bodyStyle: CSSStyleDeclaration | null;
	rootOverflow: InlineStyleValue;
	bodyOverflow: InlineStyleValue;
}

/** 按初始化根元素缓存监听状态，避免重复初始化时重复绑定。 */
const rootStates = new WeakMap<DialogRoot, DialogState>();
/** 按文档共享滚动锁，避免一个 Dialog 关闭时提前解锁其他活动 Dialog。 */
const documentScrollLocks = new WeakMap<Document, DocumentScrollLock>();

/**
 * 检查运行时值是否为支持的 Dialog 初始化根元素。
 *
 * @param root 待检查的运行时值。
 * @returns 是否为 Document 或 HTMLElement。
 */
function isDialogRoot(root: unknown): root is DialogRoot {
	return root instanceof Document || root instanceof HTMLElement;
}

/**
 * 获取初始化根元素内最外层的 Dialog 元素。
 *
 * @param root Dialog 初始化根元素。
 * @returns 不属于其他 Dialog 的组件列表。
 */
function getDialogElements(root: DialogRoot): HTMLDialogElement[] {
	const dialogs: HTMLDialogElement[] = [];

	if (root instanceof HTMLDialogElement && root.matches(DIALOG_SELECTOR)) {
		dialogs.push(root);
	}

	for (const dialog of root.querySelectorAll<HTMLDialogElement>(DIALOG_SELECTOR)) {
		if (dialog.closest(DIALOG_SELECTOR) === dialog) {
			dialogs.push(dialog);
		}
	}

	return dialogs;
}

/**
 * 判断元素是否拥有唯一且已挂载到所属文档的 id。
 *
 * @param element 待检查的元素。
 * @returns 元素是否具有唯一 id。
 */
function hasUniqueId(element: HTMLElement): boolean {
	return element.id.length > 0 && element.ownerDocument.getElementById(element.id) === element;
}

/**
 * 读取指定 CSS 属性的内联值和优先级，以便清理时原样恢复。
 *
 * @param style 样式声明。
 * @param property CSS 属性名。
 * @returns 属性值及其优先级。
 */
function getInlineStyleValue(style: CSSStyleDeclaration, property: string): InlineStyleValue {
	return {
		value: style.getPropertyValue(property),
		priority: style.getPropertyPriority(property),
	};
}

/**
 * 恢复此前保存的内联 CSS 属性。
 *
 * @param style 样式声明。
 * @param property CSS 属性名。
 * @param originalValue 原始值及优先级。
 */
function restoreInlineStyleValue(style: CSSStyleDeclaration, property: string, originalValue: InlineStyleValue): void {
	if (originalValue.value) {
		style.setProperty(property, originalValue.value, originalValue.priority);
	} else {
		style.removeProperty(property);
	}
}

/**
 * 获取一个文档级页面滚动锁引用。
 *
 * @param doc Dialog 所属文档。
 */
function acquireDocumentScrollLock(doc: Document): void {
	const existingLock = documentScrollLocks.get(doc);
	if (existingLock) {
		existingLock.references += 1;
		return;
	}

	const rootStyle = doc.documentElement.style;
	const bodyStyle = doc.body?.style ?? null;
	const lock: DocumentScrollLock = {
		references: 1,
		rootStyle,
		bodyStyle,
		rootOverflow: getInlineStyleValue(rootStyle, "overflow"),
		bodyOverflow: bodyStyle ? getInlineStyleValue(bodyStyle, "overflow") : { value: "", priority: "" },
	};

	documentScrollLocks.set(doc, lock);
	rootStyle.setProperty("overflow", "hidden", "important");
	bodyStyle?.setProperty("overflow", "hidden", "important");
}

/**
 * 释放一个文档级页面滚动锁引用；最后一个引用恢复原有内联样式。
 *
 * @param doc Dialog 所属文档。
 */
function releaseDocumentScrollLock(doc: Document): void {
	const lock = documentScrollLocks.get(doc);
	if (!lock) {
		return;
	}

	lock.references -= 1;
	if (lock.references > 0) {
		return;
	}

	restoreInlineStyleValue(lock.rootStyle, "overflow", lock.rootOverflow);
	if (lock.bodyStyle) {
		restoreInlineStyleValue(lock.bodyStyle, "overflow", lock.bodyOverflow);
	}
	documentScrollLocks.delete(doc);
}

/**
 * 释放 Dialog 已持有的页面滚动锁。
 *
 * @param state Dialog 状态。
 * @param dialog 已关闭的 Dialog。
 */
function releaseDialogScrollLock(state: DialogState, dialog: HTMLDialogElement): void {
	if (state.activeDialogs.delete(dialog)) {
		releaseDocumentScrollLock(dialog.ownerDocument);
	}
}

/**
 * 校验 Dialog 的可访问名称和可选描述关联。
 *
 * @param dialog 待验证的原生对话框。
 * @throws 当 Dialog 缺少可访问名称或引用了不存在的标签时抛出 TypeError。
 */
function validateDialogLabel(dialog: HTMLDialogElement): void {
	const labelledBy = dialog.getAttribute("aria-labelledby")?.trim();
	const label = dialog.getAttribute("aria-label")?.trim();
	if (!labelledBy && !label) {
		throw new TypeError("Each Dialog must have an accessible name using aria-labelledby or aria-label.");
	}

	for (const id of (labelledBy ?? "").split(/\s+/).filter(Boolean)) {
		if (!dialog.ownerDocument.getElementById(id)) {
			throw new TypeError(`Dialog aria-labelledby references a missing element "${id}".`);
		}
	}

	for (const id of (dialog.getAttribute("aria-describedby") ?? "").trim().split(/\s+/).filter(Boolean)) {
		if (!dialog.ownerDocument.getElementById(id)) {
			throw new TypeError(`Dialog aria-describedby references a missing element "${id}".`);
		}
	}
}

/**
 * 验证初始化根元素中的 Dialog 和打开按钮关联。
 *
 * @param root Dialog 初始化根元素。
 * @returns 验证后的 Dialog 配置。
 * @throws 当 Dialog 初始状态、可访问名称或触发按钮关联无效时抛出 TypeError。
 */
function getDialogConfiguration(root: DialogRoot): DialogConfiguration {
	const dialogs = getDialogElements(root);
	const dialogsById = new Map<string, HTMLDialogElement>();

	for (const dialog of dialogs) {
		if (!hasUniqueId(dialog)) {
			throw new TypeError("Each Dialog must have a unique id.");
		}

		if (dialog.open) {
			throw new TypeError("Dialogs must be closed before initialization; use showModal() to open them.");
		}

		validateDialogLabel(dialog);
		dialogsById.set(dialog.id, dialog);
	}

	const openButtons = new Map<HTMLButtonElement, HTMLDialogElement>();
	const openButtonCounts = new Map<HTMLDialogElement, number>();
	for (const element of root.querySelectorAll<HTMLElement>(OPEN_BUTTON_SELECTOR)) {
		if (!(element instanceof HTMLButtonElement) || element.type !== "button") {
			throw new TypeError('Dialog open controls must be buttons with type="button".');
		}

		if (element.getAttribute("aria-haspopup") !== "dialog") {
			throw new TypeError('Dialog open buttons must set aria-haspopup="dialog".');
		}

		const dialogId = element.getAttribute("aria-controls");
		const dialog = dialogId ? dialogsById.get(dialogId) : undefined;
		if (!dialog) {
			throw new TypeError("Each Dialog open button must reference a Dialog in the initialization root using aria-controls.");
		}

		openButtons.set(element, dialog);
		openButtonCounts.set(dialog, (openButtonCounts.get(dialog) ?? 0) + 1);
	}

	for (const dialog of dialogs) {
		if (!openButtonCounts.has(dialog)) {
			throw new TypeError(`Dialog "${dialog.id}" must have at least one associated open button.`);
		}
	}

	return { root, dialogs, openButtons };
}

/**
 * 打开被激活按钮关联的模态对话框。
 *
 * @param state Dialog 状态。
 * @param event 初始化根元素收到的点击事件。
 */
function handleDialogClick(state: DialogState, event: Event): void {
	if (!(event.target instanceof Element)) {
		return;
	}

	const button = event.target.closest(OPEN_BUTTON_SELECTOR);
	if (!(button instanceof HTMLButtonElement) || button.disabled || button.getAttribute("aria-disabled") === "true") {
		return;
	}

	const dialog = state.openButtons.get(button);
	if (!dialog || dialog.open) {
		return;
	}

	dialog.showModal();
	if (!state.activeDialogs.has(dialog)) {
		state.activeDialogs.add(dialog);
		acquireDocumentScrollLock(dialog.ownerDocument);
	}
}

/**
 * 将 Escape 按键转换为可取消的 Dialog cancel 请求。
 *
 * @param state Dialog 状态。
 * @param event 初始化根元素收到的键盘事件。
 */
function handleDialogKeydown(state: DialogState, event: Event): void {
	if (!(event instanceof KeyboardEvent) || event.key !== "Escape" || event.defaultPrevented || event.isComposing) {
		return;
	}

	const dialog = state.dialogs.find((candidate) => candidate.open);
	if (!dialog) {
		return;
	}

	event.preventDefault();
	if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) {
		dialog.close();
	}
}

/**
 * 初始化单个根元素中的 Dialog 打开按钮委托。
 *
 * @param configuration 验证后的 Dialog 结构。
 */
function initializeDialogs(configuration: DialogConfiguration): void {
	let state: DialogState;
	state = {
		...configuration,
		clickListener: (event: Event): void => handleDialogClick(state, event),
		keydownListener: (event: Event): void => handleDialogKeydown(state, event),
		activeDialogs: new Set(),
		closeListeners: new Map(),
		references: 1,
	};

	for (const dialog of state.dialogs) {
		const closeListener: EventListener = (): void => {
			if (!dialog.open) {
				releaseDialogScrollLock(state, dialog);
			}
		};
		state.closeListeners.set(dialog, closeListener);
		dialog.addEventListener("close", closeListener);
	}

	state.root.addEventListener("click", state.clickListener);
	state.root.addEventListener("keydown", state.keydownListener);
	rootStates.set(state.root, state);
}

/**
 * 创建幂等清理函数，并按初始化引用计数移除监听和关闭对话框。
 *
 * @param root Dialog 初始化根元素。
 * @returns 调用一次后减少当前根元素引用计数的清理函数。
 */
function createCleanup(root: DialogRoot): () => void {
	let cleaned = false;

	return (): void => {
		if (cleaned) {
			return;
		}
		cleaned = true;

		const state = rootStates.get(root);
		if (!state) {
			return;
		}

		state.references -= 1;
		if (state.references > 0) {
			return;
		}

		root.removeEventListener("click", state.clickListener);
		root.removeEventListener("keydown", state.keydownListener);
		for (const dialog of state.dialogs) {
			const closeListener = state.closeListeners.get(dialog);
			if (closeListener) {
				dialog.removeEventListener("close", closeListener);
			}
			if (dialog.open) {
				dialog.close();
			}
			releaseDialogScrollLock(state, dialog);
		}
		rootStates.delete(root);
	};
}

/**
 * 初始化指定根元素中的原生 Dialog 模态对话框。
 * 重复初始化会复用事件监听，并返回幂等清理函数。
 *
 * @param root Dialog 初始化根元素，默认使用 document。
 * @returns 可重复调用且只执行一次的清理函数。
 * @throws 当 root 不是 Document 或 HTMLElement，或 Dialog 结构无效时抛出 TypeError。
 */
export function initDialogs(root: DialogRoot = document): () => void {
	if (!isDialogRoot(root)) {
		throw new TypeError("initDialogs root must be a Document or HTMLElement.");
	}

	const existingState = rootStates.get(root);
	if (existingState) {
		existingState.references += 1;
		return createCleanup(root);
	}

	const configuration = getDialogConfiguration(root);
	initializeDialogs(configuration);
	return createCleanup(root);
}
