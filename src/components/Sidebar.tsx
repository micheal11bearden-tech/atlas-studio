import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useCreditsContext } from "../context/CreditsContext";

interface NavItem {
	icon: string;
	label: string;
	description: string;
	path: string;
}

interface NavSection {
	title: string;
	items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
	{
		title: "Workspace",
		items: [
			{ icon: "🏠", label: "Home", description: "Project browser", path: "/" },
			{ icon: "🎬", label: "Video Studio", description: "Editor & Camera", path: "/editor" },
		],
	},
	{
		title: "Studio",
		items: [
			{ icon: "🥁", label: "Beat Lab", description: "Beat maker", path: "/beat-lab" },
			{ icon: "🔊", label: "Sound Lab", description: "Audio workstation", path: "/sound-lab" },
			{ icon: "🖼️", label: "Image Lab", description: "Graphics & memes", path: "/image-lab" },
		],
	},
	{
		title: "Account",
		items: [
			{ icon: "✨", label: "Credits", description: "Plans & usage", path: "/credits" },
			{ icon: "⚙️", label: "Settings", description: "Preferences", path: "/settings" },
		],
	},
];

export function Sidebar() {
	const [expanded, setExpanded] = useState(false);
	const { balance } = useCreditsContext();

	return (
		<aside
			className="flex flex-col h-full shrink-0 border-r border-sidebar-border transition-all duration-200 ease-out select-none"
			style={{
				width: expanded ? 216 : 72,
				background: "linear-gradient(to bottom, var(--color-sidebar), var(--color-sidebar-end))",
			}}
			onMouseEnter={() => setExpanded(true)}
			onMouseLeave={() => setExpanded(false)}
		>
			{/* Brand */}
			<div className="px-3 pt-5 pb-2">
				<div className="flex items-center gap-2 px-2 min-h-[40px]">
					<div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center text-white font-bold text-sm shrink-0">
						A
					</div>
					<div
						className="overflow-hidden transition-all duration-200"
						style={{ width: expanded ? 140 : 0, opacity: expanded ? 1 : 0 }}
					>
						<p className="text-xs font-bold text-white whitespace-nowrap tracking-wide">
							ATLAS STUDIO
						</p>
						<p className="text-[10px] text-sidebar-text whitespace-nowrap">
							Create, score, and edit
						</p>
					</div>
				</div>
			</div>

			{/* Navigation sections */}
			<nav className="flex-1 flex flex-col gap-1 px-2 overflow-y-auto overflow-x-hidden">
				{NAV_SECTIONS.map((section, si) => (
					<div key={section.title}>
						{si > 0 && <div className="h-px bg-border/30 mx-2 my-2" />}
						<p
							className="text-[10px] uppercase font-semibold tracking-widest px-2 mb-1 transition-all duration-200"
							style={{
								color: "var(--color-sidebar-text)",
								opacity: expanded ? 0.7 : 0,
								height: expanded ? 16 : 0,
							}}
						>
							{section.title}
						</p>
						{section.items.map((item) => (
							<NavLink
								key={item.path}
								to={item.path}
								className={({ isActive }) =>
									[
										"flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-all duration-150 group",
										isActive
											? "text-white"
											: "text-sidebar-text hover:text-white",
									].join(" ")
								}
								style={({ isActive }) =>
									isActive
										? {
												background: "linear-gradient(135deg, var(--color-sidebar-active-start), var(--color-sidebar-active-end))",
												borderLeft: "2px solid var(--color-accent)",
											}
										: {}
								}
							>
								<span className="text-lg shrink-0 w-6 text-center">{item.icon}</span>
								<span
									className="overflow-hidden whitespace-nowrap transition-all duration-200"
									style={{ width: expanded ? 130 : 0, opacity: expanded ? 1 : 0 }}
								>
									{item.label}
								</span>
							</NavLink>
						))}
					</div>
				))}
			</nav>

			{/* Credit Badge + Version */}
			<div className="px-3 py-3 space-y-2">
				{balance && (
					<div
						className="flex items-center gap-2 px-2 py-1.5 rounded-lg transition-all duration-200"
						style={{ background: "rgba(244, 208, 138, 0.06)" }}
					>
						<span className="text-xs shrink-0" style={{ color: "#f4d08a" }}>✦</span>
						<span
							className="text-xs font-semibold overflow-hidden whitespace-nowrap transition-all duration-200"
							style={{
								color: "#f4d08a",
								width: expanded ? 100 : 0,
								opacity: expanded ? 1 : 0,
							}}
						>
							{balance.balance} credits
						</span>
					</div>
				)}
				<p
					className="text-[10px] text-sidebar-text px-2 transition-opacity duration-200"
					style={{ opacity: expanded ? 0.5 : 0 }}
				>
					v1.0.0
				</p>
			</div>
		</aside>
	);
}
