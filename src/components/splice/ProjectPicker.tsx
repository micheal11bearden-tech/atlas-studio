import { useState, useEffect, useRef } from "react";
import type { SpliceProjectMeta } from "../../lib/splice/types";

interface ProjectPickerProps {
	listProjects: () => Promise<SpliceProjectMeta[]>;
	onLoad: (id: string) => void;
	onClose: () => void;
}

function formatDate(ms: number): string {
	const d = new Date(ms);
	return d.toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function ProjectPicker({ listProjects, onLoad, onClose }: ProjectPickerProps) {
	const [projects, setProjects] = useState<SpliceProjectMeta[]>([]);
	const [loading, setLoading] = useState(true);
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		listProjects().then((p) => { setProjects(p); setLoading(false); });
	}, [listProjects]);

	useEffect(() => {
		function handleClickOutside(e: MouseEvent) {
			if (ref.current && !ref.current.contains(e.target as Node)) {
				onClose();
			}
		}
		document.addEventListener("mousedown", handleClickOutside);
		return () => document.removeEventListener("mousedown", handleClickOutside);
	}, [onClose]);

	return (
		<div
			ref={ref}
			className="absolute top-full right-0 mt-1 bg-card border border-border rounded-lg shadow-xl z-50 min-w-[240px] max-h-60 overflow-y-auto"
		>
			{loading ? (
				<p className="text-xs text-text-muted p-4">Loading projects...</p>
			) : projects.length === 0 ? (
				<p className="text-xs text-text-muted p-4">No saved projects</p>
			) : (
				projects.map((p) => (
					<button
						key={p.id}
						onClick={() => onLoad(p.id)}
						className="w-full text-left px-4 py-2 hover:bg-border/50 transition-colors first:rounded-t-lg last:rounded-b-lg"
					>
						<div className="text-sm font-medium text-text-primary truncate">{p.name}</div>
						<div className="text-[10px] text-text-muted">
							{p.trackCount} tracks · {formatDate(p.updatedAt)}
						</div>
					</button>
				))
			)}
		</div>
	);
}
