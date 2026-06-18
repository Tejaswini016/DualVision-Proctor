import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle, Camera, CheckCircle2, Clipboard, Expand, Mic, Monitor, Radio, Smartphone, Video } from "lucide-react";
import { RiskBadge } from "../components/RiskBadge";
import { Shell } from "../components/Shell";
import {
  connectMonitor,
  LaptopMonitorControls,
  LaptopMonitorStatus,
  startLaptopProctoring
} from "../lib/monitoring";

const initialStatus: LaptopMonitorStatus = {
  camera: "starting",
  microphone: "starting",
  recording: "idle",
  face: "checking",
  browser: "focused",
  screenshots: 0,
  audioLevel: 0,
  recordedChunks: 0
};

export function LiveExam() {
  const { sessionId = "" } = useParams();
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<LaptopMonitorControls | null>(null);
  const [risk, setRisk] = useState(0);
  const [riskBand, setRiskBand] = useState("low");
  const [alerts, setAlerts] = useState<any[]>([]);
  const [status, setStatus] = useState<LaptopMonitorStatus>(initialStatus);
  const [setupError, setSetupError] = useState("");
  const mobileConnected = localStorage.getItem(`dualvision_mobile_${sessionId}`) === "connected";

  useEffect(() => {
    const socket = connectMonitor();
    socket.emit("session:join", { sessionId, device: "laptop" });
    socket.on("risk:update", (r) => {
      setRisk(r.score);
      setRiskBand(r.band);
    });
    socket.on("alert:new", (alert) => setAlerts((prev) => [alert, ...prev].slice(0, 16)));

    if (video.current) {
      startLaptopProctoring({
        sessionId,
        video: video.current,
        socket,
        onStatus: setStatus
      })
        .then((monitorControls) => {
          controls.current = monitorControls;
        })
        .catch(() => {
          setSetupError("Camera or microphone access is blocked. Allow both permissions, then refresh this page.");
        });
    }

    return () => {
      controls.current?.stop();
      socket.disconnect();
    };
  }, [sessionId]);

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-950">Live Exam Monitoring</h1>
          <p className="text-sm text-slate-600">Laptop camera, microphone, browser activity, screenshots, and alerts are streaming in real time.</p>
        </div>
        <div className="flex items-center gap-3">
          <RiskBadge score={risk} />
          <button
            onClick={() => controls.current?.enterFullscreen()}
            className="focus-ring inline-flex items-center gap-2 rounded-md bg-slate-950 px-4 py-2 text-sm font-semibold text-white"
          >
            <Expand className="h-4 w-4" />
            Fullscreen
          </button>
        </div>
      </div>

      {setupError && (
        <div className="mt-4 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
          <AlertTriangle className="h-4 w-4" />
          {setupError}
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
        <section className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <Camera className="h-4 w-4 text-brand" />
                  Laptop Camera Feed
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  {status.recording === "recording" ? "Recording" : "Preparing"}
                </span>
              </div>
              <video ref={video} muted playsInline className="aspect-video w-full bg-slate-950 object-cover" />
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <Smartphone className="h-4 w-4 text-brand" />
                  Mobile Camera Feed
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${mobileConnected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                  {mobileConnected ? "Connected" : "Waiting"}
                </span>
              </div>
              <div className="grid aspect-video place-items-center bg-slate-950 p-5 text-center text-sm text-slate-200">
                <div>
                  <Smartphone className="mx-auto mb-3 h-8 w-8 text-emerald-300" />
                  <div className="font-semibold">{mobileConnected ? "Mobile recording active" : "Mobile stream not connected"}</div>
                  <div className="mt-1 text-slate-400">Phone should capture candidate, desk, laptop, and surroundings.</div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <StatusTile icon={<Video />} label="Camera" value={status.camera} good={status.camera === "connected"} />
            <StatusTile icon={<Mic />} label="Microphone" value={`${status.microphone} · ${Math.round(status.audioLevel * 100)}%`} good={status.microphone === "connected"} />
            <StatusTile icon={<Radio />} label="Recording chunks" value={String(status.recordedChunks)} good={status.recording === "recording"} />
            <StatusTile icon={<Clipboard />} label="Screenshots" value={String(status.screenshots)} good={status.screenshots > 0} />
            <StatusTile icon={<Camera />} label="Face detector" value={status.face} good={status.face === "present"} />
            <StatusTile icon={<Smartphone />} label="Mobile stream" value={mobileConnected ? "connected" : "waiting"} good={mobileConnected} />
            <StatusTile icon={<Monitor />} label="Browser state" value={status.browser} good={status.browser === "focused"} />
            <StatusTile icon={<AlertTriangle />} label="Risk band" value={riskBand} good={risk < 25} />
            <StatusTile icon={<CheckCircle2 />} label="Connection status" value="online" good />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="font-semibold text-slate-950">Exam Workspace</h2>
            <div className="mt-4 min-h-56 rounded-md border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
              Secure exam content area. In production, embed the LMS/exam runner here with fullscreen lock, clipboard restrictions, and secure browser policy.
            </div>
          </div>
        </section>

        <aside className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-950">Live Alerts</h2>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{alerts.length}</span>
          </div>
          <div className="mt-4 space-y-3">
            {alerts.length === 0 && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                No suspicious laptop activity detected yet.
              </div>
            )}
            {alerts.map((alert, index) => (
              <div key={`${alert.type}-${alert.occurredAt}-${index}`} className="rounded-md border border-slate-200 p-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-semibold capitalize text-slate-900">{String(alert.type).replaceAll("_", " ")}</div>
                  <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${alert.severity === "high" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                    {alert.severity}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {alert.device} · {new Date(alert.occurredAt).toLocaleTimeString()}
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </Shell>
  );
}

function StatusTile({ icon, label, value, good }: { icon: ReactNode; label: string; value: string; good: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md ${good ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
        {icon}
      </div>
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 truncate text-sm font-semibold capitalize text-slate-950">{value}</div>
    </div>
  );
}
