import { Component, type ReactNode } from "react";

interface Props {
	moduleName: string;
	children: ReactNode;
	onNavigateHome?: () => void;
}

interface State {
	hasError: boolean;
	error: Error | null;
}

export class ModuleErrorBoundary extends Component<Props, State> {
	state: State = { hasError: false, error: null };

	static getDerivedStateFromError(error: Error): State {
		return { hasError: true, error };
	}

	componentDidCatch(error: Error, info: React.ErrorInfo): void {
		console.error(`[${this.props.moduleName}] Render error:`, error, info.componentStack);
	}

	private handleReload = (): void => {
		this.setState({ hasError: false, error: null });
	};

	private handleGoHome = (): void => {
		this.setState({ hasError: false, error: null });
		this.props.onNavigateHome?.();
	};

	render(): ReactNode {
		if (!this.state.hasError) return this.props.children;

		return (
			<div style={{
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				justifyContent: "center",
				height: "100%",
				gap: "16px",
				color: "#dddddd",
				fontFamily: "system-ui, sans-serif",
			}}>
				<div style={{ fontSize: "18px", fontWeight: 600 }}>
					Something went wrong in {this.props.moduleName}
				</div>
				<div style={{ fontSize: "13px", color: "#888888", maxWidth: "400px", textAlign: "center" }}>
					{this.state.error?.message}
				</div>
				<div style={{ display: "flex", gap: "12px" }}>
					<button
						onClick={this.handleReload}
						style={{
							padding: "8px 20px",
							borderRadius: "6px",
							border: "1px solid #3e3e3e",
							background: "#0078d4",
							color: "#ffffff",
							cursor: "pointer",
							fontSize: "13px",
						}}
					>
						Reload Module
					</button>
					{this.props.onNavigateHome && (
						<button
							onClick={this.handleGoHome}
							style={{
								padding: "8px 20px",
								borderRadius: "6px",
								border: "1px solid #3e3e3e",
								background: "#252526",
								color: "#dddddd",
								cursor: "pointer",
								fontSize: "13px",
							}}
						>
							Go Home
						</button>
					)}
				</div>
			</div>
		);
	}
}
