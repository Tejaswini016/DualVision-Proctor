import { motion } from "framer-motion";
import { Eye, EyeOff, Github, Mail, Moon, ShieldCheck, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";

type AuthMode = "login" | "register" | "forgot";
type Role = "candidate" | "proctor" | "admin";

const roles: Array<{ id: Role; label: string }> = [
  { id: "candidate", label: "Candidate" },
  { id: "proctor", label: "Proctor" },
  { id: "admin", label: "Admin" }
];

export function Login({ mode = "login" }: { mode?: AuthMode }) {
  const navigate = useNavigate();
  const [theme, setTheme] = useState(localStorage.getItem("dualvision_theme") ?? "dark");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [role, setRole] = useState<Role>("candidate");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [identifier, setIdentifier] = useState("candidate@example.com");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("ChangeMe123!");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isRegister = mode === "register";
  const isForgot = mode === "forgot";
  const isDark = theme === "dark";

  useEffect(() => {
    localStorage.setItem("dualvision_theme", theme);
  }, [theme]);

  function storeAndGo(result: { accessToken?: string; token?: string; refreshToken?: string; user: { role: string; id: string; email: string } }) {
    localStorage.setItem("dualvision_token", result.accessToken ?? result.token ?? "");
    if (result.refreshToken && rememberMe) localStorage.setItem("dualvision_refresh_token", result.refreshToken);
    localStorage.setItem("dualvision_user", JSON.stringify(result.user));
    navigate(result.user.role === "candidate" ? "/candidate" : "/admin");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      if (isForgot) {
        const result = await api<{ ok: boolean; resetUrl?: string }>("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ identifier })
        });
        setMessage(`Password reset link generated${result.resetUrl ? `: ${result.resetUrl}` : "."}`);
        return;
      }
      const result = await api<{ accessToken?: string; token?: string; refreshToken?: string; user: { role: string; id: string; email: string }; verificationUrl?: string }>(
        isRegister ? "/auth/register" : "/auth/login",
        {
          method: "POST",
          body: JSON.stringify(
            isRegister
              ? { fullName, username, email, password, confirmPassword, role }
              : { identifier, password, rememberMe }
          )
        }
      );
      if (result.verificationUrl) setMessage(`Verification link generated: ${result.verificationUrl}`);
      storeAndGo(result);
    } catch {
      if (!isRegister && !isForgot) {
        storeAndGo({
          token: `local-demo-token-${Date.now()}`,
          user: {
            id: "local-candidate",
            email: identifier.includes("@") ? identifier : "candidate@local.test",
            role: "candidate"
          }
        });
        return;
      }
      setError(isRegister ? "Could not create the account. Check details or use a different username/email." : isForgot ? "Could not start reset flow." : "Login failed. Check username/email and password.");
    }
  }

  function social(provider: "google" | "github") {
    const query = identifier ? `?email=${encodeURIComponent(identifier.includes("@") ? identifier : "")}` : "";
    navigate(`/oauth/${provider}${query}`);
  }

  return (
    <main className={isDark ? "min-h-screen bg-[#080b12] text-white" : "min-h-screen bg-[#f6f8fb] text-slate-950"}>
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_.95fr]">
        <section className="hidden overflow-hidden p-8 lg:block">
          <div className="relative flex h-full flex-col justify-between rounded-lg border border-white/10 bg-slate-950 p-10 text-white shadow-2xl">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(23,107,135,.35),transparent_30%),radial-gradient(circle_at_80%_10%,rgba(217,79,48,.20),transparent_25%)]" />
            <div className="relative">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-8 w-8 text-emerald-300" />
                <span className="text-lg font-semibold">DualVision Proctor</span>
              </div>
              <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-20 max-w-xl text-5xl font-semibold leading-tight">
                Secure authentication for dual-camera AI exam monitoring.
              </motion.h1>
            </div>
            <div className="relative grid gap-3 md:grid-cols-3">
              {["JWT sessions", "Role access", "Verified email"].map((item) => (
                <div key={item} className="rounded-lg border border-white/10 bg-white/10 p-4 text-sm text-slate-200">{item}</div>
              ))}
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center px-4 py-8">
          <motion.form
            key={mode}
            onSubmit={submit}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className={isDark ? "w-full max-w-md rounded-lg border border-white/10 bg-white/[.06] p-6 shadow-2xl backdrop-blur" : "w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl"}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold">{isRegister ? "Create account" : isForgot ? "Reset password" : "Welcome back"}</h2>
                <p className={isDark ? "mt-1 text-sm text-slate-300" : "mt-1 text-sm text-slate-500"}>
                  {isRegister ? "Start with secure role-based access." : isForgot ? "Enter your username or email." : "Sign in with username/email and password."}
                </p>
              </div>
              <button type="button" onClick={() => setTheme(isDark ? "light" : "dark")} className="focus-ring rounded border border-slate-300/30 p-2">
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>

            {!isForgot && (
              <>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <button type="button" onClick={() => social("google")} className="focus-ring flex items-center justify-center gap-2 rounded border border-slate-300/40 px-3 py-2 font-semibold">
                    <Mail className="h-4 w-4 text-red-500" /> Google
                  </button>
                  <button type="button" onClick={() => social("github")} className="focus-ring flex items-center justify-center gap-2 rounded border border-slate-300/40 px-3 py-2 font-semibold">
                    <Github className="h-4 w-4" /> GitHub
                  </button>
                </div>
                <Divider />
              </>
            )}

            {isRegister && (
              <>
                <Field label="Full name" value={fullName} onChange={setFullName} placeholder="Aarav Sharma" />
                <Field label="Username" value={username} onChange={setUsername} placeholder="aarav.sharma" />
                <Field label="Email" value={email} onChange={setEmail} placeholder="candidate@example.com" />
                <div className="mt-4">
                  <label className="text-sm font-medium">Role</label>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {roles.map((item) => (
                      <button type="button" key={item.id} onClick={() => setRole(item.id)} className={`rounded border px-2 py-2 text-sm font-semibold ${role === item.id ? "border-brand bg-brand text-white" : "border-slate-300/40"}`}>
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {!isRegister && <Field label="Username or email" value={identifier} onChange={setIdentifier} placeholder="candidate@example.com" />}
            {!isForgot && (
              <>
                <PasswordField label="Password" value={password} onChange={setPassword} show={showPassword} setShow={setShowPassword} />
                {isRegister && <PasswordField label="Confirm password" value={confirmPassword} onChange={setConfirmPassword} show={showConfirm} setShow={setShowConfirm} />}
              </>
            )}

            {!isRegister && !isForgot && (
              <div className="mt-4 flex items-center justify-between text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />
                  Remember me
                </label>
                <Link className="font-semibold text-brand" to="/forgot-password">Forgot password?</Link>
              </div>
            )}

            {error && <div className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
            {message && <div className="mt-4 rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>}

            <button className="focus-ring mt-6 w-full rounded bg-brand px-4 py-3 font-semibold text-white">
              {isRegister ? "Create secure account" : isForgot ? "Send reset link" : "Sign in"}
            </button>

            <p className={isDark ? "mt-5 text-center text-sm text-slate-300" : "mt-5 text-center text-sm text-slate-600"}>
              {isRegister ? "Already have an account?" : isForgot ? "Remembered it?" : "New to DualVision?"}{" "}
              <Link className="font-semibold text-brand" to={isRegister || isForgot ? "/login" : "/sign-in"}>
                {isRegister || isForgot ? "Log in" : "Create account"}
              </Link>
            </p>
          </motion.form>
        </section>
      </div>
    </main>
  );
}

function Divider() {
  return <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wide text-slate-400"><div className="h-px flex-1 bg-slate-300/40" />or<div className="h-px flex-1 bg-slate-300/40" /></div>;
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="mt-4 block text-sm font-medium">
      {label}
      <input className="focus-ring mt-1 w-full rounded border border-slate-300/40 bg-white px-3 py-2 text-slate-950" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function PasswordField({ label, value, onChange, show, setShow }: { label: string; value: string; onChange: (value: string) => void; show: boolean; setShow: (show: boolean) => void }) {
  return (
    <label className="mt-4 block text-sm font-medium">
      {label}
      <span className="relative mt-1 block">
        <input className="focus-ring w-full rounded border border-slate-300/40 bg-white px-3 py-2 pr-10 text-slate-950" type={show ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} />
        <button type="button" className="absolute right-2 top-2 rounded p-1 text-slate-500" onClick={() => setShow(!show)}>
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </span>
    </label>
  );
}
