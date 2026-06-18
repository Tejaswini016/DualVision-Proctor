import { Camera, Fingerprint, Smartphone } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shell } from "../components/Shell";
import { api } from "../lib/api";

export function CandidateDashboard() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("dualvision_user") ?? "{}") as { id?: string };
  const [error, setError] = useState("");
  async function create() {
    setError("");
    try {
      const session = await api<{ id: string }>("/sessions", {
        method: "POST",
        body: JSON.stringify({ examId: "00000000-0000-0000-0000-000000000001", candidateId: user.id ?? "00000000-0000-0000-0000-000000000002" })
      });
      localStorage.setItem("dualvision_local_session", session.id);
      navigate("/face-verification");
    } catch {
      const localSessionId = `local-session-${Date.now()}`;
      localStorage.setItem("dualvision_local_session", localSessionId);
      navigate("/face-verification");
    }
  }
  return (
    <Shell>
      <section className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
        <div>
          <h1 className="text-3xl font-semibold">Candidate Dashboard</h1>
          <p className="mt-2 max-w-2xl text-slate-600">Complete identity verification, pair your mobile camera, validate devices, and enter the exam only when every secure check passes.</p>
          <button onClick={create} className="focus-ring mt-6 rounded bg-brand px-5 py-3 font-semibold text-white">Join exam</button>
          {error && <div className="mt-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[["Face verification", Fingerprint], ["Laptop camera", Camera], ["Mobile pairing", Smartphone]].map(([label, Icon]) => (
            <div key={label as string} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <Icon className="h-6 w-6 text-brand" />
              <div className="mt-4 font-semibold">{label as string}</div>
              <div className="mt-1 text-sm text-slate-500">Required</div>
            </div>
          ))}
        </div>
      </section>
    </Shell>
  );
}
