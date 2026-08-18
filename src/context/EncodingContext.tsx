import {
	createContext,
	useContext,
	useRef,
	useEffect,
	useState,
	type ReactNode,
} from "react";
import { EncodeQueue } from "../lib/encoding/encodeQueue";
import {
	detectHardwareEncoders,
	setEncoder,
	isElectron,
	type HwEncoder,
} from "../lib/encoding/rustBridge";

interface EncodingContextValue {
	queue: EncodeQueue;
	hwEncoders: HwEncoder[];
	activeEncoder: string;
}

const EncodingContext = createContext<EncodingContextValue | null>(null);

export function EncodingProvider({ children }: { children: ReactNode }) {
	const queueRef = useRef<EncodeQueue | null>(null);
	const [hwEncoders, setHwEncoders] = useState<HwEncoder[]>([]);
	const [activeEncoder, setActiveEncoder] = useState("libx264");

	if (!queueRef.current) {
		queueRef.current = new EncodeQueue();
	}

	useEffect(() => {
		let cancelled = false;

		if (isElectron()) {
			detectHardwareEncoders().then((encoders) => {
				if (cancelled) return;
				setHwEncoders(encoders);

				const best = encoders[0];
				if (best) {
					setActiveEncoder(best.codec);
					setEncoder(best.codec);
				}
			});
		}

		return () => {
			cancelled = true;
			queueRef.current?.shutdown();
		};
	}, []);

	return (
		<EncodingContext.Provider
			value={{
				queue: queueRef.current,
				hwEncoders,
				activeEncoder,
			}}
		>
			{children}
		</EncodingContext.Provider>
	);
}

export function useEncodingQueue(): EncodeQueue {
	const ctx = useContext(EncodingContext);
	if (!ctx) throw new Error("useEncodingQueue must be used within EncodingProvider");
	return ctx.queue;
}

export function useHardwareEncoders(): HwEncoder[] {
	const ctx = useContext(EncodingContext);
	if (!ctx) throw new Error("useHardwareEncoders must be used within EncodingProvider");
	return ctx.hwEncoders;
}

export function useActiveEncoder(): string {
	const ctx = useContext(EncodingContext);
	if (!ctx) throw new Error("useActiveEncoder must be used within EncodingProvider");
	return ctx.activeEncoder;
}
