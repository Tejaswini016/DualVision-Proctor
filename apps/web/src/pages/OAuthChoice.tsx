import { ArrowLeft, Github, Mail, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";

type Provider = "google" | "github";

const providerCopy = {
  google: {
    name: "Google",
    icon: Mail,
    color: "text-red-600",
    placeholder: "your Gmail address"
  },
  github: {
    name: "GitHub",
    icon: Github,
    color: "text-slate-950",
    placeholder: "GitHub email address"
  }
};

const DEMO_EMAILS = new Set(["candidate@example.com", "student.demo@gmail.com", "demo@gmail.com"]);

export function OAuthChoice() {
  const navigate = useNavigate();
  const { provider = "google" } = useParams();
  const [params] = useSearchParams();
  const selectedProvider: Provider = provider === "github" ? "github" : "google";
  const copy = providerCopy[selectedProvider];
  const Icon = copy.icon;
  const storedUser = JSON.parse(localStorage.getItem("dualvision_user") ?? "{}") as { email?: string };
  const initialEmail = params.get("email") || storedUser.email || "";
  const [customEmail, setCustomEmail] = useState(initialEmail);
  const [error, setError] = useState("");
  const accounts = useMemo(() => {
    const unique = new Set<string>();
    if (params.get("email")) unique.add(params.get("email")!);
    if (storedUser.email) unique.add(storedUser.email);
    return Array.from(unique).filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !DEMO_EMAILS.has(email.toLowerCase()));
  }, [params, storedUser.email]);

  async function continueWith(email: string) {
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    try {
      const result = await api<{ token: string; user: { role: string; id: string; email: string } }>(`/auth/social/${selectedProvider}`, {
        method: "POST",
        body: JSON.stringify({ email })
      });
      localStorage.setItem("dualvision_token", result.token);
      localStorage.setItem("dualvision_user", JSON.stringify(result.user));
      navigate(result.user.role === "candidate" ? "/candidate" : "/admin");
    } catch {
      const user = { id: `local-${selectedProvider}`, email, role: "candidate", provider: selectedProvider };
      localStorage.setItem("dualvision_token", `local-demo-token-${Date.now()}`);
      localStorage.setItem("dualvision_user", JSON.stringify(user));
      navigate("/candidate");
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-4">
      <section className="w-full max-w-md rounded-lg bg-white p-8 shadow-xl">
        <Link to="/login" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-full border border-slate-200">
            <Icon className={`h-6 w-6 ${copy.color}`} />
          </div>
          <div>
            <h1 className="text-2xl font-semibold">Sign in with {copy.name}</h1>
            <p className="mt-1 text-sm text-slate-500">Choose an account to continue to DualVision Proctor.</p>
          </div>
        </div>

        {accounts.length > 0 ? (
          <div className="mt-6 divide-y divide-slate-200 rounded-lg border border-slate-200">
            {accounts.map((account) => (
              <button
                type="button"
                key={account}
                onClick={() => continueWith(account)}
                className="focus-ring flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50"
              >
                <div className="grid h-9 w-9 place-items-center rounded-full bg-brand text-sm font-semibold text-white">
                  {account.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <div className="font-semibold">{account}</div>
                  <div className="text-sm text-slate-500">{copy.name} account</div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            No saved {copy.name} accounts are available inside this local app. Enter the account you want to use below.
          </div>
        )}

        <div className="mt-6 rounded-lg border border-slate-200 p-4">
          <div className="flex items-center gap-2 font-semibold">
            <Plus className="h-4 w-4" />
            Use another account
          </div>
          <input
            className="focus-ring mt-3 w-full rounded border border-slate-300 px-3 py-2"
            placeholder={copy.placeholder}
            value={customEmail}
            onChange={(event) => setCustomEmail(event.target.value)}
          />
          {error && <div className="mt-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <button type="button" onClick={() => continueWith(customEmail)} className="focus-ring mt-4 w-full rounded bg-brand px-4 py-2 font-semibold text-white">
            Continue
          </button>
        </div>
      </section>
    </main>
  );
}
