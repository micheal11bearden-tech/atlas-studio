import { useEffect, useState, useCallback } from "react";
import { TOOLTIPS, isDismissed, dismiss, type TooltipDef } from "../../lib/beatlab/onboarding";

export function OnboardingTooltip() {
	const [active, setActive] = useState<TooltipDef | null>(null);

	const findNext = useCallback(() => {
		for (const tip of TOOLTIPS) {
			if (isDismissed(tip.id)) continue;
			const el = document.querySelector(tip.target);
			if (el) {
				setActive(tip);
				return;
			}
		}
		setActive(null);
	}, []);

	useEffect(() => {
		findNext();
		const interval = setInterval(findNext, 2000);
		return () => clearInterval(interval);
	}, [findNext]);

	const handleDismiss = useCallback(() => {
		if (active) {
			dismiss(active.id);
			setActive(null);
			setTimeout(findNext, 100);
		}
	}, [active, findNext]);

	useEffect(() => {
		if (!active) return;
		const timer = setTimeout(handleDismiss, 6000);
		return () => clearTimeout(timer);
	}, [active, handleDismiss]);

	if (!active) return null;

	const el = document.querySelector(active.target);
	if (!el) return null;

	const rect = el.getBoundingClientRect();
	const style: React.CSSProperties = { position: "fixed", zIndex: 9999 };

	switch (active.position) {
		case "bottom":
			style.top = rect.bottom + 8;
			style.left = rect.left + rect.width / 2;
			style.transform = "translateX(-50%)";
			break;
		case "top":
			style.bottom = window.innerHeight - rect.top + 8;
			style.left = rect.left + rect.width / 2;
			style.transform = "translateX(-50%)";
			break;
		case "left":
			style.top = rect.top + rect.height / 2;
			style.right = window.innerWidth - rect.left + 8;
			style.transform = "translateY(-50%)";
			break;
		case "right":
			style.top = rect.top + rect.height / 2;
			style.left = rect.right + 8;
			style.transform = "translateY(-50%)";
			break;
	}

	return (
		<div style={style} onClick={handleDismiss} className="cursor-pointer">
			<div className="bg-accent text-white text-[11px] px-3 py-2 rounded-lg shadow-lg max-w-[200px] leading-tight">
				{active.message}
			</div>
		</div>
	);
}
