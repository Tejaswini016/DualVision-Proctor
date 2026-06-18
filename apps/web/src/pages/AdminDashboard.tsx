import {
  AlertTriangle,
  BarChart3,
  Camera,
  CheckCircle2,
  Clock,
  FileVideo,
  ListTree,
  Radio,
  Smartphone,
  Users
} from "lucide-react";
import type { ReactNode } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RiskBadge } from "../components/RiskBadge";
import { Shell } from "../components/Shell";

const trend = Array.from({ length: 12 }, (_, i) => ({
  t: `${i * 5}m`,
  risk: Math.min(100, 12 + i * 6 + (i % 3) * 9)
}));

const candidates = [
  { name: "Tejaswini Muppana", exam: "AI Proctoring Demo", status: "Live", risk: 72, laptop: "Connected", mobile: "Connected" },
  { name: "Aarav Sharma", exam: "Data Structures", status: "Review", risk: 46, laptop: "Recorded", mobile: "Recorded" },
  { name: "Nisha Rao", exam: "Cloud Security", status: "Live", risk: 18, laptop: "Connected", mobile: "Connected" },
  { name: "Rohan Mehta", exam: "Operating Systems", status: "Flagged", risk: 88, laptop: "Connected", mobile: "Disconnected" }
];

const events = [
  { label: "Mobile phone detected", time: "10:12:04", severity: "High", marker: "00:16:42" },
  { label: "Looking away too long", time: "10:15:21", severity: "Warning", marker: "00:20:03" },
  { label: "Fullscreen exit", time: "10:22:10", severity: "High", marker: "00:26:51" },
  { label: "Additional person entered frame", time: "10:31:44", severity: "Critical", marker: "00:36:28" }
];

const alerts = [
  { type: "Phone detected", owner: "Unassigned", state: "Open" },
  { type: "Multiple people", owner: "Proctor A", state: "Escalated" },
  { type: "Browser switch", owner: "Proctor B", state: "Reviewing" }
];

export function AdminDashboard() {
  return (
    <Shell admin>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-950">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">Live monitoring, alert management, replay, analytics, and risk scoring for active exam sessions.</p>
        </div>
        <RiskBadge score={72} />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-4">
        <Metric icon={<Radio />} label="Active sessions" value="1,284" />
        <Metric icon={<AlertTriangle />} label="Open alerts" value="326" />
        <Metric icon={<Users />} label="Candidate list" value="4,920" />
        <Metric icon={<BarChart3 />} label="Avg risk score" value="38" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)_360px]">
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 font-semibold text-slate-950">
            <Users className="h-4 w-4 text-brand" />
            Candidate List
          </div>
          <div className="mt-4 space-y-3">
            {candidates.map((candidate) => (
              <button key={candidate.name} className="focus-ring w-full rounded-md border border-slate-200 p-3 text-left hover:bg-slate-50">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-semibold text-slate-950">{candidate.name}</div>
                  <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${candidate.risk >= 70 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
                    {candidate.risk}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-500">{candidate.exam} · {candidate.status}</div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                  <span>Laptop: {candidate.laptop}</span>
                  <span>Mobile: {candidate.mobile}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-semibold text-slate-950">
                <Radio className="h-4 w-4 text-brand" />
                Live Monitoring
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Both devices connected</span>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Feed icon={<Camera />} title="Laptop feed" subtitle="Webcam, microphone, browser telemetry" />
              <Feed icon={<Smartphone />} title="Mobile feed" subtitle="Desk, laptop, candidate, surroundings" />
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <SmallStatus icon={<CheckCircle2 />} label="Connection status" value="Online" />
              <SmallStatus icon={<FileVideo />} label="Recording status" value="Recording" />
              <SmallStatus icon={<AlertTriangle />} label="Candidate risk score" value="72 / 100" />
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2 font-semibold text-slate-950">
                <BarChart3 className="h-4 w-4 text-brand" />
                Exam Analytics
              </div>
              <div className="mt-4 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend}>
                    <XAxis dataKey="t" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Line dataKey="risk" stroke="#d94f30" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2 font-semibold text-slate-950">
                <FileVideo className="h-4 w-4 text-brand" />
                Session Replay
              </div>
              <div className="mt-4 rounded-md bg-slate-950 p-4 text-white">
                <div className="aspect-video rounded bg-slate-900 grid place-items-center text-sm">Replay preview</div>
                <div className="mt-3 h-2 rounded-full bg-slate-800">
                  <div className="h-full w-2/3 rounded-full bg-accent" />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {events.map((event) => (
                    <span key={event.marker} className="rounded bg-red-500/15 px-2 py-1 text-[11px] text-red-100">{event.marker}</span>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </section>

        <aside className="space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 font-semibold text-slate-950">
              <ListTree className="h-4 w-4 text-brand" />
              Incident Timeline
            </div>
            <div className="mt-4 space-y-4">
              {events.map((event) => (
                <div key={event.time} className="border-l-2 border-accent pl-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-medium text-slate-950">{event.label}</div>
                    <span className="text-xs text-slate-500">{event.marker}</span>
                  </div>
                  <div className="mt-1 text-sm text-slate-500">{event.time} · {event.severity}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 font-semibold text-slate-950">
              <AlertTriangle className="h-4 w-4 text-brand" />
              Alert Management
            </div>
            <div className="mt-4 space-y-3">
              {alerts.map((alert) => (
                <div key={alert.type} className="rounded-md border border-slate-200 p-3">
                  <div className="font-semibold text-slate-950">{alert.type}</div>
                  <div className="mt-1 text-xs text-slate-500">{alert.owner} · {alert.state}</div>
                  <div className="mt-3 flex gap-2">
                    <button className="focus-ring rounded bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white">Assign</button>
                    <button className="focus-ring rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700">Resolve</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 font-semibold text-slate-950">
          <Clock className="h-4 w-4 text-brand" />
          Event Logs and Suspicious Activity Markers
        </div>
        <div className="mt-4 overflow-hidden rounded-md border border-slate-200">
          {events.map((event) => (
            <div key={`${event.time}-log`} className="grid gap-2 border-b border-slate-200 px-4 py-3 text-sm last:border-b-0 md:grid-cols-[120px_1fr_120px_120px]">
              <span className="font-mono text-slate-500">{event.time}</span>
              <span className="font-medium text-slate-950">{event.label}</span>
              <span>{event.severity}</span>
              <span className="font-mono text-brand">{event.marker}</span>
            </div>
          ))}
        </div>
      </section>
    </Shell>
  );
}

function Metric({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3 text-slate-500">{icon}<span>{label}</span></div>
      <div className="mt-3 text-3xl font-semibold text-slate-950">{value}</div>
    </div>
  );
}

function Feed({ icon, title, subtitle }: { icon: ReactNode; title: string; subtitle: string }) {
  return (
    <div className="overflow-hidden rounded-lg bg-slate-950 text-white">
      <div className="grid aspect-video place-items-center p-5 text-center">
        <div>
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-md bg-white/10 text-emerald-300">{icon}</div>
          <div className="font-semibold">{title}</div>
          <div className="mt-1 text-xs text-slate-400">{subtitle}</div>
        </div>
      </div>
    </div>
  );
}

function SmallStatus({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 p-3">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{icon}{label}</div>
      <div className="mt-1 font-semibold text-slate-950">{value}</div>
    </div>
  );
}
