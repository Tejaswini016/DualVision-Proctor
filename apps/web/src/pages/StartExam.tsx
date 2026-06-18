import { Camera, CheckCircle2, Mic, Play, Smartphone } from "lucide-react";
import type { ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Shell } from "../components/Shell";
import { api } from "../lib/api";

export function StartExam() {
  const { sessionId = "" } = useParams();
  const navigate = useNavigate();
  const face = JSON.parse(localStorage.getItem("dualvision_face_verified") ?? "null")?.passed === true;
  const camera = localStorage.getItem(`dualvision_laptop_camera_${sessionId}`) === "passed";
  const microphone = localStorage.getItem(`dualvision_microphone_${sessionId}`) === "passed";
  const mobile = localStorage.getItem(`dualvision_mobile_${sessionId}`) === "connected";
  const ready = face && camera && microphone && mobile;

  async function start() {
    await document.documentElement.requestFullscreen().catch(() => undefined);
    await api(`/sessions/${sessionId}/start`, { method: "POST" }).catch(() => undefined);
    navigate(`/exam/${sessionId}`);
  }

  return (
    <Shell>
      <div className="max-w-3xl">
        <h1 className="text-2xl font-semibold text-slate-950">Start Exam</h1>
        <p className="mt-1 text-sm text-slate-600">Exam access unlocks only after identity, laptop camera, microphone, and mobile pairing checks pass.</p>
      </div>

      <section className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Check icon={<CheckCircle2 />} label="Face verification" passed={face} />
        <Check icon={<Camera />} label="Laptop camera" passed={camera} />
        <Check icon={<Mic />} label="Microphone" passed={microphone} />
        <Check icon={<Smartphone />} label="Mobile camera" passed={mobile} />
      </section>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-slate-950">Secure Exam Gate</h2>
            <p className="mt-1 text-sm text-slate-500">
              {ready ? "All secure checks are passed. Enter fullscreen and begin the monitored exam." : "Complete the missing checks before starting."}
            </p>
          </div>
          <button disabled={!ready} onClick={start} className="focus-ring inline-flex items-center gap-2 rounded bg-brand px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300">
            <Play className="h-4 w-4" />
            Start exam
          </button>
        </div>
      </section>
    </Shell>
  );
}

function Check({ icon, label, passed }: { icon: ReactNode; label: string; passed: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md ${passed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
        {icon}
      </div>
      <div className="font-semibold text-slate-950">{label}</div>
      <div className={`mt-1 text-sm ${passed ? "text-emerald-700" : "text-amber-700"}`}>{passed ? "Passed" : "Required"}</div>
    </div>
  );
}
