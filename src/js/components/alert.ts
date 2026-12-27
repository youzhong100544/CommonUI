/**
 * CommonUI Alert 组件：使用事件委托处理动态 Alert，并提供初始化清理和焦点管理。
 */

/** Alert 容器的 data 属性选择器。 */
const ALERT_SELECTOR = "[data-c-ui-alert]";

/** Alert 关闭按钮的 data 属性选择器。 */
const DISMISS_SELECTOR = "[data-c-ui-alert-dismiss]";

/** Alert 关闭自定义事件名称。 */
const CLOSE_EVENT_NAME = "c-ui-alert:close";

/** 可通过 Tab 聚焦的元素选择器。 */
const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** Alert 支持的初始化根元素类型。 */
type AlertRoot = Document | HTMLElement;

/** `c-ui-alert:close` 自定义事件携带的详细数据。 */
interface AlertCloseDetail {
	/** 被关闭的 Alert 元素。 */
	alert: HTMLElement;
}

/** 每个初始化根元素保存的事件监听和引用计数状态。 */
interface AlertRootState {
	/** 根元素上的 click 事件委托监听器。 */
	listener: EventListener;
	/** 当前根元素的初始化引用数量。 */
	references: number;
}

/** 按根元素缓存事件监听状态，避免重复初始化时重复绑定。 */
const rootStates = new WeakMap<AlertRoot, AlertRootState>();

/**
 * 检查运行时值是否为支持的 Alert 根元素。
 *
 * @param root 待检查的运行时值。
 * @returns 是否为 Document 或 HTMLElement。
 */
function isAlertRoot(root: unknown): root is AlertRoot {
	return root instanceof Document || root instanceof HTMLElement;
}

/**
 * 获取根元素所属的 Document。
 *
 * @param root Alert 初始化根元素。
 * @returns 根元素所属的 Document。
 */
function getOwnerDocument(root: AlertRoot): Document {
	return root instanceof Document ? root : root.ownerDocument;
}

/**
 * 判断元素是否可见、未禁用且可通过 Tab 聚焦。
 *
 * @param element 待判断的元素。
 * @returns 元素是否满足可聚焦条件。
 */
function isVisibleAndEnabled(element: HTMLElement): boolean {
	if (element.hidden || element.getAttribute("aria-hidden") === "true" || element.getAttribute("aria-disabled") === "true" || element.closest("[hidden], [aria-hidden='true'], [inert]")) {
		return false;
	}

	if (element.matches(":disabled")) {
		return false;
	}

	const style = element.ownerDocument.defaultView?.getComputedStyle(element);
	return element.getClientRects().length > 0 && style?.visibility !== "hidden" && style?.visibility !== "collapse" && element.tabIndex >= 0;
}

/**
 * 查询根元素内所有可见且可聚焦的元素。
 *
 * @param root Alert 初始化根元素。
 * @returns 根元素内的可聚焦元素列表。
 */
function getFocusableElements(root: AlertRoot): HTMLElement[] {
	return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(isVisibleAndEnabled);
}

/**
 * 查找 Alert 后面的第一个可聚焦元素。
 *
 * @param root Alert 初始化根元素。
 * @param alert 当前被关闭的 Alert。
 * @returns Alert 后面的第一个可聚焦元素。
 */
function findNextFocusable(root: AlertRoot, alert: HTMLElement): HTMLElement | undefined {
	const candidates = getFocusableElements(root);
	return candidates.find((candidate) => {
		return !alert.contains(candidate) && Boolean(alert.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING);
	});
}

/**
 * 查找 Alert 前面的最后一个可聚焦元素。
 *
 * @param root Alert 初始化根元素。
 * @param alert 当前被关闭的 Alert。
 * @returns Alert 前面的最后一个可聚焦元素。
 */
function findPreviousFocusable(root: AlertRoot, alert: HTMLElement): HTMLElement | undefined {
	const candidates = getFocusableElements(root);
	return candidates.toReversed().find((candidate) => Boolean(alert.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_PRECEDING));
}

/**
 * 在原焦点仍有效时恢复原焦点。
 *
 * @param root Alert 初始化根元素。
 * @param originalFocus 关闭前记录的焦点元素。
 */
function restoreFocus(root: AlertRoot, originalFocus: HTMLElement | null): void {
	if (!originalFocus || !root.contains(originalFocus) || !isVisibleAndEnabled(originalFocus)) {
		return;
	}

	originalFocus.focus();
}

/**
 * 在 Alert 关闭后移动焦点。
 *
 * @param root Alert 初始化根元素。
 * @param nextFocusable Alert 后面的可聚焦元素。
 * @param previousFocusable Alert 前面的可聚焦元素。
 * @param originalFocus 关闭前记录的焦点元素。
 */
function moveFocusAfterClose(root: AlertRoot, nextFocusable: HTMLElement | undefined, previousFocusable: HTMLElement | undefined, originalFocus: HTMLElement | null): void {
	if (nextFocusable) {
		nextFocusable.focus();
		return;
	}

	if (previousFocusable) {
		previousFocusable.focus();
		return;
	}

	restoreFocus(root, originalFocus);
}

/**
 * 触发可取消的 Alert 关闭事件。
 *
 * @param alert 当前被关闭的 Alert。
 * @returns 事件是否未被取消。
 */
function dispatchCloseEvent(alert: HTMLElement): boolean {
	const event = new CustomEvent<AlertCloseDetail>(CLOSE_EVENT_NAME, {
		detail: { alert },
		bubbles: true,
		cancelable: true,
		composed: true,
	});
	return alert.dispatchEvent(event);
}

/**
 * 从点击事件中查找有效的关闭按钮和 Alert 容器。
 *
 * @param root Alert 初始化根元素。
 * @param event 根元素收到的点击事件。
 * @returns 关闭按钮和 Alert 的匹配项；无效点击则返回 undefined。
 */
function getAlertAndDismiss(root: AlertRoot, event: Event): [HTMLElement, HTMLElement] | undefined {
	if (!(event.target instanceof Element)) {
		return undefined;
	}

	const dismiss = event.target.closest(DISMISS_SELECTOR);
	if (!(dismiss instanceof HTMLElement)) {
		return undefined;
	}

	const alert = dismiss.closest(ALERT_SELECTOR);
	if (!(alert instanceof HTMLElement) || !root.contains(alert)) {
		return undefined;
	}

	return [alert, dismiss];
}

/**
 * 创建根元素的 click 事件委托监听器。
 *
 * @param root Alert 初始化根元素。
 * @returns 根元素使用的事件监听器。
 */
function createListener(root: AlertRoot): EventListener {
	return (event: Event): void => {
		const match = getAlertAndDismiss(root, event);
		if (!match) {
			return;
		}

		const [alert, dismiss] = match;
		const ownerDocument = getOwnerDocument(root);
		const activeElement = ownerDocument.activeElement;
		const shouldMoveFocus = activeElement instanceof HTMLElement && (dismiss === activeElement || dismiss.contains(activeElement));
		const originalFocus = shouldMoveFocus ? activeElement : null;

		if (!dispatchCloseEvent(alert)) {
			return;
		}

		const nextFocusable = shouldMoveFocus ? findNextFocusable(root, alert) : undefined;
		const previousFocusable = shouldMoveFocus ? findPreviousFocusable(root, alert) : undefined;
		alert.remove();
		if (shouldMoveFocus) {
			moveFocusAfterClose(root, nextFocusable, previousFocusable, originalFocus);
		}
	};
}

/**
 * 创建一个幂等的初始化清理函数。
 *
 * @param root Alert 初始化根元素。
 * @returns 调用一次后减少当前根元素引用计数的清理函数。
 */
function createCleanup(root: AlertRoot): () => void {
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

		root.removeEventListener("click", state.listener);
		rootStates.delete(root);
	};
}

/**
 * 初始化指定根元素内的 Alert 事件委托。
 * 重复初始化会复用同一个监听，并返回幂等的清理函数。
 *
 * @param root Alert 初始化根元素，默认使用 document。
 * @returns 可重复调用且只执行一次的清理函数。
 * @throws 当 root 不是 Document 或 HTMLElement 时抛出 TypeError。
 */
export function initAlerts(root: AlertRoot = document): () => void {
	if (!isAlertRoot(root)) {
		throw new TypeError("initAlerts root must be a Document or HTMLElement.");
	}

	const existingState = rootStates.get(root);
	if (existingState) {
		existingState.references += 1;
		return createCleanup(root);
	}

	const listener = createListener(root);
	root.addEventListener("click", listener);
	rootStates.set(root, { listener, references: 1 });
	return createCleanup(root);
}
