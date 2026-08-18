import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { CreditsProvider } from "./context/CreditsContext";
import { ProjectProvider } from "./context/ProjectContext";
import { EncodingProvider } from "./context/EncodingContext";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
	<React.StrictMode>
		<CreditsProvider>
			<ProjectProvider>
				<EncodingProvider>
					<App />
				</EncodingProvider>
			</ProjectProvider>
		</CreditsProvider>
	</React.StrictMode>,
);
