import { useState, useEffect, useCallback, useRef } from "react";

// ── Types ──────────────────────────────────────────────────

export interface MidiDevice {
	id: string;
	name: string;
	manufacturer: string;
	state: "connected" | "disconnected";
}

export interface MidiNoteEvent {
	type: "note-on" | "note-off";
	note: number;
	velocity: number;
	channel: number;
	timestamp: number;
}

export interface MidiCCEvent {
	type: "cc";
	controller: number;
	value: number;
	channel: number;
	timestamp: number;
}

export type MidiEvent = MidiNoteEvent | MidiCCEvent;

export type MidiNoteHandler = (note: number, velocity: number, channel: number) => void;
export type MidiCCHandler = (controller: number, value: number, channel: number) => void;

// ── Hook ───────────────────────────────────────────────────

export function useMidi() {
	const [supported, setSupported] = useState(false);
	const [access, setAccess] = useState<MIDIAccess | null>(null);
	const [inputs, setInputs] = useState<MidiDevice[]>([]);
	const [outputs, setOutputs] = useState<MidiDevice[]>([]);
	const [activeInputId, setActiveInputId] = useState<string | null>(null);
	const [activeOutputId, setActiveOutputId] = useState<string | null>(null);
	const [lastEvent, setLastEvent] = useState<MidiEvent | null>(null);
	const [listening, setListening] = useState(false);

	const onNoteOnRef = useRef<MidiNoteHandler | null>(null);
	const onNoteOffRef = useRef<MidiNoteHandler | null>(null);
	const onCCRef = useRef<MidiCCHandler | null>(null);
	const activeInputRef = useRef<MIDIInput | null>(null);

	// ── Initialize MIDI access ─────────────────────────────

	useEffect(() => {
		if (!navigator.requestMIDIAccess) {
			setSupported(false);
			return;
		}
		setSupported(true);

		navigator.requestMIDIAccess({ sysex: false }).then((midiAccess) => {
			setAccess(midiAccess);
			refreshDevices(midiAccess);

			midiAccess.onstatechange = () => {
				refreshDevices(midiAccess);
			};
		}).catch(() => {
			setSupported(false);
		});
	}, []);

	function refreshDevices(midiAccess: MIDIAccess) {
		const ins: MidiDevice[] = [];
		midiAccess.inputs.forEach((input) => {
			ins.push({
				id: input.id,
				name: input.name ?? "Unknown Input",
				manufacturer: input.manufacturer ?? "",
				state: input.state,
			});
		});
		setInputs(ins);

		const outs: MidiDevice[] = [];
		midiAccess.outputs.forEach((output) => {
			outs.push({
				id: output.id,
				name: output.name ?? "Unknown Output",
				manufacturer: output.manufacturer ?? "",
				state: output.state,
			});
		});
		setOutputs(outs);
	}

	// ── Input handling ──────────────────────────────────────

	const handleMidiMessage = useCallback((e: MIDIMessageEvent) => {
		const data = e.data;
		if (!data || data.length < 2) return;

		const status = data[0] & 0xf0;
		const channel = data[0] & 0x0f;

		if (status === 0x90 && data.length >= 3) {
			const note = data[1];
			const velocity = data[2];
			if (velocity > 0) {
				const event: MidiNoteEvent = {
					type: "note-on",
					note,
					velocity,
					channel,
					timestamp: e.timeStamp,
				};
				setLastEvent(event);
				onNoteOnRef.current?.(note, velocity, channel);
			} else {
				const event: MidiNoteEvent = {
					type: "note-off",
					note,
					velocity: 0,
					channel,
					timestamp: e.timeStamp,
				};
				setLastEvent(event);
				onNoteOffRef.current?.(note, 0, channel);
			}
		} else if (status === 0x80 && data.length >= 3) {
			const note = data[1];
			const event: MidiNoteEvent = {
				type: "note-off",
				note,
				velocity: 0,
				channel,
				timestamp: e.timeStamp,
			};
			setLastEvent(event);
			onNoteOffRef.current?.(note, 0, channel);
		} else if (status === 0xb0 && data.length >= 3) {
			const controller = data[1];
			const value = data[2];
			const event: MidiCCEvent = {
				type: "cc",
				controller,
				value,
				channel,
				timestamp: e.timeStamp,
			};
			setLastEvent(event);
			onCCRef.current?.(controller, value, channel);
		}
	}, []);

	const selectInput = useCallback((deviceId: string | null) => {
		if (activeInputRef.current) {
			activeInputRef.current.onmidimessage = null;
			activeInputRef.current = null;
		}

		setActiveInputId(deviceId);

		if (!deviceId || !access) {
			setListening(false);
			return;
		}

		const input = access.inputs.get(deviceId);
		if (input) {
			input.onmidimessage = handleMidiMessage;
			activeInputRef.current = input;
			setListening(true);
		}
	}, [access, handleMidiMessage]);

	const selectOutput = useCallback((deviceId: string | null) => {
		setActiveOutputId(deviceId);
	}, []);

	// ── Output methods ──────────────────────────────────────

	const sendNoteOn = useCallback((note: number, velocity: number, channel = 0) => {
		if (!access || !activeOutputId) return;
		const output = access.outputs.get(activeOutputId);
		if (!output) return;
		output.send([0x90 | (channel & 0x0f), note & 0x7f, velocity & 0x7f]);
	}, [access, activeOutputId]);

	const sendNoteOff = useCallback((note: number, channel = 0) => {
		if (!access || !activeOutputId) return;
		const output = access.outputs.get(activeOutputId);
		if (!output) return;
		output.send([0x80 | (channel & 0x0f), note & 0x7f, 0]);
	}, [access, activeOutputId]);

	const sendCC = useCallback((controller: number, value: number, channel = 0) => {
		if (!access || !activeOutputId) return;
		const output = access.outputs.get(activeOutputId);
		if (!output) return;
		output.send([0xb0 | (channel & 0x0f), controller & 0x7f, value & 0x7f]);
	}, [access, activeOutputId]);

	const panic = useCallback(() => {
		if (!access || !activeOutputId) return;
		const output = access.outputs.get(activeOutputId);
		if (!output) return;
		for (let ch = 0; ch < 16; ch++) {
			output.send([0xb0 | ch, 123, 0]); // All Notes Off
			output.send([0xb0 | ch, 120, 0]); // All Sound Off
		}
	}, [access, activeOutputId]);

	// ── Cleanup ─────────────────────────────────────────────

	useEffect(() => {
		return () => {
			if (activeInputRef.current) {
				activeInputRef.current.onmidimessage = null;
			}
		};
	}, []);

	// ── Handler setters ─────────────────────────────────────

	const setOnNoteOn = useCallback((handler: MidiNoteHandler | null) => {
		onNoteOnRef.current = handler;
	}, []);

	const setOnNoteOff = useCallback((handler: MidiNoteHandler | null) => {
		onNoteOffRef.current = handler;
	}, []);

	const setOnCC = useCallback((handler: MidiCCHandler | null) => {
		onCCRef.current = handler;
	}, []);

	return {
		supported,
		inputs,
		outputs,
		activeInputId,
		activeOutputId,
		listening,
		lastEvent,
		selectInput,
		selectOutput,
		sendNoteOn,
		sendNoteOff,
		sendCC,
		panic,
		setOnNoteOn,
		setOnNoteOff,
		setOnCC,
	};
}
