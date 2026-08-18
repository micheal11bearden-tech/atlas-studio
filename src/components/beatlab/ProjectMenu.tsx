import { useState, useEffect, useCallback, useRef } from "react";
import type { ProjectMeta } from "../../lib/beatlab/projectStore";

interface Props {
	currentProjectName: string;
	projects: ProjectMeta[];
	saving: boolean;
	onNew: () => void;
	onSave: () => void;
	onSaveAs: (name: string) => void;
	onLoad: (id: string) => void;
	onDelete: (id: string) => void;
	onRename: (name: string) => void;
}

function formatDate(ts: number): string {
	const d = new Date(ts);
	const now = Date.now();
	const diff = now - ts;
	if (diff < 60_000) return "just now";
	if (diff < 3600_000) return `${Math.floor(diff / 60_000)}m ago`;
	if (diff < 86400_000) return `${Math.floor(diff / 3600_000)}h ago`;
	return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function ProjectMenu({
	currentProjectName,
	projects,
	saving,
	onNew,
	onSave,
	onSaveAs,
	onLoad,
	onDelete,
	onRename,
}: Props) {
	const [open, setOpen] = useState(false);
	const [renaming, setRenaming] = useState(false);
	const [renameValue, setRenameValue] = useState(currentProjectName);
	const [saveAsMode, setSaveAsMode] = useState(false);
	const [saveAsValue, setSaveAsValue] = useState("");
	const menuRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!open) return;
		const handler = (e: MouseEvent) => {
			if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
				setOpen(false);
				setSaveAsMode(false);
			}
		};
		document.addEventListener("mousedown", handler);
		return () => document.removeEventListener("mousedown", handler);
	}, [open]);

	const commitRename = useCallback(() => {
		const trimmed = renameValue.trim();
		if (trimmed && trimmed !== currentProjectName) {
			onRename(trimmed);
		}
		setRenaming(false);
	}, [renameValue, currentProjectName, onRename]);

	const commitSaveAs = useCallback(() => {
		const trimmed = saveAsValue.trim();
		if (trimmed) {
			onSaveAs(trimmed);
			setSaveAsMode(false);
			setOpen(false);
		}
	}, [saveAsValue, onSaveAs]);

	return (
		<div className="relative" ref={menuRef}>
			{/* Project name / trigger */}
			<div className="flex items-center gap-1">
				{renaming ? (
					<input
						autoFocus
						value={renameValue}
						onChange={(e) => setRenameValue(e.target.value)}
						onBlur={commitRename}
						onKeyDown={(e) => {
							if (e.key === "Enter") commitRename();
							if (e.key === "Escape") setRenaming(false);
						}}
						className="text-lg font-bold text-text-primary bg-transparent border-b border-accent outline-none leading-tight w-40"
					/>
				) : (
					<button
						onClick={() => setOpen(!open)}
						onDoubleClick={() => {
							setRenameValue(currentProjectName);
							setRenaming(true);
						}}
						className="text-lg font-bold text-text-primary leading-tight hover:text-accent transition-colors"
						title="Click for project menu, double-click to rename"
					>
						{currentProjectName}
					</button>
				)}
				{saving && (
					<span className="text-[8px] text-text-muted animate-pulse">saving...</span>
				)}
			</div>

			{/* Dropdown */}
			{open && (
				<div
					className="absolute top-full left-0 mt-1 rounded-lg shadow-2xl border border-border z-50 flex flex-col"
					style={{ background: "var(--color-panel-elevated)", width: 240 }}
				>
					{/* Actions */}
					<div className="flex flex-col border-b border-border/50">
						<button
							onClick={() => { onNew(); setOpen(false); }}
							className="text-left px-3 py-1.5 text-[11px] text-text-secondary hover:bg-card/50 transition-colors"
						>
							New Project
						</button>
						<button
							onClick={() => { onSave(); setOpen(false); }}
							className="text-left px-3 py-1.5 text-[11px] text-text-secondary hover:bg-card/50 transition-colors"
						>
							Save
						</button>
						{saveAsMode ? (
							<div className="flex items-center gap-1 px-3 py-1.5">
								<input
									autoFocus
									value={saveAsValue}
									onChange={(e) => setSaveAsValue(e.target.value)}
									onKeyDown={(e) => {
										if (e.key === "Enter") commitSaveAs();
										if (e.key === "Escape") setSaveAsMode(false);
									}}
									placeholder="Project name..."
									className="flex-1 text-[11px] bg-card border border-border rounded px-2 py-0.5 text-text-primary outline-none"
								/>
								<button
									onClick={commitSaveAs}
									className="text-[10px] font-semibold text-accent hover:text-accent-soft"
								>
									OK
								</button>
							</div>
						) : (
							<button
								onClick={() => { setSaveAsValue(currentProjectName + " (copy)"); setSaveAsMode(true); }}
								className="text-left px-3 py-1.5 text-[11px] text-text-secondary hover:bg-card/50 transition-colors"
							>
								Save As...
							</button>
						)}
					</div>

					{/* Recent projects */}
					{projects.length > 0 && (
						<div className="flex flex-col max-h-48 overflow-y-auto">
							<span className="px-3 pt-2 pb-1 text-[8px] text-text-muted/50 uppercase tracking-widest font-semibold">
								Recent Projects
							</span>
							{projects.map((p) => (
								<div
									key={p.id}
									className="flex items-center gap-2 px-3 py-1.5 hover:bg-card/50 transition-colors group cursor-pointer"
									onClick={() => { onLoad(p.id); setOpen(false); }}
								>
									<div className="flex-1 min-w-0">
										<span className="text-[11px] text-text-secondary truncate block">{p.name}</span>
										<span className="text-[8px] text-text-muted">{formatDate(p.updatedAt)}</span>
									</div>
									<button
										onClick={(e) => {
											e.stopPropagation();
											onDelete(p.id);
										}}
										className="text-[9px] text-text-muted/40 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
										title="Delete project"
									>
										x
									</button>
								</div>
							))}
						</div>
					)}

					{projects.length === 0 && (
						<div className="px-3 py-3 text-[10px] text-text-muted/50 text-center">
							No saved projects yet
						</div>
					)}
				</div>
			)}
		</div>
	);
}
