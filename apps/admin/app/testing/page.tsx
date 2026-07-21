"use client";

import React, { useState, useEffect, useTransition } from "react";
import { Glow } from "@repo/ui/glow";
import {
  getMenuItems,
  addMenuItem,
  deleteMenuItem,
  updateMenuItem,
  getTables,
  getRestaurantSettings,
  updateRestaurantSettings,
  verifyDiagnosticStatus,
  type MenuItem,
  type HotelTable,
  type RestaurantSettings,
} from "../actions";

export default function AdminGovernanceDashboard() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<HotelTable[]>([]);
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [isPending, startTransition] = useTransition();

  const [dbDiagnostic, setDbDiagnostic] = useState<{
    success: boolean;
    projectId?: string;
    source: "firestore" | "local_simulation";
  } | null>(null);

  // Load live data
  useEffect(() => {
    loadAdminData();
  }, []);

  const loadAdminData = () => {
    startTransition(async () => {
      try {
        const diagnostic = await verifyDiagnosticStatus();
        setDbDiagnostic(diagnostic);

        const loadedMenu = await getMenuItems();
        setMenuItems(loadedMenu);

        const loadedTables = await getTables();
        setTables(loadedTables);

        const loadedSettings = await getRestaurantSettings();
        setSettings(loadedSettings);
      } catch (err: any) {
        console.error("Failed loading data: ", err);
      }
    });
  };

  // Compute metrics
  const activeTablesCount = tables.filter((t) => t.status === "Ordering").length;
  const billReadyCount = tables.filter((t) => t.status === "Bill Ready").length;
  const emptyTablesCount = tables.filter((t) => t.status === "Empty").length;
  
  const estimatedRevenue = tables.reduce((sum, t) => {
    const subtotal = t.orders.reduce((s, o) => s + o.price * o.quantity, 0);
    return sum + subtotal;
  }, 0);

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100 font-sans pb-12">
      <Glow className="left-[-180px] top-[-100px] h-[450px] w-[450px]" variant="violet" />
      <Glow className="right-[-180px] top-40 h-[500px] w-[500px]" variant="sky" />
      <Glow className="bottom-[-150px] left-1/4 h-[400px] w-[400px]" variant="gold" />

      <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
        
        {/* Header */}
        <header className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-widest text-sky-400">
              Admin Governance Center
            </div>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Hotel Dining Admin Portal
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Real-time tables auditor, active dining sales metrics, master menu configurations, and security checkpoints.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={loadAdminData}
              className="rounded-full bg-white/5 border border-white/10 hover:bg-white/10 px-5 py-2 text-xs font-semibold text-white transition"
            >
              Refresh Audit Ledger
            </button>
            <a
              href="/"
              className="rounded-full border border-white/15 bg-white/5 px-5 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              Back to Admin Hub
            </a>
          </div>
        </header>

        {/* Diagnostics & Metrics Bar */}
        <div className="grid gap-4 md:grid-cols-4">
          <div className="md:col-span-1 rounded-2xl border border-white/10 bg-slate-900/40 p-4 flex flex-col justify-between backdrop-blur-xl">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Database Connection</span>
              <p className="text-sm font-bold text-white mt-1">
                {dbDiagnostic?.success ? "Active (Firestore)" : "Simulated Database"}
              </p>
            </div>
            <span className="text-[10px] text-slate-500 mt-2 line-clamp-1">
              {dbDiagnostic?.success ? `Linked: ${dbDiagnostic.projectId}` : `Fallback simulation active.`}
            </span>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4 backdrop-blur-xl">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Occupied/Ordering Tables</span>
            <p className="text-2xl font-extrabold text-amber-400 mt-1">{activeTablesCount}</p>
            <span className="text-[9px] text-slate-500">Punching active orders</span>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4 backdrop-blur-xl">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Bills Ready to Print</span>
            <p className="text-2xl font-extrabold text-emerald-400 mt-1">{billReadyCount}</p>
            <span className="text-[9px] text-slate-500">Awaiting POS print action</span>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4 backdrop-blur-xl">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Running Total Ledger</span>
            <p className="text-2xl font-extrabold text-violet-400 mt-1">${estimatedRevenue}</p>
            <span className="text-[9px] text-slate-500">Unsettled active orders</span>
          </div>
        </div>

        {/* Live tables occupancy and orders summary */}
        <div className="grid gap-6 lg:grid-cols-12">
          
          {/* LEFT: Live Tables Directory */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
              <h2 className="text-lg font-bold text-white mb-2">Live Table Audits</h2>
              <p className="text-xs text-slate-400 mb-6">Audit active dining orders and table statuses directly from the hotel floor.</p>

              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                {tables.map((t) => {
                  const tableSubtotal = t.orders.reduce((sum, o) => sum + o.price * o.quantity, 0);
                  
                  let statusBg = "border-white/5 bg-white/5";
                  let statusBadge = "bg-slate-800 text-slate-300";

                  if (t.status === "Ordering") {
                    statusBg = "border-amber-500/20 bg-amber-600/5";
                    statusBadge = "bg-amber-950 text-amber-300 border border-amber-500/20";
                  } else if (t.status === "Bill Ready") {
                    statusBg = "border-emerald-500/20 bg-emerald-600/5";
                    statusBadge = "bg-emerald-950 text-emerald-300 border border-emerald-500/20";
                  }

                  return (
                    <div
                      key={t.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${statusBg}`}
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <span className="font-extrabold text-white text-base">Table {t.id}</span>
                          <p className="text-[10px] text-slate-400 mt-0.5">{t.orders.length} items ordered</p>
                        </div>
                        <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded ${statusBadge}`}>
                          {t.status}
                        </span>
                      </div>

                      {t.orders.length > 0 && (
                        <div className="border-t border-white/5 pt-3">
                          <div className="flex flex-wrap gap-1.5 max-h-[80px] overflow-y-auto pr-1 mb-2">
                            {t.orders.map((o) => (
                              <span key={o.menuItemId} className="text-[10px] bg-white/5 border border-white/5 px-2 py-0.5 rounded text-slate-300 font-mono">
                                {o.name} (x{o.quantity})
                              </span>
                            ))}
                          </div>
                          
                          <div className="flex justify-between items-end border-t border-white/5 pt-2 mt-2">
                            <span className="text-[10px] text-slate-500">Subtotal:</span>
                            <span className="text-sm font-extrabold text-white">${tableSubtotal}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: Master Menu Summary */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl h-full flex flex-col justify-between">
              <div>
                <h2 className="text-lg font-bold text-white mb-2">Master Menu Index</h2>
                <p className="text-xs text-slate-400 mb-6">List of all items configured for customer selection in the hotel client app.</p>

                <div className="grid gap-2 md:grid-cols-2 max-h-[420px] overflow-y-auto pr-1">
                  {menuItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between items-center rounded-xl border border-white/5 bg-white/5 p-3 text-xs"
                    >
                      <div>
                        <span className="font-bold text-white block">{item.name}</span>
                        <span className="inline-block rounded bg-white/10 px-2 py-0.5 text-[9px] uppercase font-bold text-slate-300 mt-1">
                          {item.category}
                        </span>
                      </div>
                      <span className="font-black text-sm text-sky-400">${item.price}</span>
                    </div>
                  ))}
                </div>
              </div>

              {settings && (
                <div className="border-t border-white/10 pt-4 mt-6 bg-white/5 border border-white/5 rounded-2xl p-4 text-xs space-y-2">
                  <span className="font-extrabold text-white block uppercase tracking-wider text-[10px]">Active Bill Setup</span>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-slate-400">Merchant Name:</span>
                      <p className="font-bold text-white mt-0.5">{settings.companyName}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Target UPI Address:</span>
                      <p className="font-bold text-sky-400 mt-0.5">{settings.upiId}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Tax Schedule:</span>
                      <p className="font-bold text-white mt-0.5">CGST: {settings.cgst}% | SGST: {settings.sgst}%</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Phone Support:</span>
                      <p className="font-bold text-white mt-0.5">{settings.phone}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
