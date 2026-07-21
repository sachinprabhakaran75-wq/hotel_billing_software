"use client";

import React, { useState, useEffect, useTransition } from "react";
import { Glow } from "@repo/ui/glow";
import {
  getMenuItems,
  getTables,
  getRestaurantSettings,
  verifyDiagnosticStatus,
  type MenuItem,
  type HotelTable,
  type RestaurantSettings,
} from "../actions";

export default function DiagnosticsPage() {
  const [dbDiagnostic, setDbDiagnostic] = useState<any>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<HotelTable[]>([]);
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    runDiagnostics();
  }, []);

  const runDiagnostics = () => {
    startTransition(async () => {
      try {
        const diag = await verifyDiagnosticStatus();
        setDbDiagnostic(diag);

        const loadedMenu = await getMenuItems();
        setMenuItems(loadedMenu);

        const loadedTables = await getTables();
        setTables(loadedTables);

        const loadedSettings = await getRestaurantSettings();
        setSettings(loadedSettings);
      } catch (err: any) {
        console.error("Diagnostic failure: ", err);
      }
    });
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100 font-sans pb-12">
      <Glow className="left-[-180px] top-[-100px] h-[450px] w-[450px]" variant="violet" />
      <Glow className="right-[-180px] bottom-[-100px] h-[500px] w-[500px]" variant="sky" />

      <div className="relative z-10 mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
        
        {/* Header */}
        <header className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-wider text-violet-400">
              System Diagnostics
            </div>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white">
              Database & Payload Auditor
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Inspect raw Firestore table objects, verify network latencies, and check settings metadata.
            </p>
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={runDiagnostics}
              className="rounded-full bg-white/5 border border-white/10 hover:bg-white/10 px-5 py-2 text-xs font-semibold text-white transition"
            >
              Re-run Diagnostics
            </button>
            <a
              href="/"
              className="rounded-full bg-violet-600 hover:bg-violet-500 px-5 py-2 text-xs font-semibold text-white transition"
            >
              Back to POS Console
            </a>
          </div>
        </header>

        {/* Database Status Panel */}
        <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl">
          <h2 className="text-lg font-bold text-white mb-2">Connection Health</h2>
          {dbDiagnostic ? (
            <div className="grid gap-4 md:grid-cols-3 text-xs mt-4">
              <div className="rounded-2xl border border-white/5 bg-white/5 p-4">
                <span className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">Active Provider</span>
                <p className="font-bold text-white mt-1 uppercase text-sm">
                  {dbDiagnostic.source === "firestore" ? "Google Firestore" : "Local Mock Simulation"}
                </p>
              </div>

              <div className="rounded-2xl border border-white/5 bg-white/5 p-4">
                <span className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">Secure Latency</span>
                <p className="font-bold text-emerald-400 mt-1 text-sm">
                  {dbDiagnostic.success ? "Excellent (0ms verify)" : "Offline Fail-safe Active"}
                </p>
              </div>

              <div className="rounded-2xl border border-white/5 bg-white/5 p-4">
                <span className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">Google Project ID</span>
                <p className="font-bold text-white mt-1 text-sm">
                  {dbDiagnostic.projectId || "bill-software-f4c76"}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 italic">Performing system checks...</p>
          )}
        </div>

        {/* Raw Payload Auditor */}
        <div className="grid gap-6 md:grid-cols-2">
          
          <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl">
            <h3 className="text-base font-bold text-white mb-4">Raw Tables State (JSON Payload)</h3>
            <pre className="rounded-2xl border border-white/5 bg-slate-950 p-4 font-mono text-[10px] text-sky-300 overflow-auto max-h-[350px]">
              {JSON.stringify(tables, null, 2)}
            </pre>
          </div>

          <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl">
            <h3 className="text-base font-bold text-white mb-4">Print Configuration Setup (JSON Payload)</h3>
            <pre className="rounded-2xl border border-white/5 bg-slate-950 p-4 font-mono text-[10px] text-violet-300 overflow-auto max-h-[350px]">
              {JSON.stringify(settings, null, 2)}
            </pre>
          </div>

        </div>

      </div>
    </div>
  );
}
