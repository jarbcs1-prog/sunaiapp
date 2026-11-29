"use client";

import { useRef, useState } from "react";

function int16ToFloat32(input: ArrayBuffer): Float32Array {
	const view = new Int16Array(input);
	const output = new Float32Array(view.length);
	for (let i = 0; i < view.length; i++) output[i] = (view[i] ?? 0) / 0x8000;
	return output;
}

export default function AudioTestPage() {
	const ctxRef = useRef<AudioContext | null>(null);
	const [result, setResult] = useState<string>("");

	const playChunked = async () => {
		setResult("Se încarcă…");
		const res = await fetch("/agent-capture.wav");
		const buf = await res.arrayBuffer();
		const pcm = buf.slice(44); // strip wav header

		const ctx = ctxRef.current ?? new AudioContext({ sampleRate: 24000 });
		ctxRef.current = ctx;
		if (ctx.state === "suspended") await ctx.resume();

		const floats = int16ToFloat32(pcm);
		const frameSamples = 1920; // 80ms at 24kHz
		let cursor = ctx.currentTime + 0.2;
		for (let offset = 0; offset < floats.length; offset += frameSamples) {
			const slice = floats.slice(offset, offset + frameSamples);
			const buffer = ctx.createBuffer(1, slice.length, 24000);
			buffer.copyToChannel(slice as Float32Array<ArrayBuffer>, 0);
			const source = ctx.createBufferSource();
			source.buffer = buffer;
			source.connect(ctx.destination);
			source.start(cursor);
			cursor += buffer.duration;
		}
		setResult(`Rulează ${(floats.length / 24000).toFixed(2)}s audio, ${Math.ceil(floats.length / frameSamples)} frame-uri.`);
	};

	const playChunkedBurst = async () => {
		setResult("Se încarcă…");
		const res = await fetch("/agent-capture.wav");
		const buf = await res.arrayBuffer();
		const pcm = buf.slice(44);
		const ctx = ctxRef.current ?? new AudioContext({ sampleRate: 24000 });
		ctxRef.current = ctx;
		if (ctx.state === "suspended") await ctx.resume();
		const floats = int16ToFloat32(pcm);
		const frameSamples = 1920;
		let cursor = ctx.currentTime + 0.2;
		for (let offset = 0; offset < floats.length; offset += frameSamples) {
			const slice = floats.slice(offset, offset + frameSamples);
			const buffer = ctx.createBuffer(1, slice.length, 24000);
			buffer.copyToChannel(slice as Float32Array<ArrayBuffer>, 0);
			const source = ctx.createBufferSource();
			source.buffer = buffer;
			source.connect(ctx.destination);
			source.start(cursor);
			const burstGap = offset % (frameSamples * 5) === 0 ? 0.35 : 0;
			cursor += buffer.duration + burstGap;
		}
		setResult(`Rulează ${(floats.length / 24000).toFixed(2)}s audio cu pauze artificiale de 350ms la fiecare 5 frame-uri (simulează livrarea Deepgram).`);
	};

	return (
		<main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#0b1f1a] p-8 text-[#f3efe4]">
			<h1 className="text-2xl">A/B — pipeline audio</h1>
			<p className="max-w-md text-sm text-[#f3efe4]/70">
				Experiment: aceeași secvență audio de la Deepgram (2.6s), redată în trei feluri.
			</p>
			<audio controls src="/agent-capture.wav" className="w-full max-w-md" />
			<audio controls src="/agent-greeting.wav" className="w-full max-w-md" />
			<button type="button" onClick={playChunked} className="rounded-xl border border-[#d4af6e]/40 bg-[#d4af6e]/10 px-6 py-3 text-[#d4af6e]">
				Redare prin pipeline-ul webaudio (continuu)
			</button>
			<button type="button" onClick={playChunkedBurst} className="rounded-xl border border-[#d4af6e]/40 bg-[#d4af6e]/10 px-6 py-3 text-[#d4af6e]">
				Redare cu livrare "în rafale" (ca Deepgram)
			</button>
			{result && <p className="text-sm text-[#f3efe4]/70">{result}</p>}
		</main>
	);
}
