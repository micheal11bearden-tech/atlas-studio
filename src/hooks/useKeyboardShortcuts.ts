import { useEffect, useRef } from "react";

type ShortcutMap = Record<string, () => void>;

function isEditableElement(el: Element | null): boolean {
	if (!el) return false;
	const tag = el.tagName;
	if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
	if ((el as HTMLElement).isContentEditable) return true;
	return false;
}

function toKey(e: KeyboardEvent): string {
	const parts: string[] = [];
	if (e.ctrlKey || e.metaKey) parts.push("Ctrl");
	if (e.shiftKey) parts.push("Shift");
	if (e.altKey) parts.push("Alt");
	parts.push(e.key);
	return parts.join("+");
}

export function useKeyboardShortcuts(shortcuts: ShortcutMap): void {
	const ref = useRef(shortcuts);
	ref.current = shortcuts;

	useEffect(() => {
		const handler = (e: KeyboardEvent) => {
			if (isEditableElement(document.activeElement)) return;

			const key = toKey(e);
			const action = ref.current[key];
			if (action) {
				e.preventDefault();
				action();
			}
		};

		window.addEventListener("keydown", handler);
		return () => window.removeEventListener("keydown", handler);
	}, []);
}
