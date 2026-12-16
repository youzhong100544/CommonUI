const ALERT_SELECTOR = "[data-c-ui-alert]";
const DISMISS_SELECTOR = "[data-c-ui-alert-dismiss]";

export function initAlerts(root: Document | HTMLElement = document): () => void {
	const handleClick = (event: Event): void => {
		const target = event.target;
		if (!(target instanceof Element)) {
			return;
		}

		const dismissButton = target.closest(DISMISS_SELECTOR);
		const alert = dismissButton?.closest(ALERT_SELECTOR);
		if (!alert || !root.contains(alert)) {
			return;
		}

		alert.remove();
	};

	root.addEventListener("click", handleClick);
	return () => root.removeEventListener("click", handleClick);
}
