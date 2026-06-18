import { ShieldCheck } from "lucide-react";
import { ReactNode } from "react";

export function Shell({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  return (
    <div className="min-h-screen">
      <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-7 w-7 text-brand" />
          <div>
            <div className="text-lg font-semibold">DualVision Proctor</div>
            <div className="text-xs text-slate-500">{admin ? "Admin command center" : "Candidate exam console"}</div>
          </div>
        </div>
        <div className="rounded bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">Secure session</div>
      </header>
      <main className="mx-auto max-w-7xl p-6">{children}</main>
    </div>
  );
}
