/**
 * CommonUI Dropdown 组件：管理操作菜单的显示、键盘导航、焦点和初始化清理。
 */

/** Dropdown、触发按钮、菜单和菜单项的选择器。 */
const DROPDOWN_SELECTOR = "[data-c-ui-dropdown]";
const TRIGGER_SELECTOR = "[data-c-ui-dropdown-trigger]";
const MENU_SELECTOR = "[data-c-ui-dropdown-menu]";
const MENU_ITEM_SELECTOR = '[role="menuitem"]';

/** Dropdown 初始化根元素的支持类型。 */
type DropdownRoot = Document | HTMLElement;

/** Dropdown 组件经过验证后的 DOM 结构。 */
interface DropdownConfiguration {
	/** Dropdown 组件容器。 */
	root: HTMLElement;
	/** 打开或关闭菜单的原生按钮。 */
	trigger: HTMLButtonElement;
	/** 包含菜单项的菜单容器。 */
	menu: HTMLElement;
	/** 菜单项是否初始展开。 */
	expanded: boolean;
}

/** 单个 Dropdown 的事件监听和引用计数状态。 */
interface DropdownState extends DropdownConfiguration {
	/** Dropdown 容器上的 click 委托监听器。 */
	clickListener: EventListener;
	/** Dropdown 容器上的 keydown 委托监听器。 */
	keydownListener: EventListener;
	/** Dropdown 容器上的 focusout 监听器。 */
	focusoutListener: EventListener;
	/** 所属 Document 上用于关闭菜单的 click 监听器。 */
	documentClickListener: EventListener;
	/** 所属 Document 上用于在焦点变化前关闭菜单的 pointerdown 监听器。 */
	documentPointerDownListener: EventListener;
	/** 指针关闭后等待 click 完成默认焦点处理。 */
	restoreFocusAfterOutsidePointer: boolean;
	/** 当前 Dropdown 的初始化引用数量。 */
	references: number;
}

/** 按 Dropdown 容器缓存监听状态，避免重复初始化时重复绑定。 */
const rootStates = new WeakMap<HTMLElement, DropdownState>();

/**
 * 检查运行时值是否为支持的 Dropdown 初始化根元素。
 *
 * @param root 待检查的运行时值。
 * @returns 是否为 Document 或 HTMLElement。
 */
function isDropdownRoot(root: unknown): root is DropdownRoot {
	return root instanceof Document || root instanceof HTMLElement;
}

/**
 * 获取初始化根元素内最外层的 Dropdown 容器。
 *
 * @param root Dropdown 初始化根元素。
 * @returns 不属于其他 Dropdown 容器的组件列表。
 */
function getDropdownContainers(root: DropdownRoot): HTMLElement[] {
	const containers: HTMLElement[] = [];

	if (root instanceof HTMLElement && root.matches(DROPDOWN_SELECTOR)) {
		containers.push(root);
	}

	for (const container of root.querySelectorAll<HTMLElement>(DROPDOWN_SELECTOR)) {
		if (container.closest(DROPDOWN_SELECTOR) === container) {
			containers.push(container);
		}
	}

	return containers;
}

/**
 * 查找 Dropdown 容器直接拥有的元素。
 *
 * @param root Dropdown 组件容器。
 * @param selector 待查询元素的选择器。
 * @returns 不属于内层 Dropdown 的匹配元素。
 */
function findOwnedElements(root: HTMLElement, selector: string): HTMLElement[] {
	return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((element) => element.closest(DROPDOWN_SELECTOR) === root);
}

/**
 * 检查元素是否有唯一且已挂载到所属文档的 id。
 *
 * @param element 待检查的元素。
 * @returns 元素是否具有唯一 id。
 */
function hasUniqueId(element: HTMLElement): boolean {
	return element.id.length > 0 && element.ownerDocument.getElementById(element.id) === element;
}

/**
 * 查询并验证 Dropdown 菜单项。
 *
 * @param root Dropdown 组件容器。
 * @param menu 菜单容器。
 * @returns 按 DOM 顺序排列的菜单项。
 * @throws 当菜单项不是带有效语义的原生链接或按钮时抛出 TypeError。
 */
function getDropdownMenuItems(root: HTMLElement, menu: HTMLElement): HTMLElement[] {
	const items = Array.from(menu.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR)).filter((item) => item.closest(MENU_SELECTOR) === menu && item.closest(DROPDOWN_SELECTOR) === root);
	if (items.length === 0) {
		throw new TypeError("Each Dropdown menu must contain at least one menuitem.");
	}

	for (const item of items) {
		if (item instanceof HTMLButtonElement) {
			if (item.type !== "button") {
				throw new TypeError('Dropdown menu buttons must have type="button".');
			}
			continue;
		}

		if (item instanceof HTMLAnchorElement && item.hasAttribute("href")) {
			continue;
		}

		throw new TypeError("Dropdown menuitems must be buttons or links with href attributes.");
	}

	return items;
}

/**
 * 验证 Dropdown 结构和触发器/菜单的 ARIA 关联。
 *
 * @param root Dropdown 组件容器。
 * @returns 验证后的 Dropdown 配置。
 * @throws 当触发器、菜单或菜单项结构无效时抛出 TypeError。
 */
function getDropdownConfiguration(root: HTMLElement): DropdownConfiguration {
	const triggers = findOwnedElements(root, TRIGGER_SELECTOR);
	const menus = findOwnedElements(root, MENU_SELECTOR);
	if (triggers.length !== 1 || menus.length !== 1) {
		throw new TypeError("Each Dropdown must have exactly one trigger and one menu.");
	}

	const [triggerElement] = triggers;
	const [menu] = menus;
	if (!(triggerElement instanceof HTMLButtonElement) || !menu) {
		throw new TypeError("Each Dropdown requires a button trigger and a menu element.");
	}

	if (triggerElement.type !== "button") {
		throw new TypeError('Dropdown triggers must have type="button".');
	}

	if (!hasUniqueId(triggerElement) || !hasUniqueId(menu)) {
		throw new TypeError("Dropdown triggers and menus must have unique ids.");
	}

	const expanded = triggerElement.getAttribute("aria-expanded");
	if (triggerElement.getAttribute("aria-haspopup") !== "menu" || triggerElement.getAttribute("aria-controls") !== menu.id || (expanded !== "true" && expanded !== "false")) {
		throw new TypeError("Dropdown triggers must set aria-haspopup, aria-expanded, and aria-controls.");
	}

	if (menu.getAttribute("role") !== "menu" || menu.getAttribute("aria-labelledby") !== triggerElement.id || menu.hidden !== (expanded === "false")) {
		throw new TypeError("Dropdown menus must be labelled by their trigger and match its aria-expanded state.");
	}

	getDropdownMenuItems(root, menu);
	return { root, trigger: triggerElement, menu, expanded: expanded === "true" };
}

/**
 * 查询当前可参与键盘导航的菜单项。
 *
 * @param state Dropdown 状态。
 * @returns 可见且未禁用的菜单项。
 */
function getEnabledMenuItems(state: DropdownState): HTMLElement[] {
	return Array.from(state.menu.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR))
		.filter((item) => item.closest(MENU_SELECTOR) === state.menu && item.closest(DROPDOWN_SELECTOR) === state.root)
		.filter((item) => {
			if (item.matches(":disabled") || item.getAttribute("aria-disabled") === "true" || item.closest("[hidden], [inert], [aria-hidden='true']")) {
				return false;
			}

			const style = item.ownerDocument.defaultView?.getComputedStyle(item);
			return item.getClientRects().length > 0 && style?.visibility !== "hidden" && style?.visibility !== "collapse";
		});
}

/**
 * 设置菜单显示状态并同步触发按钮的 ARIA 状态。
 *
 * @param state Dropdown 状态。
 * @param expanded 菜单是否展开。
 * @param focusIndex 展开后需要聚焦的菜单项索引；不传则不移动焦点。
 */
function setDropdownExpanded(state: DropdownState, expanded: boolean, focusIndex?: number): void {
	state.expanded = expanded;
	state.menu.hidden = !expanded;
	state.trigger.setAttribute("aria-expanded", String(expanded));

	if (expanded && focusIndex !== undefined) {
		getEnabledMenuItems(state)[focusIndex]?.focus();
	}
}

/**
 * 从事件目标中查找当前 Dropdown 的触发按钮或菜单项。
 *
 * @param state Dropdown 状态。
 * @param target 事件目标。
 * @returns 当前 Dropdown 拥有的控件，未匹配时返回 undefined。
 */
function getDropdownControl(state: DropdownState, target: EventTarget | null): HTMLElement | undefined {
	if (!(target instanceof Element)) {
		return undefined;
	}

	const trigger = target.closest(TRIGGER_SELECTOR);
	if (trigger === state.trigger) {
		return state.trigger;
	}

	const item = target.closest(MENU_ITEM_SELECTOR);
	if (item instanceof HTMLElement && item.closest(MENU_SELECTOR) === state.menu && item.closest(DROPDOWN_SELECTOR) === state.root) {
		return item;
	}

	return undefined;
}

/**
 * 处理 Dropdown 内触发按钮和菜单项的点击。
 *
 * @param state Dropdown 状态。
 * @param event Dropdown 容器收到的点击事件。
 */
function handleDropdownClick(state: DropdownState, event: Event): void {
	const control = getDropdownControl(state, event.target);
	if (!control) {
		return;
	}

	if (control === state.trigger) {
		if (state.expanded) {
			setDropdownExpanded(state, false);
		} else {
			setDropdownExpanded(state, true, 0);
		}
		return;
	}

	if (control.matches(":disabled") || control.getAttribute("aria-disabled") === "true") {
		event.preventDefault();
		return;
	}

	setDropdownExpanded(state, false);
	if (control instanceof HTMLButtonElement) {
		state.trigger.focus();
	}
}

/**
 * 查找菜单项在指定方向上的下一个可用索引。
 *
 * @param items 可用菜单项列表。
 * @param currentIndex 当前菜单项索引。
 * @param direction 移动方向。
 * @returns 下一个可用菜单项索引。
 */
function findNextMenuItem(items: HTMLElement[], currentIndex: number, direction: number): number {
	return (currentIndex + direction + items.length) % items.length;
}

/**
 * 打开菜单并将焦点移动到首项或末项。
 *
 * @param state Dropdown 状态。
 * @param last 是否聚焦末项。
 */
function openDropdownFromKeyboard(state: DropdownState, last: boolean): void {
	setDropdownExpanded(state, true);
	const items = getEnabledMenuItems(state);
	if (items.length === 0) {
		return;
	}

	items[last ? items.length - 1 : 0]?.focus();
}

/**
 * 处理触发按钮和菜单项上的键盘操作。
 *
 * @param state Dropdown 状态。
 * @param event Dropdown 容器收到的键盘事件。
 */
function handleDropdownKeydown(state: DropdownState, event: Event): void {
	if (!(event instanceof KeyboardEvent)) {
		return;
	}

	const control = getDropdownControl(state, event.target);
	if (!control) {
		return;
	}

	if (control === state.trigger) {
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			openDropdownFromKeyboard(state, event.key === "ArrowUp");
		}
		return;
	}

	if (!state.expanded) {
		return;
	}

	const enabledItems = getEnabledMenuItems(state);
	if (!enabledItems.includes(control)) {
		return;
	}

	if (event.key === "Escape") {
		event.preventDefault();
		setDropdownExpanded(state, false);
		state.trigger.focus();
		return;
	}

	if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") {
		return;
	}

	const currentIndex = enabledItems.indexOf(control);
	if (currentIndex === -1) {
		return;
	}
	let nextIndex: number;

	if (event.key === "Home") {
		nextIndex = 0;
	} else if (event.key === "End") {
		nextIndex = enabledItems.length - 1;
	} else {
		nextIndex = findNextMenuItem(enabledItems, currentIndex, event.key === "ArrowDown" ? 1 : -1);
	}

	event.preventDefault();
	enabledItems[nextIndex]?.focus();
}

/**
 * 在焦点离开 Dropdown 时关闭菜单，不抢夺新焦点。
 *
 * @param state Dropdown 状态。
 * @param event Dropdown 容器收到的焦点离开事件。
 */
function handleDropdownFocusout(state: DropdownState, event: Event): void {
	if (!(event instanceof FocusEvent) || !state.expanded) {
		return;
	}

	if (event.relatedTarget instanceof Node && state.root.contains(event.relatedTarget)) {
		return;
	}

	setDropdownExpanded(state, false);
}

/**
 * 点击 Dropdown 外部时关闭菜单；必要时将隐藏菜单内的焦点移回触发按钮。
 *
 * @param state Dropdown 状态。
 * @param event 所属 Document 收到的点击事件。
 */
function handleDocumentClick(state: DropdownState, event: Event): void {
	if (event.target instanceof Node && state.root.contains(event.target)) {
		return;
	}

	const activeElement = state.root.ownerDocument.activeElement;
	if (state.expanded) {
		const focusWasInMenu = state.menu.contains(activeElement);
		setDropdownExpanded(state, false);
		if (focusWasInMenu && (activeElement === state.root.ownerDocument.body || state.menu.contains(activeElement)) && !state.trigger.disabled) {
			state.trigger.focus();
		}
		return;
	}

	if (state.restoreFocusAfterOutsidePointer) {
		state.restoreFocusAfterOutsidePointer = false;
		if ((activeElement === state.root.ownerDocument.body || state.menu.contains(activeElement)) && !state.trigger.disabled) {
			state.trigger.focus();
		}
	}
}

/**
 * 在指针操作导致焦点变化前关闭菜单，由 click 监听决定是否恢复焦点。
 *
 * @param state Dropdown 状态。
 * @param event 所属 Document 收到的指针按下事件。
 */
function handleDocumentPointerDown(state: DropdownState, event: Event): void {
	if (event.target instanceof Node && state.root.contains(event.target)) {
		return;
	}

	state.restoreFocusAfterOutsidePointer = false;
	if (!state.expanded) {
		return;
	}

	state.restoreFocusAfterOutsidePointer = state.menu.contains(state.root.ownerDocument.activeElement);
	setDropdownExpanded(state, false);
}

/**
 * 创建一个幂等清理函数，并按初始化引用计数移除监听。
 *
 * @param root Dropdown 组件容器。
 * @returns 调用一次后减少当前组件引用计数的清理函数。
 */
function createCleanup(root: HTMLElement): () => void {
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

		state.root.removeEventListener("click", state.clickListener);
		state.root.removeEventListener("keydown", state.keydownListener);
		state.root.removeEventListener("focusout", state.focusoutListener);
		state.root.ownerDocument.removeEventListener("click", state.documentClickListener);
		state.root.ownerDocument.removeEventListener("pointerdown", state.documentPointerDownListener, true);
		setDropdownExpanded(state, false);
		rootStates.delete(root);
	};
}

/**
 * 注册单个 Dropdown 的事件委托。
 *
 * @param configuration 验证后的 Dropdown 结构。
 */
function initializeDropdown(configuration: DropdownConfiguration): void {
	const existingState = rootStates.get(configuration.root);
	if (existingState) {
		existingState.references += 1;
		return;
	}

	let state: DropdownState;
	state = {
		...configuration,
		clickListener: (event: Event): void => handleDropdownClick(state, event),
		keydownListener: (event: Event): void => handleDropdownKeydown(state, event),
		focusoutListener: (event: Event): void => handleDropdownFocusout(state, event),
		documentClickListener: (event: Event): void => handleDocumentClick(state, event),
		documentPointerDownListener: (event: Event): void => handleDocumentPointerDown(state, event),
		restoreFocusAfterOutsidePointer: false,
		references: 1,
	};

	for (const item of getDropdownMenuItems(state.root, state.menu)) {
		item.tabIndex = -1;
	}

	state.root.addEventListener("click", state.clickListener);
	state.root.addEventListener("keydown", state.keydownListener);
	state.root.addEventListener("focusout", state.focusoutListener);
	state.root.ownerDocument.addEventListener("click", state.documentClickListener);
	state.root.ownerDocument.addEventListener("pointerdown", state.documentPointerDownListener, true);
	rootStates.set(state.root, state);
}

/**
 * 初始化指定根元素中的 Dropdown 操作菜单。
 * 重复初始化会复用监听，并返回幂等的清理函数。
 *
 * @param root Dropdown 初始化根元素，默认使用 document。
 * @returns 可重复调用且只执行一次的清理函数。
 * @throws 当 root 不是 Document 或 HTMLElement，或 Dropdown 结构无效时抛出 TypeError。
 */
export function initDropdowns(root: DropdownRoot = document): () => void {
	if (!isDropdownRoot(root)) {
		throw new TypeError("initDropdowns root must be a Document or HTMLElement.");
	}

	const configurations = getDropdownContainers(root).map(getDropdownConfiguration);
	const cleanups: (() => void)[] = [];
	for (const configuration of configurations) {
		initializeDropdown(configuration);
		cleanups.push(createCleanup(configuration.root));
	}

	return (): void => {
		for (const cleanup of cleanups) {
			cleanup();
		}
	};
}
