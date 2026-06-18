import { CheckCircle2, Camera, Mic, Monitor, Play, Smartphone } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Shell } from "../components/Shell";
import { api } from "../lib/api";
import { connectMonitor, startLaptopCapture } from "../lib/monitoring";

export function DeviceSetup() {
  const { sessionId = "" } = useParams();
  const navigate = useNavigate();
  const video = useRef<HTMLVideoElement>(null);
  const [pairPayload, setPairPayload] = useState("");
  const [mobile, setMobile] = useState("pending");
  const [localMode, setLocalMode] = useState(sessionId.startsWith("local-session"));
  const faceVerified = JSON.parse(localStorage.getItem("dualvision_face_verified") ?? "null")?.passed === true;
  const laptopCameraPassed = localStorage.getItem(`dualvision_laptop_camera_${sessionId}`) === "passed";
  const microphonePassed = localStorage.getItem(`dualvision_microphone_${sessionId}`) === "passed";

  useEffect(() => {
    if (!faceVerified) {
      navigate("/face-verification");
      return;
    }
    if (video.current) startLaptopCapture(video.current);
    const fallbackPayload = `${phoneReachableOrigin()}/mobile-pair?sessionId=${encodeURIComponent(sessionId)}&token=local-demo-token`;
    api<{ payload: string }>(`/sessions/${sessionId}/pairings`, { method: "POST" })
      .then((r) => setPairPayload(r.payload))
      .catch(() => {
        setLocalMode(true);
        setMobile("waiting for phone");
        setPairPayload(fallbackPayload);
      });
    const socket = connectMonitor();
    socket.emit("session:join", { sessionId, device: "laptop" });
    socket.on("connection:update", (event) => {
      if (event.device === "mobile") {
        setMobile(event.status);
        if (event.status === "connected") localStorage.setItem(`dualvision_mobile_${sessionId}`, "connected");
      }
    });
    const localPairTimer = window.setInterval(async () => {
      if (!sessionId.startsWith("local-session")) return;
      try {
        const response = await fetch(`/local-pair/status?sessionId=${encodeURIComponent(sessionId)}`);
        const result = await response.json();
        if (result.connected) {
          setMobile("connected");
          localStorage.setItem(`dualvision_mobile_${sessionId}`, "connected");
        }
      } catch {
        setMobile((current) => (current === "connected" ? current : "waiting for phone"));
      }
    }, 1500);
    return () => {
      window.clearInterval(localPairTimer);
      socket.disconnect();
    };
  }, [faceVerified, navigate, sessionId]);

  return (
    <Shell>
      <h1 className="text-2xl font-semibold">Device Setup</h1>
      <p className="mt-1 text-sm text-slate-600">Complete every required check before starting the exam.</p>

      <div className="mt-6 grid gap-3 md:grid-cols-4">
        <Step icon={<CheckCircle2 />} label="Face verification" passed={faceVerified} to="/face-verification" />
        <Step icon={<Camera />} label="Laptop camera" passed={laptopCameraPassed} to={`/setup/${sessionId}/laptop-camera`} />
        <Step icon={<Mic />} label="Microphone" passed={microphonePassed} to={`/setup/${sessionId}/microphone`} />
        <Step icon={<Smartphone />} label="Mobile pairing" passed={mobile === "connected"} to={`/setup/${sessionId}`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="rounded-lg bg-white p-4 shadow-sm">
          <video ref={video} muted playsInline className="aspect-video w-full rounded object-cover" />
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Status icon={<Monitor />} label="Laptop camera" value="connected" />
            <Status icon={<Mic />} label="Microphone" value="active" />
            <Status icon={<Smartphone />} label="Mobile camera" value={mobile} />
          </div>
        </div>
        <aside className="rounded-lg bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Mobile Camera Pairing</h2>
          {localMode && (
            <div className="mt-3 rounded bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Backend pairing is offline. Scan this QR on your phone to open the mobile camera page; exam start stays locked until mobile pairing is connected.
            </div>
          )}
          <div className="mt-4 grid place-items-center rounded border border-slate-200 p-4">
            {pairPayload ? <QRCodeSVG value={pairPayload} size={220} /> : <div className="h-[220px]" />}
          </div>
          <Link
            to={`/setup/${sessionId}/start`}
            className={`focus-ring mt-5 inline-flex w-full items-center justify-center gap-2 rounded px-4 py-3 font-semibold text-white ${mobile === "connected" ? "bg-brand" : "pointer-events-none bg-slate-300"}`}
          >
            <Play className="h-4 w-4" />
            Go to start exam
          </Link>
        </aside>
      </div>
    </Shell>
  );
}

function phoneReachableOrigin() {
  const { protocol, hostname, port } = window.location;
  const host = hostname === "localhost" || hostname === "127.0.0.1" ? "192.168.1.45" : hostname;
  return `${protocol}//${host}${port ? `:${port}` : ""}`;
}

function Status({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <div className="flex items-center gap-3 rounded border border-slate-200 p-3">{icon}<div><div className="font-medium">{label}</div><div className="flex items-center gap-1 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" />{value}</div></div></div>;
}

function Step({ icon, label, passed, to }: { icon: ReactNode; label: string; passed: boolean; to: string }) {
  return (
    <Link to={to} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md ${passed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
        {icon}
      </div>
      <div className="font-semibold text-slate-950">{label}</div>
      <div className={`mt-1 text-sm ${passed ? "text-emerald-700" : "text-amber-700"}`}>{passed ? "Passed" : "Required"}</div>
    </Link>
  );
}
