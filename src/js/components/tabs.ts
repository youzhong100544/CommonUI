/**
 * CommonUI Tabs 组件：使用事件委托管理标签切换、键盘导航和初始化清理。
 */

/** Tabs 容器的 data 属性选择器。 */
const TABS_SELECTOR = "[data-c-ui-tabs]";
/** Tablist、Tab 和 Tabpanel 的 ARIA 角色选择器。 */
const TABLIST_SELECTOR = '[role="tablist"]';
const TAB_SELECTOR = '[role="tab"]';

/** Tabs 初始化根元素的支持类型。 */
type TabsRoot = Document | HTMLElement;

/** Tab 与其关联面板。 */
interface TabItem {
	/** 作为标签按钮的原生 button。 */
	button: HTMLButtonElement;
	/** 与标签关联的内容面板。 */
	panel: HTMLElement;
	/** 标签是否不可用。 */
	disabled: boolean;
}

/** Tabs 组件的验证后结构。 */
interface TabsConfiguration {
	/** Tabs 组件容器。 */
	root: HTMLElement;
	/** 标签按钮所在的 tablist。 */
	tabList: HTMLElement;
	/** 按 DOM 顺序排列的标签和面板。 */
	items: TabItem[];
	/** 初始选中标签的索引。 */
	selectedIndex: number;
}

/** 单个 Tabs 容器的事件监听和引用计数状态。 */
interface TabsState extends TabsConfiguration {
	/** 容器上的 click 事件委托监听器。 */
	clickListener: EventListener;
	/** 容器上的 keydown 事件委托监听器。 */
	keydownListener: EventListener;
	/** 当前容器的初始化引用数量。 */
	references: number;
}

/** 按 Tabs 容器缓存事件监听状态，避免重复初始化时重复绑定。 */
const rootStates = new WeakMap<HTMLElement, TabsState>();

/**
 * 检查运行时值是否为支持的 Tabs 初始化根元素。
 *
 * @param root 待检查的运行时值。
 * @returns 是否为 Document 或 HTMLElement。
 */
function isTabsRoot(root: unknown): root is TabsRoot {
	return root instanceof Document || root instanceof HTMLElement;
}

/**
 * 获取初始化根元素内最外层的 Tabs 容器。
 *
 * @param root Tabs 初始化根元素。
 * @returns 不属于其他 Tabs 容器的组件列表。
 */
function getTabsContainers(root: TabsRoot): HTMLElement[] {
	const containers: HTMLElement[] = [];

	if (root instanceof HTMLElement && root.matches(TABS_SELECTOR)) {
		containers.push(root);
	}

	for (const container of root.querySelectorAll<HTMLElement>(TABS_SELECTOR)) {
		if (container.closest(TABS_SELECTOR) === container) {
			containers.push(container);
		}
	}

	return containers;
}

/**
 * 在指定 Tabs 容器内查找其自身拥有的元素。
 *
 * @param root Tabs 组件容器。
 * @param selector 待查询元素的选择器。
 * @returns 不属于内层 Tabs 容器的匹配元素。
 */
function findOwnedElements(root: HTMLElement, selector: string): HTMLElement[] {
	return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((element) => element.closest(TABS_SELECTOR) === root);
}

/**
 * 验证 Tabs 结构及 ARIA 关联，并读取初始选中标签。
 *
 * @param root Tabs 组件容器。
 * @returns 验证后的 Tabs 配置。
 * @throws 当 tablist、标签或面板结构无效时抛出 TypeError。
 */
function getTabsConfiguration(root: HTMLElement): TabsConfiguration {
	const tabLists = findOwnedElements(root, TABLIST_SELECTOR);
	if (tabLists.length !== 1) {
		throw new TypeError("Each Tabs container must have exactly one tablist.");
	}

	const [tabList] = tabLists;
	if (!tabList) {
		throw new TypeError("Tabs tablist is missing.");
	}

	const tabs = Array.from(tabList.querySelectorAll<HTMLElement>(TAB_SELECTOR)).filter((tab) => tab.closest(TABLIST_SELECTOR) === tabList && tab.closest(TABS_SELECTOR) === root);
	if (tabs.length === 0) {
		throw new TypeError("Tabs tablist must contain at least one tab.");
	}

	const items: TabItem[] = [];
	const panelIds = new Set<string>();
	let selectedIndex = -1;

	for (const [index, element] of tabs.entries()) {
		if (!(element instanceof HTMLButtonElement)) {
			throw new TypeError("Each Tabs tab must be a button.");
		}

		if (element.id.length === 0 || element.ownerDocument.getElementById(element.id) !== element) {
			throw new TypeError("Each Tabs tab must have a unique id.");
		}

		const selected = element.getAttribute("aria-selected");
		if (selected !== "true" && selected !== "false") {
			throw new TypeError("Each Tabs tab must set aria-selected to true or false.");
		}

		const panelId = element.getAttribute("aria-controls");
		if (!panelId || panelIds.has(panelId)) {
			throw new TypeError("Each Tabs tab must reference a unique panel with aria-controls.");
		}

		const panel = element.ownerDocument.getElementById(panelId);
		if (!(panel instanceof HTMLElement) || !root.contains(panel) || panel.closest(TABS_SELECTOR) !== root || panel.getAttribute("role") !== "tabpanel" || panel.getAttribute("aria-labelledby") !== element.id) {
			throw new TypeError(`Tabs panel "${panelId}" must be a tabpanel labelled by its tab.`);
		}

		const disabled = element.disabled || element.getAttribute("aria-disabled") === "true";
		if (selected === "true") {
			if (selectedIndex !== -1 || disabled) {
				throw new TypeError("Tabs must have exactly one enabled selected tab.");
			}
			selectedIndex = index;
		}

		panelIds.add(panelId);
		items.push({ button: element, panel, disabled });
	}

	if (selectedIndex === -1) {
		throw new TypeError("Tabs must have exactly one enabled selected tab.");
	}

	if (items.every((item) => item.disabled)) {
		throw new TypeError("Tabs must have at least one enabled tab.");
	}

	return { root, tabList, items, selectedIndex };
}

/**
 * 更新标签的选中状态、Tab 顺序和面板可见性。
 *
 * @param state Tabs 组件状态。
 * @param selectedIndex 新选中标签的索引。
 * @param moveFocus 是否将焦点移动到新选中的标签。
 */
function selectTab(state: TabsState, selectedIndex: number, moveFocus: boolean): void {
	state.items.forEach((item, index) => {
		const selected = index === selectedIndex;
		item.button.setAttribute("aria-selected", String(selected));
		item.button.tabIndex = selected && !item.disabled ? 0 : -1;
		item.panel.hidden = !selected;
	});

	state.selectedIndex = selectedIndex;
	if (moveFocus) {
		state.items[selectedIndex]?.button.focus();
	}
}

/**
 * 从事件目标获取当前 Tabs 容器拥有的标签。
 *
 * @param state Tabs 组件状态。
 * @param target 事件目标。
 * @returns 匹配的标签项；无效目标返回 undefined。
 */
function getTabItem(state: TabsState, target: EventTarget | null): TabItem | undefined {
	if (!(target instanceof Element)) {
		return undefined;
	}

	const tab = target.closest(TAB_SELECTOR);
	if (!(tab instanceof HTMLButtonElement) || tab.closest(TABLIST_SELECTOR) !== state.tabList || tab.closest(TABS_SELECTOR) !== state.root) {
		return undefined;
	}

	return state.items.find((item) => item.button === tab);
}

/**
 * 处理标签点击并激活对应面板。
 *
 * @param state Tabs 组件状态。
 * @param event 容器收到的点击事件。
 */
function handleTabClick(state: TabsState, event: Event): void {
	const item = getTabItem(state, event.target);
	if (!item || item.disabled) {
		return;
	}

	const selectedIndex = state.items.indexOf(item);
	selectTab(state, selectedIndex, false);
}

/**
 * 计算指定方向上的下一个可用标签索引。
 *
 * @param state Tabs 组件状态。
 * @param currentIndex 当前标签索引。
 * @param direction 移动方向。
 * @returns 下一个可用标签索引。
 */
function findNextEnabledTab(state: TabsState, currentIndex: number, direction: number): number {
	for (let offset = 1; offset <= state.items.length; offset += 1) {
		const index = (currentIndex + direction * offset + state.items.length) % state.items.length;
		if (!state.items[index]?.disabled) {
			return index;
		}
	}

	return currentIndex;
}

/**
 * 处理水平标签页的方向键、Home 和 End 导航。
 *
 * @param state Tabs 组件状态。
 * @param event 容器收到的键盘事件。
 */
function handleTabKeydown(state: TabsState, event: Event): void {
	if (!(event instanceof KeyboardEvent)) {
		return;
	}

	const currentItem = getTabItem(state, event.target);
	if (!currentItem || currentItem.disabled) {
		return;
	}

	const currentIndex = state.items.indexOf(currentItem);
	let nextIndex: number | undefined;

	if (event.key === "Home") {
		nextIndex = state.items.findIndex((item) => !item.disabled);
	} else if (event.key === "End") {
		for (let index = state.items.length - 1; index >= 0; index -= 1) {
			if (!state.items[index]?.disabled) {
				nextIndex = index;
				break;
			}
		}
	} else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
		const direction = state.root.ownerDocument.defaultView?.getComputedStyle(state.tabList).direction === "rtl" ? -1 : 1;
		const step = event.key === "ArrowRight" ? direction : -direction;
		nextIndex = findNextEnabledTab(state, currentIndex, step);
	} else {
		return;
	}

	if (nextIndex === undefined || nextIndex < 0) {
		return;
	}

	event.preventDefault();
	selectTab(state, nextIndex, true);
}

/**
 * 创建一个幂等的初始化清理函数。
 *
 * @param root Tabs 组件容器。
 * @returns 调用一次后减少当前容器引用计数的清理函数。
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

		root.removeEventListener("click", state.clickListener);
		root.removeEventListener("keydown", state.keydownListener);
		rootStates.delete(root);
	};
}

/**
 * 为一个 Tabs 容器注册事件委托。
 *
 * @param configuration 验证后的 Tabs 配置。
 */
function initializeTabs(configuration: TabsConfiguration): void {
	const { root } = configuration;
	const existingState = rootStates.get(root);
	if (existingState) {
		existingState.references += 1;
		return;
	}

	let state: TabsState;
	state = {
		...configuration,
		clickListener: (event: Event): void => handleTabClick(state, event),
		keydownListener: (event: Event): void => handleTabKeydown(state, event),
		references: 1,
	};

	selectTab(state, state.selectedIndex, false);
	root.addEventListener("click", state.clickListener);
	root.addEventListener("keydown", state.keydownListener);
	rootStates.set(root, state);
}

/**
 * 初始化指定根元素内的 Tabs 组件。
 * 重复初始化会复用同一组监听，并返回幂等的清理函数。
 *
 * @param root Tabs 初始化根元素，默认使用 document。
 * @returns 可重复调用且只执行一次的清理函数。
 * @throws 当 root 不是 Document 或 HTMLElement，或 Tabs 结构无效时抛出 TypeError。
 */
export function initTabs(root: TabsRoot = document): () => void {
	if (!isTabsRoot(root)) {
		throw new TypeError("initTabs root must be a Document or HTMLElement.");
	}

	const configurations = getTabsContainers(root).map(getTabsConfiguration);
	const cleanups: (() => void)[] = [];
	for (const configuration of configurations) {
		initializeTabs(configuration);
		cleanups.push(createCleanup(configuration.root));
	}

	return (): void => {
		for (const cleanup of cleanups) {
			cleanup();
		}
	};
}
