import { useNavigate } from "react-router-dom";
import type { Project } from "../../lib/projects/bridge";

function timeAgo(dateStr: string): string {
	const diff = Date.now() - new Date(dateStr).getTime();
	const minutes = Math.floor(diff / 60_000);
	if (minutes < 60) return `${minutes}m ago`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}h ago`;
	const days = Math.floor(hours / 24);
	if (days < 30) return `${days}d ago`;
	return new Date(dateStr).toLocaleDateString();
}

function projectHue(id: string): number {
	let hash = 0;
	for (let i = 0; i < id.length; i++) {
		hash = id.charCodeAt(i) + ((hash << 5) - hash);
	}
	return Math.abs(hash) % 360;
}

function moduleIcon(project: Project): string {
	if (project.beatlabStatePath) return "🥁";
	if (project.videoStatePath) return "🎬";
	if (project.imagelabStatePath) return "🖼️";
	if (project.soundlabStatePath) return "🔊";
	return "📁";
}

interface ProjectCardProps {
	project: Project;
}

export function ProjectCard({ project }: ProjectCardProps) {
	const navigate = useNavigate();
	const hue = projectHue(project.id);

	return (
		<button
			onClick={() => navigate(`/editor?project=${project.id}`)}
			className="group rounded-xl border overflow-hidden cursor-pointer text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
			style={{
				borderColor: "rgba(62, 62, 62, 0.35)",
				background: "rgba(42, 42, 42, 0.35)",
			}}
		>
			<div
				className="h-24 relative overflow-hidden"
				style={{
					background: `linear-gradient(135deg, hsl(${hue}, 30%, 18%) 0%, hsl(${hue}, 20%, 12%) 100%)`,
				}}
			>
				<div
					className="absolute inset-0 opacity-[0.06]"
					style={{
						backgroundImage:
							"repeating-linear-gradient(90deg, transparent, transparent 24px, rgba(255,255,255,0.4) 24px, rgba(255,255,255,0.4) 25px)," +
							"repeating-linear-gradient(0deg, transparent, transparent 16px, rgba(255,255,255,0.15) 16px, rgba(255,255,255,0.15) 17px)",
					}}
				/>
				<div
					className="absolute bottom-0 left-0 right-0 h-0.5"
					style={{
						background: `linear-gradient(90deg, hsl(${hue}, 50%, 55%), transparent)`,
						opacity: 0.4,
					}}
				/>
				<div
					className="absolute top-2 right-2 text-lg"
					style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.5))" }}
				>
					{moduleIcon(project)}
				</div>
			</div>
			<div className="p-3">
				<p className="text-sm font-medium text-text-primary truncate group-hover:text-brand transition-colors">
					{project.name}
				</p>
				<p className="text-[11px] mt-1" style={{ color: "var(--color-text-muted)" }}>
					{timeAgo(project.updatedAt)}
				</p>
			</div>
		</button>
	);
}
