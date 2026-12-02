"use client";

import React, { useEffect, useState } from "react";

export function AuthGate({
  children,
  title = "Admin Console Access",
}: {
  children: React.ReactNode;
  title?: string;
}) {
  const [status, setStatus] = useState<"loading" | "locked" | "ready">(
    "loading",
  );
  const [configured, setConfigured] = useState(true);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const checkAuth = async () => {
    try {
      const res = await fetch("/api/auth", { cache: "no-store" });
      const data = (await res.json()) as {
        authenticated?: boolean;
        configured?: boolean;
      };
      setConfigured(data.configured !== false);
      setStatus(data.authenticated ? "ready" : "locked");
    } catch {
      setStatus("locked");
    }
  };

  useEffect(() => {
    void checkAuth();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
      } else {
        setPin("");
        setStatus("ready");
      }
    } catch {
      setError("Network error while authenticating.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setStatus("locked");
  };

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">
        Verifying session…
      </div>
    );
  }

  if (status === "locked") {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur-xl space-y-4"
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-sky-400">
              Restricted Access
            </span>
            <h1 className="text-2xl font-extrabold text-white mt-1">{title}</h1>
            <p className="text-xs text-slate-400 mt-1">
              Enter your access PIN to unlock the dashboard.
            </p>
          </div>

          {!configured && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-950/40 p-3 text-xs text-amber-300">
              Server auth is not configured. Set{" "}
              <code>ADMIN_ACCESS_PIN</code> in <code>.env.local</code>.
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-950/40 p-3 text-xs text-red-300">
              {error}
            </div>
          )}

          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter Access PIN"
            required
            className="w-full rounded-xl border border-white/15 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 py-3 text-sm font-bold text-slate-950 transition"
          >
            {submitting ? "Verifying…" : "Unlock Dashboard"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <>
      <div className="fixed bottom-4 right-4 z-50">
        <button
          type="button"
          onClick={handleLogout}
          className="rounded-full border border-white/15 bg-slate-900/90 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white hover:border-white/30 backdrop-blur-md transition"
        >
          Lock Session
        </button>
      </div>
      {children}
    </>
  );
}
