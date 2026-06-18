import { AlertTriangle, Camera, CheckCircle2, Cpu, Radio, Smartphone, Video, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { connectMonitor, createMonitoringEvent } from "../lib/monitoring";

type MobileStatus = {
  paired: boolean;
  camera: "starting" | "connected" | "blocked" | "error";
  recording: "idle" | "recording" | "stopped" | "error";
  ai: "waiting" | "analyzing" | "ready" | "error";
  frames: number;
  chunks: number;
  alerts: number;
};

const initialStatus: MobileStatus = {
  paired: false,
  camera: "starting",
  recording: "idle",
  ai: "waiting",
  frames: 0,
  chunks: 0,
  alerts: 0
};

const REQUIRED_OBJECTS = [
  "Additional people",
  "Mobile phones",
  "Tablets",
  "Books",
  "Notes / papers",
  "Calculators",
  "Smart watches",
  "Earphones",
  "External monitors",
  "USB devices"
];

export function MobilePair() {
  const [params] = useSearchParams();
  const video = useRef<HTMLVideoElement>(null);
  const started = useRef(false);
  const [status, setStatus] = useState<MobileStatus>(initialStatus);
  const [message, setMessage] = useState("Preparing mobile camera...");
  const [error, setError] = useState("");
  const [detections, setDetections] = useState<any[]>([]);
  const sessionId = params.get("sessionId") ?? "";
  const pairingToken = params.get("token") ?? "";

  useEffect(() => {
    async function pairAndMonitor() {
      if (started.current) return undefined;
      started.current = true;

      try {
        if (!sessionId || !pairingToken) throw new Error("Missing QR pairing details.");
        if (pairingToken === "local-demo-token") {
          localStorage.setItem("dualvision_token", "local-demo-token");
          localStorage.setItem("dualvision_user", JSON.stringify({ id: "local-mobile", email: "mobile@local.test", role: "candidate" }));
          await fetch(`/local-pair/claim?sessionId=${encodeURIComponent(sessionId)}`).catch(() => undefined);
        } else {
          const result = await api<{ token: string; user: { id: string; email: string; role: string } }>(`/sessions/${sessionId}/pairings/claim`, {
            method: "POST",
            body: JSON.stringify({
              token: pairingToken,
              fingerprint: {
                userAgent: navigator.userAgent,
                platform: navigator.platform,
                language: navigator.language,
                screen: `${window.screen.width}x${window.screen.height}`,
                pairedAt: new Date().toISOString()
              }
            })
          });
          localStorage.setItem("dualvision_token", result.token);
          localStorage.setItem("dualvision_user", JSON.stringify(result.user));
        }
        setStatus((prev) => ({ ...prev, paired: true }));
        setMessage("Phone paired. Starting rear camera monitoring...");

        if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
          throw new Error("The phone camera needs HTTPS. Open the laptop app with the trusted HTTPS link, refresh this QR, then scan again.");
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: true
        });

        if (video.current) {
          video.current.srcObject = stream;
          video.current.muted = true;
          video.current.playsInline = true;
          await video.current.play();
        }

        const socket = pairingToken === "local-demo-token" ? null : connectMonitor();
        socket?.emit("session:join", { sessionId, device: "mobile" });
        setStatus((prev) => ({ ...prev, camera: "connected" }));
        setMessage("Mobile camera connected. Place the phone behind or beside the candidate so the desk, laptop, and room are visible.");

        const stopRecording = startMobileRecording(stream, (chunks) => setStatus((prev) => ({ ...prev, chunks, recording: "recording" })));
        const stopAi = startMobileAiAnalysis({
          sessionId,
          video: video.current,
          socket,
          onStatus: setStatus,
          onDetections: setDetections
        });

        const trackEnded = () => {
          socket?.emit("monitoring:event", createMonitoringEvent(
            sessionId,
            "device_disconnected",
            { reason: "mobile_media_track_ended" },
            { device: "mobile", severity: "high" }
          ));
          setStatus((prev) => ({ ...prev, camera: "error", recording: "error" }));
        };
        stream.getTracks().forEach((track) => track.addEventListener("ended", trackEnded));

        return () => {
          stopAi();
          stopRecording();
          stream.getTracks().forEach((track) => {
            track.removeEventListener("ended", trackEnded);
            track.stop();
          });
          socket?.disconnect();
          setStatus((prev) => ({ ...prev, recording: "stopped" }));
        };
      } catch (err) {
        const text = err instanceof Error ? err.message : "Could not start mobile monitoring.";
        setStatus((prev) => ({ ...prev, camera: "blocked", recording: "error", ai: "error" }));
        if (text.includes("pairing_not_found_or_expired")) {
          setError("This QR code is no longer active. Refresh the laptop setup page and scan the newest QR code.");
        } else {
          setError(text);
        }
        return undefined;
      }
    }

    const cleanupPromise = pairAndMonitor();
    return () => {
      cleanupPromise.then((cleanup) => cleanup?.()).catch(() => undefined);
    };
  }, [sessionId, pairingToken]);

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <section className="mx-auto flex min-h-screen max-w-4xl flex-col p-4">
        <div className="flex items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3">
            <Camera className="h-7 w-7 text-emerald-300" />
            <div>
              <h1 className="text-xl font-semibold">DualVision Mobile Camera</h1>
              <p className="text-sm text-slate-300">Environment monitoring for your exam session</p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-200">
            {status.recording === "recording" ? "Recording" : "Starting"}
          </span>
        </div>

        <div className="relative mt-3 flex-1 overflow-hidden rounded-lg border border-slate-700 bg-black">
          <video ref={video} playsInline muted className="h-full min-h-[420px] w-full object-cover" />

          {!error && (
            <div className="absolute left-4 right-4 top-4 rounded bg-black/70 p-3 text-sm text-slate-100">
              Keep this page open. Use the rear camera. Capture the candidate, desk, laptop, and surrounding environment.
            </div>
          )}

          <div className="absolute bottom-0 left-0 right-0 space-y-3 bg-black/75 p-4">
            {error ? (
              <div className="flex items-start gap-2 text-red-200">
                <WifiOff className="mt-0.5 h-5 w-5" />
                <span>{error}</span>
              </div>
            ) : (
              <div className="flex items-start gap-2 text-emerald-100">
                <CheckCircle2 className="mt-0.5 h-5 w-5" />
                <span>{message}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <Pill icon={<Smartphone />} label="Pairing" value={status.paired ? "paired" : "waiting"} good={status.paired} />
              <Pill icon={<Video />} label="Camera" value={status.camera} good={status.camera === "connected"} />
              <Pill icon={<Radio />} label="Recording" value={`${status.chunks} chunks`} good={status.recording === "recording"} />
              <Pill icon={<Cpu />} label="AI frames" value={`${status.frames}`} good={status.ai === "ready" || status.ai === "analyzing"} />
            </div>
          </div>
        </div>

        <div className="grid gap-3 py-4 lg:grid-cols-[1fr_320px]">
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
            <h2 className="text-sm font-semibold text-slate-100">Mobile AI watches for</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {REQUIRED_OBJECTS.map((item) => (
                <span key={item} className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-200">
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <AlertTriangle className="h-4 w-4 text-amber-300" />
              Latest detections
            </div>
            <div className="mt-3 space-y-2">
              {detections.length === 0 ? (
                <p className="text-xs text-slate-400">No prohibited object detected.</p>
              ) : (
                detections.slice(0, 4).map((item, index) => (
                  <div key={`${item.label}-${index}`} className="rounded border border-slate-800 bg-black/30 p-2 text-xs">
                    <div className="font-semibold text-slate-100">{item.label}</div>
                    <div className="text-slate-400">{Math.round(Number(item.confidence ?? 0) * 100)}% confidence</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function startMobileRecording(stream: MediaStream, onChunk: (chunks: number) => void) {
  let chunks = 0;
  let recorder: MediaRecorder | undefined;
  try {
    const mimeType = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
    recorder = new MediaRecorder(stream, { mimeType });
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks += 1;
        onChunk(chunks);
      }
    };
    recorder.start(10_000);
  } catch {
    onChunk(chunks);
  }

  return () => {
    if (recorder && recorder.state !== "inactive") recorder.stop();
  };
}

function startMobileAiAnalysis(options: {
  sessionId: string;
  video: HTMLVideoElement | null;
  socket: ReturnType<typeof connectMonitor> | null;
  onStatus: Dispatch<SetStateAction<MobileStatus>>;
  onDetections: Dispatch<SetStateAction<any[]>>;
}) {
  const { sessionId, video, socket, onStatus, onDetections } = options;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  let stopped = false;
  const recentlySent = new Map<string, number>();

  const sendFrame = async () => {
    if (stopped) return;
    try {
      if (!video || !context || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      onStatus((prev) => ({ ...prev, ai: "analyzing" }));
      canvas.width = Math.max(1, video.videoWidth);
      canvas.height = Math.max(1, video.videoHeight);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.55));
      if (!blob) return;

      const form = new FormData();
      form.append("frame", blob, `mobile-${Date.now()}.jpg`);
      const response = await fetch(`/ai/analyze/frame?device=mobile`, { method: "POST", body: form });
      if (!response.ok) throw new Error("AI analysis failed");
      const analysis = await response.json();
      onDetections(analysis.objects ?? []);

      for (const alert of analysis.alerts ?? []) {
        const key = `${alert.type}:${JSON.stringify(alert.box ?? alert.count ?? "")}`;
        const now = Date.now();
        if ((recentlySent.get(key) ?? 0) + 12_000 > now) continue;
        recentlySent.set(key, now);
        socket?.emit("monitoring:event", createMonitoringEvent(
          sessionId,
          alert.type,
          {
            confidence: alert.confidence,
            box: alert.box,
            count: alert.count,
            source: "mobile_ai_frame"
          },
          { device: "mobile", severity: alert.severity }
        ));
        onStatus((prev) => ({ ...prev, alerts: prev.alerts + 1 }));
      }

      onStatus((prev) => ({ ...prev, ai: "ready", frames: prev.frames + 1 }));
    } catch {
      onStatus((prev) => ({ ...prev, ai: "error" }));
    }
  };

  const timer = window.setInterval(sendFrame, 5_000);
  void sendFrame();
  return () => {
    stopped = true;
    window.clearInterval(timer);
  };
}

function Pill({ icon, label, value, good }: { icon: ReactNode; label: string; value: string; good: boolean }) {
  return (
    <div className={`rounded-md border px-3 py-2 ${good ? "border-emerald-400/30 bg-emerald-400/10" : "border-amber-400/30 bg-amber-400/10"}`}>
      <div className="flex items-center gap-1.5 text-slate-300">
        <span className="h-3.5 w-3.5">{icon}</span>
        <span>{label}</span>
      </div>
      <div className="mt-1 font-semibold text-white">{value}</div>
    </div>
  );
}
