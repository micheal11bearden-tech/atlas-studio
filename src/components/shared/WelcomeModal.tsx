import { useNavigate } from "react-router-dom";

interface QuickStartCard {
	icon: string;
	title: string;
	description: string;
	path: string;
}

const QUICK_START_CARDS: QuickStartCard[] = [
	{ icon: "🥁", title: "Make a Beat", description: "Fire up the drum machine and step sequencer", path: "/beat-lab" },
	{ icon: "🎬", title: "Edit a Video", description: "Cut, arrange, and export video projects", path: "/editor" },
	{ icon: "🖼️", title: "Create a Graphic", description: "Design images, memes, and visual content", path: "/image-lab" },
	{ icon: "🔊", title: "Work with Audio", description: "Record, mix, and master audio tracks", path: "/sound-lab" },
];

interface WelcomeModalProps {
	onDismiss: () => void;
}

export function WelcomeModal({ onDismiss }: WelcomeModalProps) {
	const navigate = useNavigate();

	function handleCardClick(path: string) {
		onDismiss();
		navigate(path);
	}

	return (
		<div
			style={{
				position: "fixed",
				inset: 0,
				zIndex: 9999,
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				background: "rgba(0, 0, 0, 0.7)",
				backdropFilter: "blur(8px)",
			}}
		>
			<div
				style={{
					background: "linear-gradient(145deg, #252526, #1e1e1e)",
					border: "1px solid #3e3e3e",
					borderRadius: 16,
					padding: "40px 36px 32px",
					maxWidth: 520,
					width: "90%",
					boxShadow: "0 24px 80px rgba(0, 0, 0, 0.6)",
				}}
			>
				<div style={{ textAlign: "center", marginBottom: 28 }}>
					<div
						style={{
							display: "inline-flex",
							alignItems: "center",
							justifyContent: "center",
							width: 48,
							height: 48,
							borderRadius: 12,
							background: "#0078d4",
							color: "#fff",
							fontWeight: 800,
							fontSize: 20,
							marginBottom: 16,
						}}
					>
						A
					</div>
					<h1
						style={{
							fontSize: 22,
							fontWeight: 700,
							color: "#f4d08a",
							letterSpacing: "0.08em",
							margin: "0 0 8px",
						}}
					>
						ATLAS STUDIO
					</h1>
					<p style={{ fontSize: 14, color: "#888888", margin: 0, lineHeight: 1.5 }}>
						Your all-in-one creative studio for music, video, and design.
					</p>
					<p
						style={{
							fontSize: 12,
							color: "#5aa7ff",
							margin: "12px 0 0",
							fontWeight: 600,
						}}
					>
						You have 10 free credits to get started!
					</p>
				</div>

				<div
					style={{
						display: "grid",
						gridTemplateColumns: "1fr 1fr",
						gap: 12,
						marginBottom: 24,
					}}
				>
					{QUICK_START_CARDS.map((card) => (
						<button
							key={card.path}
							onClick={() => handleCardClick(card.path)}
							style={{
								background: "#1e1e1e",
								border: "1px solid #3e3e3e",
								borderRadius: 10,
								padding: "16px 14px",
								cursor: "pointer",
								textAlign: "left",
								transition: "border-color 0.15s, background 0.15s",
							}}
							onMouseEnter={(e) => {
								e.currentTarget.style.borderColor = "#0078d4";
								e.currentTarget.style.background = "rgba(0, 120, 212, 0.06)";
							}}
							onMouseLeave={(e) => {
								e.currentTarget.style.borderColor = "#3e3e3e";
								e.currentTarget.style.background = "#1e1e1e";
							}}
						>
							<span style={{ fontSize: 22, display: "block", marginBottom: 8 }}>
								{card.icon}
							</span>
							<span
								style={{
									fontSize: 13,
									fontWeight: 600,
									color: "#dddddd",
									display: "block",
									marginBottom: 4,
								}}
							>
								{card.title}
							</span>
							<span style={{ fontSize: 11, color: "#888888", lineHeight: 1.4 }}>
								{card.description}
							</span>
						</button>
					))}
				</div>

				<button
					onClick={onDismiss}
					style={{
						display: "block",
						width: "100%",
						padding: "12px 0",
						border: "none",
						borderRadius: 8,
						background: "linear-gradient(135deg, #0078d4, #005a9e)",
						color: "#ffffff",
						fontSize: 14,
						fontWeight: 600,
						cursor: "pointer",
						transition: "opacity 0.15s",
					}}
					onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.85"; }}
					onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
				>
					Get Started
				</button>
			</div>
		</div>
	);
}
