import { motion } from "framer-motion";
import { CheckCircle2, Eye, EyeOff, KeyRound, MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";

export function VerifyEmail() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState("Verifying your email...");

  useEffect(() => {
    api("/auth/verify-email", { method: "POST", body: JSON.stringify({ token: params.get("token") }) })
      .then(() => setStatus("Email verified. You can now continue securely."))
      .catch(() => setStatus("Verification link is invalid or expired."));
  }, [params]);

  return <AuthShell icon={<MailCheck className="h-8 w-8 text-emerald-300" />} title="Email verification" status={status} />;
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("");
    try {
      await api("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: params.get("token"), password, confirmPassword })
      });
      setStatus("Password updated. You can log in with the new password.");
    } catch {
      setStatus("Could not reset password. Check the link and password length.");
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#080b12] px-4 text-white">
      <motion.form initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} onSubmit={submit} className="w-full max-w-md rounded-lg border border-white/10 bg-white/[.06] p-6 shadow-2xl">
        <KeyRound className="h-8 w-8 text-emerald-300" />
        <h1 className="mt-4 text-2xl font-semibold">Reset password</h1>
        <p className="mt-1 text-sm text-slate-300">Create a new password for your DualVision account.</p>
        <label className="mt-6 block text-sm font-medium">
          New password
          <span className="relative mt-1 block">
            <input className="focus-ring w-full rounded border border-slate-300/40 bg-white px-3 py-2 pr-10 text-slate-950" type={show ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-2 text-slate-500">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
          </span>
        </label>
        <label className="mt-4 block text-sm font-medium">
          Confirm password
          <input className="focus-ring mt-1 w-full rounded border border-slate-300/40 bg-white px-3 py-2 text-slate-950" type={show ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
        </label>
        {status && <div className="mt-4 rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{status}</div>}
        <button className="focus-ring mt-6 w-full rounded bg-brand px-4 py-3 font-semibold text-white">Update password</button>
        <Link className="mt-5 block text-center text-sm font-semibold text-emerald-300" to="/login">Back to login</Link>
      </motion.form>
    </main>
  );
}

function AuthShell({ icon, title, status }: { icon: React.ReactNode; title: string; status: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#080b12] px-4 text-white">
      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md rounded-lg border border-white/10 bg-white/[.06] p-6 text-center shadow-2xl">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-white/10">{icon}</div>
        <h1 className="mt-4 text-2xl font-semibold">{title}</h1>
        <p className="mt-2 text-slate-300">{status}</p>
        <CheckCircle2 className="mx-auto mt-6 h-6 w-6 text-emerald-300" />
        <Link className="mt-5 inline-block font-semibold text-emerald-300" to="/login">Go to login</Link>
      </motion.section>
    </main>
  );
}
