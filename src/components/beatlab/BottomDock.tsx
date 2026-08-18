import { useState, type ReactNode } from "react";

interface TabDef {
	id: string;
	label: string;
	content: ReactNode;
}

interface Props {
	tabs: TabDef[];
	defaultTab?: string;
}

export function BottomDock({ tabs, defaultTab }: Props) {
	const [activeTab, setActiveTab] = useState(defaultTab ?? tabs[0]?.id ?? "");
	const [collapsed, setCollapsed] = useState(false);

	const active = tabs.find((t) => t.id === activeTab);

	return (
		<div className="flex flex-col bg-card/30">
			{/* Tab bar */}
			<div className="flex items-center border-t-2 border-border">
				{tabs.map((tab) => (
					<button
						key={tab.id}
						onClick={() => {
							if (activeTab === tab.id && !collapsed) {
								setCollapsed(true);
							} else {
								setActiveTab(tab.id);
								setCollapsed(false);
							}
						}}
						className={`px-3 py-1.5 text-[10px] font-semibold transition-colors ${
							activeTab === tab.id && !collapsed
								? "text-brand border-b-2 border-brand bg-panel/50"
								: "text-text-muted hover:text-text-primary"
						}`}
					>
						{tab.label}
					</button>
				))}
				<div className="flex-1" />
				<button
					onClick={() => setCollapsed(!collapsed)}
					className="px-2 py-1 text-[9px] text-text-muted hover:text-text-primary"
				>
					{collapsed ? "▲ Expand" : "▼ Collapse"}
				</button>
			</div>

			{/* Content */}
			{!collapsed && active && (
				<div className="min-h-[80px]">
					{active.content}
				</div>
			)}
		</div>
	);
}
