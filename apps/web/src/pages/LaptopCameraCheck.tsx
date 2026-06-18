import { Camera, CheckCircle2, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Shell } from "../components/Shell";

type CameraState = "idle" | "checking" | "passed" | "blocked";

export function LaptopCameraCheck() {
  const { sessionId = "" } = useParams();
  const navigate = useNavigate();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [state, setState] = useState<CameraState>("idle");
  const [message, setMessage] = useState("Open the laptop webcam and confirm your face is clearly visible.");

  useEffect(() => () => stream.current?.getTracks().forEach((track) => track.stop()), []);

  async function startCamera() {
    setState("checking");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      stream.current = media;
      if (video.current) {
        video.current.srcObject = media;
        video.current.playsInline = true;
        video.current.muted = true;
        await video.current.play();
      }
      localStorage.setItem(`dualvision_laptop_camera_${sessionId}`, "passed");
      setState("passed");
      setMessage("Laptop camera is connected. Keep your face centered and well lit during the exam.");
    } catch {
      setState("blocked");
      setMessage("Laptop camera is blocked. Allow camera permission in the browser, then try again.");
    }
  }

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-950">Laptop Camera Check</h1>
          <p className="mt-1 text-sm text-slate-600">Verify webcam access before mobile pairing and exam start.</p>
        </div>
        <Status state={state} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <video ref={video} muted playsInline className="aspect-video w-full rounded bg-slate-950 object-cover" />
        </section>
        <aside className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-950">Camera Validation</h2>
          <div className={`mt-4 rounded p-3 text-sm ${state === "blocked" ? "bg-red-50 text-red-700" : state === "passed" ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-600"}`}>
            <div className="flex items-start gap-2">
              {state === "passed" ? <CheckCircle2 className="mt-0.5 h-4 w-4" /> : <ShieldAlert className="mt-0.5 h-4 w-4" />}
              <span>{message}</span>
            </div>
          </div>
          <button onClick={startCamera} className="focus-ring mt-5 inline-flex w-full items-center justify-center gap-2 rounded bg-brand px-4 py-3 font-semibold text-white">
            <Camera className="h-4 w-4" />
            Open laptop camera
          </button>
          <button
            disabled={state !== "passed"}
            onClick={() => navigate(`/setup/${sessionId}/microphone`)}
            className="focus-ring mt-3 w-full rounded bg-slate-950 px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Continue to microphone check
          </button>
        </aside>
      </div>
    </Shell>
  );
}

function Status({ state }: { state: CameraState }) {
  const passed = state === "passed";
  return (
    <span className={`rounded-full px-3 py-1 text-sm font-semibold ${passed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
      {passed ? "Camera connected" : "Required"}
    </span>
  );
}
