"use client";

import React, { useState, useEffect, useRef } from "react";
import { Glow } from "@repo/ui/glow";

type OrderItem = {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
};

type HotelTable = {
  id: number;
  status: "Empty" | "Ordering" | "Bill Ready";
  orders: OrderItem[];
};

type SettledBill = {
  id: string;
  tableId: number;
  orders: OrderItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  grandTotal: number;
  settledAt: string;
};

export default function AdminDashboard() {
  const [tables, setTables] = useState<HotelTable[]>([]);
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
  const [connected, setConnected] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [pulseTableIds, setPulseTableIds] = useState<Set<number>>(new Set());
  const prevTablesRef = useRef<HotelTable[]>([]);

  // Settled bills state
  const [settledBills, setSettledBills] = useState<SettledBill[]>([]);
  const [expandedBillId, setExpandedBillId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const fetchTables = async () => {
      try {
        const res = await fetch("/api/tables-stream", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = await res.json();
        const updated: HotelTable[] = payload.tables ?? [];

        if (!active) return;

        // Detect which tables changed for pulse animation
        const prev = prevTablesRef.current;
        const changedIds = new Set<number>();
        updated.forEach((t) => {
          const old = prev.find((p) => p.id === t.id);
          if (
            !old ||
            JSON.stringify(old.orders) !== JSON.stringify(t.orders) ||
            old.status !== t.status
          ) {
            changedIds.add(t.id);
          }
        });

        if (changedIds.size > 0 && prev.length > 0) {
          setPulseTableIds(changedIds);
          setTimeout(() => setPulseTableIds(new Set()), 1500);
        }

        prevTablesRef.current = updated;
        setTables(updated);
        setLastUpdated(new Date());
        setConnected(true);
      } catch {
        if (active) setConnected(false);
      }
    };

    // Fetch immediately, then every 2 seconds
    fetchTables();
    const interval = setInterval(fetchTables, 2000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  // Poll settled bills every 10 seconds
  useEffect(() => {
    let active = true;
    const fetchBills = async () => {
      try {
        const res = await fetch("/api/settled-bills", { cache: "no-store" });
        if (!res.ok) return;
        const payload = await res.json();
        if (active) setSettledBills(payload.bills ?? []);
      } catch { /* ignore */ }
    };
    fetchBills();
    const interval = setInterval(fetchBills, 10000);
    return () => { active = false; clearInterval(interval); };
  }, []);

  const selectedTable = tables.find((t) => t.id === selectedTableId) || null;

  const getSubtotal = (orders: OrderItem[]) =>
    orders.reduce((s, o) => s + o.price * o.quantity, 0);

  const activeTables = tables.filter((t) => t.status !== "Empty");
  const totalRevenue = activeTables.reduce(
    (s, t) => s + getSubtotal(t.orders),
    0
  );
  const orderingCount = tables.filter((t) => t.status === "Ordering").length;
  const billReadyCount = tables.filter((t) => t.status === "Bill Ready").length;
  const todayRevenue = settledBills
    .filter((b) => {
      const d = new Date(b.settledAt);
      const now = new Date();
      return d.toDateString() === now.toDateString();
    })
    .reduce((s, b) => s + b.grandTotal, 0);

  return (
    <div className="relative min-h-screen bg-slate-950 text-slate-100 font-sans pb-16">
      {/* Background glows */}
      <Glow className="left-[-200px] top-[-100px] h-[500px] w-[500px]" variant="violet" />
      <Glow className="right-[-200px] bottom-[-100px] h-[600px] w-[600px]" variant="sky" />
      <Glow className="left-1/3 top-1/3 h-[400px] w-[400px]" variant="gold" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">

        {/* Header */}
        <header className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-wider text-sky-400">
              👁️ Admin Live Monitor
            </div>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Kitchen &amp; Table Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Real-time view of all dining tables — updates instantly as the waiter adds items.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                connected
                  ? "bg-emerald-400 animate-pulse"
                  : "bg-red-400 animate-pulse"
              }`}
            />
            <span className="text-xs text-slate-400">
              {connected ? "Live · Firestore" : "Connecting…"}
            </span>
            {lastUpdated && (
              <span className="text-[10px] text-slate-500">
                Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
          </div>
        </header>

        {/* Summary Metrics */}
        <div className="mt-8 grid gap-4 sm:grid-cols-4">
          {[
            {
              label: "Active Tables",
              value: activeTables.length,
              color: "text-violet-400",
              bg: "border-violet-500/20 bg-violet-900/10",
            },
            {
              label: "Ordering",
              value: orderingCount,
              color: "text-amber-400",
              bg: "border-amber-500/20 bg-amber-900/10",
            },
            {
              label: "Bill Ready",
              value: billReadyCount,
              color: "text-emerald-400",
              bg: "border-emerald-500/20 bg-emerald-900/10",
            },
            {
              label: "Live Revenue",
              value: `₹${totalRevenue}`,
              color: "text-sky-400",
              bg: "border-sky-500/20 bg-sky-900/10",
            },
            {
              label: "Today's Settled",
              value: `₹${todayRevenue.toFixed(0)}`,
              color: "text-emerald-300",
              bg: "border-emerald-500/20 bg-emerald-900/10",
            },
          ].map((m) => (
            <div
              key={m.label}
              className={`rounded-2xl border p-4 backdrop-blur-xl ${m.bg}`}
            >
              <p className="text-xs uppercase tracking-wider text-slate-400">
                {m.label}
              </p>
              <p className={`mt-1 text-3xl font-black ${m.color}`}>{m.value}</p>
            </div>
          ))}
        </div>

        {/* Main content */}
        <div className="mt-8 grid gap-8 lg:grid-cols-12">

          {/* LEFT: Table grid */}
          <div className="lg:col-span-4">
            <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl">
              <h2 className="text-lg font-bold text-white mb-1">All Tables</h2>
              <p className="text-xs text-slate-400 mb-5">
                Click a table to inspect its live orders.
              </p>

              <div className="grid grid-cols-2 gap-3">
                {/* Skeleton while loading */}
                {tables.length === 0 &&
                  Array.from({ length: 10 }, (_, i) => (
                    <div
                      key={i}
                      className="rounded-2xl border border-white/5 bg-white/5 p-4 animate-pulse min-h-[110px]"
                    />
                  ))}

                {tables.map((table) => {
                  const isSelected = selectedTableId === table.id;
                  const isPulsing = pulseTableIds.has(table.id);
                  const sub = getSubtotal(table.orders);

                  let statusBg =
                    "border-white/5 bg-white/5 hover:border-white/10";
                  let statusText = "text-slate-400";
                  let badgeBg = "bg-slate-800 text-slate-300";

                  if (table.status === "Ordering") {
                    statusBg =
                      "border-amber-500/20 bg-amber-600/10 hover:bg-amber-600/15";
                    statusText = "text-amber-400";
                    badgeBg =
                      "bg-amber-950 border border-amber-500/20 text-amber-300";
                  } else if (table.status === "Bill Ready") {
                    statusBg =
                      "border-emerald-500/30 bg-emerald-600/10 hover:bg-emerald-600/15";
                    statusText = "text-emerald-400";
                    badgeBg =
                      "bg-emerald-950 border border-emerald-500/20 text-emerald-300";
                  }

                  if (isSelected) {
                    statusBg = "border-violet-500 bg-violet-600/25";
                  }

                  return (
                    <div
                      key={table.id}
                      onClick={() => setSelectedTableId(table.id)}
                      className={`cursor-pointer rounded-2xl border p-4 transition-all flex flex-col justify-between min-h-[110px] ${statusBg} ${
                        isPulsing
                          ? "ring-2 ring-sky-400 ring-offset-1 ring-offset-slate-950"
                          : ""
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="font-extrabold text-white text-base">
                          Table {table.id}
                        </span>
                        <span
                          className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded ${badgeBg}`}
                        >
                          {table.status}
                        </span>
                      </div>

                      <div className="mt-4 flex justify-between items-end">
                        <span className={`text-[10px] ${statusText}`}>
                          {table.orders.length} item
                          {table.orders.length !== 1 ? "s" : ""}
                        </span>
                        {sub > 0 && (
                          <span className="text-sm font-bold text-white">
                            ₹{sub}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: Selected table detail */}
          <div className="lg:col-span-8">
            {selectedTable ? (
              <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl">
                <div className="flex justify-between items-start border-b border-white/5 pb-4 mb-6">
                  <div>
                    <h2 className="text-2xl font-black text-white">
                      Table {selectedTable.id}
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Live order items — updates in real-time
                    </p>
                  </div>
                  <span
                    className={`text-xs uppercase font-bold px-3 py-1 rounded-full ${
                      selectedTable.status === "Ordering"
                        ? "bg-amber-950 border border-amber-500/30 text-amber-300"
                        : selectedTable.status === "Bill Ready"
                        ? "bg-emerald-950 border border-emerald-500/30 text-emerald-300"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {selectedTable.status}
                  </span>
                </div>

                {selectedTable.orders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-white/10 rounded-2xl">
                    <span className="text-4xl">🍽️</span>
                    <p className="mt-3 text-slate-400 text-sm">
                      No orders yet for this table.
                    </p>
                    <p className="text-slate-500 text-xs mt-1">
                      Orders added on the client will appear here instantly.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      {selectedTable.orders.map((order) => (
                        <div
                          key={order.menuItemId}
                          className="flex justify-between items-center rounded-xl border border-white/5 bg-white/5 p-4"
                        >
                          <div>
                            <p className="font-bold text-white text-sm">
                              {order.name}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              ₹{order.price} × {order.quantity}
                            </p>
                          </div>
                          <span className="font-extrabold text-sky-400 text-base">
                            ₹{order.price * order.quantity}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-6 border-t border-white/10 pt-4 flex flex-col gap-2">
                      <div className="flex justify-between text-sm text-slate-400">
                        <span>Items</span>
                        <span>
                          {selectedTable.orders.reduce(
                            (s, o) => s + o.quantity,
                            0
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between text-lg font-extrabold text-white">
                        <span>Subtotal</span>
                        <span className="text-violet-400">
                          ₹{getSubtotal(selectedTable.orders)}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="h-[450px] rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl flex flex-col items-center justify-center text-center">
                <span className="text-5xl">📺</span>
                <h3 className="font-bold text-white mt-4 text-lg">
                  Select a table to monitor
                </h3>
                <p className="text-slate-400 text-sm mt-2 max-w-xs">
                  Pick any table from the left to see its live orders. This view
                  updates in real-time without any page refresh.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Live Orders Feed (all active tables) */}
        {activeTables.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-bold text-white mb-4">
              📋 Live Orders Feed
              <span className="ml-2 text-xs font-normal text-slate-400">
                (all active tables)
              </span>
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {activeTables.map((table) => (
                <div
                  key={table.id}
                  onClick={() => setSelectedTableId(table.id)}
                  className={`cursor-pointer rounded-2xl border p-4 backdrop-blur-xl transition-all hover:border-white/20 ${
                    table.status === "Bill Ready"
                      ? "border-emerald-500/20 bg-emerald-900/10"
                      : "border-amber-500/20 bg-amber-900/10"
                  } ${
                    pulseTableIds.has(table.id) ? "ring-2 ring-sky-400" : ""
                  }`}
                >
                  <div className="flex justify-between items-center mb-3">
                    <span className="font-extrabold text-white">
                      Table {table.id}
                    </span>
                    <span
                      className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded ${
                        table.status === "Bill Ready"
                          ? "bg-emerald-950 border border-emerald-500/20 text-emerald-300"
                          : "bg-amber-950 border border-amber-500/20 text-amber-300"
                      }`}
                    >
                      {table.status}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {table.orders.map((o) => (
                      <div
                        key={o.menuItemId}
                        className="flex justify-between text-xs"
                      >
                        <span className="text-slate-300 truncate mr-2">
                          {o.name} ×{o.quantity}
                        </span>
                        <span className="text-sky-400 font-bold shrink-0">
                          ₹{o.price * o.quantity}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 pt-3 border-t border-white/10 flex justify-between">
                    <span className="text-xs text-slate-400">
                      {table.orders.length} dishes
                    </span>
                    <span className="text-sm font-extrabold text-violet-400">
                      ₹{getSubtotal(table.orders)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── SETTLED BILLS SECTION ── */}
        <section className="mt-12">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                ✅ Settled Bills
                <span className="text-xs font-normal text-slate-400 ml-1">
                  ({settledBills.length} total)
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">All cleared table bills — newest first. Auto-refreshes every 10s.</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400">Total collected</p>
              <p className="text-2xl font-black text-emerald-400">
                ₹{settledBills.reduce((s, b) => s + b.grandTotal, 0).toFixed(2)}
              </p>
            </div>
          </div>

          {settledBills.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/10 bg-slate-900/30 p-12 text-center">
              <span className="text-4xl">🧾</span>
              <p className="mt-3 text-slate-400 text-sm">No settled bills yet.</p>
              <p className="text-slate-500 text-xs mt-1">Bills appear here when a table is settled from the client POS.</p>
            </div>
          ) : (
            <div className="rounded-3xl border border-white/10 bg-slate-900/40 backdrop-blur-xl overflow-hidden">
              {/* Table header */}
              <div className="grid grid-cols-6 gap-2 px-5 py-3 border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                <span>Bill ID</span>
                <span>Table</span>
                <span>Items</span>
                <span className="text-right">Subtotal</span>
                <span className="text-right">Tax</span>
                <span className="text-right">Grand Total</span>
              </div>

              <div className="divide-y divide-white/5">
                {settledBills.map((bill) => (
                  <div key={bill.id}>
                    {/* Row */}
                    <div
                      onClick={() =>
                        setExpandedBillId(expandedBillId === bill.id ? null : bill.id)
                      }
                      className="grid grid-cols-6 gap-2 px-5 py-4 cursor-pointer hover:bg-white/5 transition items-center"
                    >
                      <div>
                        <p className="text-xs font-mono text-violet-300 truncate">{bill.id}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {new Date(bill.settledAt).toLocaleString("en-IN", {
                            day: "2-digit", month: "short",
                            hour: "2-digit", minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <span className="text-sm font-extrabold text-white">Table {bill.tableId}</span>
                      <span className="text-xs text-slate-400">
                        {bill.orders.length} dish{bill.orders.length !== 1 ? "es" : ""}
                      </span>
                      <span className="text-right text-sm text-slate-300">₹{bill.subtotal.toFixed(2)}</span>
                      <span className="text-right text-xs text-slate-400">
                        ₹{(bill.cgst + bill.sgst).toFixed(2)}
                      </span>
                      <div className="text-right">
                        <span className="font-extrabold text-emerald-400 text-sm">₹{bill.grandTotal.toFixed(2)}</span>
                        <span className="block text-[10px] text-slate-500">
                          {expandedBillId === bill.id ? "▲ Hide" : "▼ Details"}
                        </span>
                      </div>
                    </div>

                    {/* Expanded order details */}
                    {expandedBillId === bill.id && (
                      <div className="px-5 pb-4 bg-white/5">
                        <div className="rounded-2xl border border-white/10 overflow-hidden">
                          <div className="grid grid-cols-4 gap-2 px-4 py-2 bg-white/5 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                            <span className="col-span-2">Item</span>
                            <span className="text-center">Qty</span>
                            <span className="text-right">Amount</span>
                          </div>
                          <div className="divide-y divide-white/5">
                            {bill.orders.map((o) => (
                              <div key={o.menuItemId} className="grid grid-cols-4 gap-2 px-4 py-2.5">
                                <span className="col-span-2 text-xs text-white font-medium">{o.name}</span>
                                <span className="text-center text-xs text-slate-400">×{o.quantity}</span>
                                <span className="text-right text-xs text-sky-400 font-bold">₹{o.price * o.quantity}</span>
                              </div>
                            ))}
                          </div>
                          <div className="px-4 py-3 bg-white/5 border-t border-white/10 space-y-1 text-xs">
                            <div className="flex justify-between text-slate-400">
                              <span>Subtotal</span><span>₹{bill.subtotal.toFixed(2)}</span>
                            </div>
                            {bill.cgst > 0 && (
                              <div className="flex justify-between text-slate-400">
                                <span>CGST</span><span>₹{bill.cgst.toFixed(2)}</span>
                              </div>
                            )}
                            {bill.sgst > 0 && (
                              <div className="flex justify-between text-slate-400">
                                <span>SGST</span><span>₹{bill.sgst.toFixed(2)}</span>
                              </div>
                            )}
                            <div className="flex justify-between font-extrabold text-white border-t border-white/10 pt-1 mt-1">
                              <span>Grand Total</span>
                              <span className="text-emerald-400">₹{bill.grandTotal.toFixed(2)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
