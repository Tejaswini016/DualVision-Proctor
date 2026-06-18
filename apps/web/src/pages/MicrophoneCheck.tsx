import { CheckCircle2, Mic, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Shell } from "../components/Shell";

type MicState = "idle" | "checking" | "passed" | "blocked";

export function MicrophoneCheck() {
  const { sessionId = "" } = useParams();
  const navigate = useNavigate();
  const stream = useRef<MediaStream | null>(null);
  const [state, setState] = useState<MicState>("idle");
  const [level, setLevel] = useState(0);
  const [message, setMessage] = useState("Allow microphone access so DualVision can detect frequent talking and audio activity.");

  useEffect(() => () => stream.current?.getTracks().forEach((track) => track.stop()), []);

  async function startMicrophone() {
    setState("checking");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
      stream.current = media;
      const context = new AudioContext();
      const source = context.createMediaStreamSource(media);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      let frames = 0;
      const tick = () => {
        analyser.getByteFrequencyData(data);
        const next = data.reduce((sum, value) => sum + value, 0) / data.length / 255;
        setLevel(next);
        frames += 1;
        if (frames >= 4) {
          localStorage.setItem(`dualvision_microphone_${sessionId}`, "passed");
          setState("passed");
          setMessage("Microphone is connected. Audio activity will be monitored during the exam.");
          void context.close();
          return;
        }
        window.setTimeout(tick, 400);
      };
      tick();
    } catch {
      setState("blocked");
      setMessage("Microphone is blocked. Allow microphone permission in the browser, then try again.");
    }
  }

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-950">Microphone Check</h1>
          <p className="mt-1 text-sm text-slate-600">Confirm microphone access and audio-level monitoring.</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${state === "passed" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
          {state === "passed" ? "Microphone active" : "Required"}
        </span>
      </div>

      <section className="mt-6 max-w-2xl rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-md bg-brand/10 text-brand">
            <Mic className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-950">Audio Activity</h2>
            <p className="text-sm text-slate-500">Speak briefly or tap near the microphone to verify the meter.</p>
          </div>
        </div>

        <div className="mt-6 h-4 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.min(100, Math.round(level * 160))}%` }} />
        </div>

        <div className={`mt-4 rounded p-3 text-sm ${state === "blocked" ? "bg-red-50 text-red-700" : state === "passed" ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-600"}`}>
          <div className="flex items-start gap-2">
            {state === "passed" ? <CheckCircle2 className="mt-0.5 h-4 w-4" /> : <ShieldAlert className="mt-0.5 h-4 w-4" />}
            <span>{message}</span>
          </div>
        </div>

        <button onClick={startMicrophone} className="focus-ring mt-5 inline-flex w-full items-center justify-center gap-2 rounded bg-brand px-4 py-3 font-semibold text-white">
          <Mic className="h-4 w-4" />
          Check microphone
        </button>
        <button
          disabled={state !== "passed"}
          onClick={() => navigate(`/setup/${sessionId}`)}
          className="focus-ring mt-3 w-full rounded bg-slate-950 px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          Continue to mobile pairing
        </button>
      </section>
    </Shell>
  );
}
