"use client";

import React, { useState, useEffect, useTransition } from "react";
import { Glow } from "@repo/ui/glow";
import {
  getMenuItems,
  addMenuItem,
  deleteMenuItem,
  updateMenuItem,
  getTables,
  updateTableOrder,
  clearTable,
  getRestaurantSettings,
  updateRestaurantSettings,
  verifyDiagnosticStatus,
  saveSettledBill,
  type MenuItem,
  type OrderItem,
  type HotelTable,
  type RestaurantSettings,
} from "./actions";

export default function RestaurantBillingPage() {
  const [activeTab, setActiveTab] = useState<"pos" | "menu" | "settings">("pos");
  const [isPending, startTransition] = useTransition();

  // Core States
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<HotelTable[]>([]);
  const [settings, setSettings] = useState<RestaurantSettings>({
    companyName: "Royal Taj Hotel & Cafe",
    address: "Premium Plaza, Ground Floor, MG Road, Bangalore",
    phone: "+91 00000 00000",
    upiId: "merchant@upi",
    cgst: 2.5,
    sgst: 2.5,
    footer: "Thank you for dining with us! Please scan the QR to pay online.",
  });

  // Diagnostics & Status Logs
  const [dbDiagnostic, setDbDiagnostic] = useState<{
    success: boolean;
    projectId?: string;
    source: "firestore" | "local_simulation";
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Active POS state
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
  const [searchMenuQuery, setSearchMenuQuery] = useState("");
  const [selectedMenuCategory, setSelectedMenuCategory] = useState<string>("All");

  // Menu Customizer form states
  const [menuFormName, setMenuFormName] = useState("");
  const [menuFormPrice, setMenuFormPrice] = useState<number>(100);
  const [menuFormCategory, setMenuFormCategory] = useState("Main Course");
  const [editingMenuItemId, setEditingMenuItemId] = useState<string | null>(null);

  // Settings form states
  const [settingsCompanyName, setSettingsCompanyName] = useState("");
  const [settingsAddress, setSettingsAddress] = useState("");
  const [settingsPhone, setSettingsPhone] = useState("");
  const [settingsUpiId, setSettingsUpiId] = useState("");
  const [settingsCgst, setSettingsCgst] = useState<number>(2.5);
  const [settingsSgst, setSettingsSgst] = useState<number>(2.5);
  const [settingsFooter, setSettingsFooter] = useState("");

  // Company Logo (stored as base64 in localStorage)
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);

  // Bill Receipt Modal / Print Preview
  const [printBillTable, setPrintBillTable] = useState<HotelTable | null>(null);

  // Load database entities
  useEffect(() => {
    loadAllData();
    // Load logo from localStorage
    const savedLogo = localStorage.getItem("pos_company_logo");
    if (savedLogo) setCompanyLogo(savedLogo);
  }, []);

  const loadAllData = () => {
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

        // Pre-populate settings form
        setSettingsCompanyName(loadedSettings.companyName);
        setSettingsAddress(loadedSettings.address);
        setSettingsPhone(loadedSettings.phone);
        setSettingsUpiId(loadedSettings.upiId);
        setSettingsCgst(loadedSettings.cgst);
        setSettingsSgst(loadedSettings.sgst);
        setSettingsFooter(loadedSettings.footer);
      } catch (err: any) {
        showFeedback("error", `Failed loading stay database: ${err.message}`);
      }
    });
  };

  const showFeedback = (type: "success" | "error", text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 5000);
  };

  // --- Table Billing & Order Logic ---
  const activeTable = tables.find((t) => t.id === selectedTableId) || null;

  const handleAddOrderItem = (item: MenuItem) => {
    if (!selectedTableId) return;
    setTables((prevTables) => {
      const next = prevTables.map((t) => {
        if (t.id !== selectedTableId) return t;
        const existingItemIdx = t.orders.findIndex((o) => o.menuItemId === item.id);
        let updatedOrders = [...t.orders];
        if (existingItemIdx !== -1 && updatedOrders[existingItemIdx]) {
          const existingItem = updatedOrders[existingItemIdx];
          updatedOrders[existingItemIdx] = {
            ...existingItem,
            quantity: existingItem.quantity + 1,
          };
        } else {
          updatedOrders.push({
            menuItemId: item.id,
            name: item.name,
            price: item.price,
            quantity: 1,
          });
        }
        const nextStatus = t.status === "Empty" ? "Ordering" : t.status;
        return { ...t, orders: updatedOrders, status: nextStatus };
      });
      // Fire server action after computing state (outside the updater would be ideal,
      // but we need the computed value — schedule it as a microtask instead)
      const updated = next.find((t) => t.id === selectedTableId);
      if (updated) {
        Promise.resolve().then(() => updateTableOrder(updated.id, updated.orders, updated.status));
      }
      return next;
    });
  };

  const handleUpdateItemQuantity = (menuItemId: string, delta: number) => {
    if (!selectedTableId) return;
    setTables((prevTables) => {
      const next = prevTables.map((t) => {
        if (t.id !== selectedTableId) return t;
        const updatedOrders = t.orders
          .map((o) => {
            if (o.menuItemId !== menuItemId) return o;
            const nextQty = o.quantity + delta;
            return nextQty > 0 ? { ...o, quantity: nextQty } : null;
          })
          .filter(Boolean) as OrderItem[];
        const nextStatus = updatedOrders.length === 0 ? "Empty" : t.status;
        return { ...t, orders: updatedOrders, status: nextStatus };
      });
      const updated = next.find((t) => t.id === selectedTableId);
      if (updated) {
        Promise.resolve().then(() => updateTableOrder(updated.id, updated.orders, updated.status));
      }
      return next;
    });
  };

  const handleRemoveOrderItem = (menuItemId: string) => {
    if (!selectedTableId) return;
    setTables((prevTables) => {
      const next = prevTables.map((t) => {
        if (t.id !== selectedTableId) return t;
        const updatedOrders = t.orders.filter((o) => o.menuItemId !== menuItemId);
        const nextStatus = updatedOrders.length === 0 ? "Empty" : t.status;
        return { ...t, orders: updatedOrders, status: nextStatus };
      });
      const updated = next.find((t) => t.id === selectedTableId);
      if (updated) {
        Promise.resolve().then(() => updateTableOrder(updated.id, updated.orders, updated.status));
      }
      return next;
    });
  };

  const handleTransitionTableStatus = (status: HotelTable["status"]) => {
    if (!activeTable) return;
    const { id, orders } = activeTable;
    setTables((prevTables) =>
      prevTables.map((t) => (t.id === id ? { ...t, status } : t))
    );
    Promise.resolve().then(() => updateTableOrder(id, orders, status));
    showFeedback("success", `Table ${activeTable.id} status updated to ${status}`);
  };

  const handleClearActiveTable = (tableId: number) => {
    if (!confirm(`Are you sure you want to clear all orders for Table ${tableId}?`)) return;
    startTransition(async () => {
      // Find current table state to record as settled if it had orders
      const table = tables.find((t) => t.id === tableId);
      if (table && table.orders.length > 0) {
        const subtotal = table.orders.reduce((s, o) => s + o.price * o.quantity, 0);
        const cgstAmt = Math.round(subtotal * (settings.cgst / 100) * 100) / 100;
        const sgstAmt = Math.round(subtotal * (settings.sgst / 100) * 100) / 100;
        await saveSettledBill({
          id: `BILL-${tableId}-${Date.now()}`,
          tableId,
          orders: table.orders,
          subtotal,
          cgst: cgstAmt,
          sgst: sgstAmt,
          grandTotal: Math.round((subtotal + cgstAmt + sgstAmt) * 100) / 100,
          settledAt: new Date().toISOString(),
        });
      }
      await clearTable(tableId);
      setTables((prev) =>
        prev.map((t) => (t.id === tableId ? { ...t, status: "Empty", orders: [] } : t))
      );
      showFeedback("success", `Table ${tableId} has been reset to Empty`);
    });
  };

  // --- Menu Customizer Logic ---
  const handleMenuFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuFormName.trim()) {
      showFeedback("error", "Menu item name cannot be empty");
      return;
    }

    startTransition(async () => {
      if (editingMenuItemId) {
        // Edit existing menu item
        const updated = await updateMenuItem({
          id: editingMenuItemId,
          name: menuFormName,
          price: Number(menuFormPrice),
          category: menuFormCategory,
        });
        setMenuItems((prev) => prev.map((m) => (m.id === editingMenuItemId ? updated : m)));
        setEditingMenuItemId(null);
        showFeedback("success", "Menu item updated successfully");
      } else {
        // Add new menu item
        const created = await addMenuItem({
          name: menuFormName,
          price: Number(menuFormPrice),
          category: menuFormCategory,
        });
        setMenuItems((prev) => [...prev, created]);
        showFeedback("success", `Added "${menuFormName}" to the menu`);
      }
      setMenuFormName("");
      setMenuFormPrice(100);
    });
  };

  const handleEditMenuItem = (item: MenuItem) => {
    setEditingMenuItemId(item.id);
    setMenuFormName(item.name);
    setMenuFormPrice(item.price);
    setMenuFormCategory(item.category);
  };

  const handleDeleteMenuItem = (id: string) => {
    if (!confirm("Are you sure you want to delete this menu item?")) return;
    startTransition(async () => {
      await deleteMenuItem(id);
      setMenuItems((prev) => prev.filter((m) => m.id !== id));
      showFeedback("success", "Menu item removed from menu");
    });
  };

  // --- Settings Customizer Logic ---
  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: RestaurantSettings = {
      companyName: settingsCompanyName || "Hotel Billing POS",
      address: settingsAddress,
      phone: settingsPhone,
      upiId: settingsUpiId || "sachin@ybl",
      cgst: Number(settingsCgst),
      sgst: Number(settingsSgst),
      footer: settingsFooter,
    };

    startTransition(async () => {
      const saved = await updateRestaurantSettings(updated);
      setSettings(saved);
      showFeedback("success", "Print invoice configurations saved successfully");
    });
  };

  // --- Calculations Helper ---
  const getTableSubtotal = (orders: OrderItem[]) => {
    return orders.reduce((sum, o) => sum + o.price * o.quantity, 0);
  };

  const getTableFinancials = (table: HotelTable) => {
    const subtotal = getTableSubtotal(table.orders);
    const cgstAmount = Math.round(subtotal * (settings.cgst / 100) * 100) / 100;
    const sgstAmount = Math.round(subtotal * (settings.sgst / 100) * 100) / 100;
    const grandTotal = Math.round((subtotal + cgstAmount + sgstAmount) * 100) / 100;

    // UPI Payment String: upi://pay?pa=address&pn=name&am=amount&cu=INR
    const upiString = `upi://pay?pa=${settings.upiId}&pn=${encodeURIComponent(settings.companyName)}&am=${grandTotal}&cu=INR`;
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(upiString)}`;

    return {
      subtotal,
      cgstAmount,
      sgstAmount,
      grandTotal,
      qrCodeUrl,
      upiString,
    };
  };

  // Categorized Menu lists
  const categories = ["All", "Starters", "Main Course", "Breads", "Drinks", "Desserts"];
  const filteredMenuItems = menuItems.filter((item) => {
    const matchesCategory = selectedMenuCategory === "All" || item.category === selectedMenuCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchMenuQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="relative min-h-screen bg-slate-950 text-slate-100 font-sans pb-16 print:bg-white print:text-black print:pb-0">
      
      {/* Background Backdrops (hidden during print) */}
      <div className="print:hidden">
        <Glow className="left-[-200px] top-[-100px] h-[500px] w-[500px]" variant="violet" />
        <Glow className="right-[-200px] bottom-[-100px] h-[600px] w-[600px]" variant="sky" />
        <Glow className="left-1/3 top-1/3 h-[400px] w-[400px]" variant="gold" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 print:p-0 print:max-w-full">
        
        {/* Top Branding Section (hidden during print) */}
        <header className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center print:hidden">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-wider text-violet-400">
              ⚡ Waiter Billing Console & Server
            </div>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {settings.companyName || "Hotel Dining POS"}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Manage dining orders across 10 customizable tables, edit menu charges, customize POS printed bills, and trigger instant scan-to-pay UPI QR codes.
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${dbDiagnostic?.success ? "bg-emerald-400 animate-pulse" : "bg-amber-400 animate-pulse"}`} />
            <span className="text-xs text-slate-400 mr-2">
              {dbDiagnostic?.success ? `Firestore Secure Mode` : `Local Simulator (Robust Fallback)`}
            </span>
            <button
              onClick={loadAllData}
              className="rounded-full bg-white/5 border border-white/10 hover:bg-white/10 px-4 py-1.5 text-xs font-semibold text-white transition"
            >
              Sync Database
            </button>
          </div>
        </header>

        {/* Global Feedback Banner (hidden during print) */}
        {statusMsg && (
          <div className={`mt-4 rounded-xl border px-4 py-3 text-sm print:hidden ${
            statusMsg.type === "success" 
              ? "border-emerald-500/20 bg-emerald-950/30 text-emerald-300"
              : "border-red-500/20 bg-red-950/30 text-red-300"
          }`}>
            {statusMsg.text}
          </div>
        )}

        {/* Navigation Tabs (hidden during print) */}
        <div className="mt-6 flex border-b border-white/10 pb-px print:hidden">
          <nav className="flex space-x-6" aria-label="Tabs">
            {[
              { id: "pos", name: "🍽️ Dining Tables POS", badge: tables.filter(t => t.status !== "Empty").length },
              { id: "menu", name: "📜 Menu Customizer", badge: menuItems.length },
              { id: "settings", name: "⚙️ Print & UPI Settings", badge: null }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`relative py-4 text-sm font-semibold transition border-b-2 ${
                  activeTab === tab.id
                    ? "border-violet-500 text-white"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <span className="flex items-center gap-2">
                  {tab.name}
                  {tab.badge !== null && (
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-slate-300">
                      {tab.badge}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </nav>
        </div>

        {/* --- MAIN TAB SECTIONS --- */}
        <main className="mt-8 print:mt-0">
          
          {/* TAB 1: dining tables POS */}
          {activeTab === "pos" && (
            <div className="grid gap-8 lg:grid-cols-12 print:hidden">
              
              {/* LEFT Column: 10 dining tables Grid */}
              <div className="lg:col-span-4 flex flex-col gap-6">
                <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl">
                  <h2 className="text-lg font-bold text-white mb-4">Dining Tables</h2>
                  <p className="text-xs text-slate-400 mb-6">Select one of the 10 hotel tables below to manage active food/drink orders.</p>
                  
                  <div className="grid grid-cols-2 gap-3">
                    {tables.map((table) => {
                      const isSelected = selectedTableId === table.id;
                      const activeTotal = getTableSubtotal(table.orders);
                      
                      let statusBg = "border-white/5 bg-white/5 hover:border-white/10";
                      let statusText = "text-slate-400";
                      let badgeBg = "bg-slate-800 text-slate-300";

                      if (table.status === "Ordering") {
                        statusBg = "border-amber-500/20 bg-amber-600/10 hover:bg-amber-600/15";
                        statusText = "text-amber-400";
                        badgeBg = "bg-amber-950 border border-amber-500/20 text-amber-300";
                      } else if (table.status === "Bill Ready") {
                        statusBg = "border-emerald-500/30 bg-emerald-600/10 hover:bg-emerald-600/15";
                        statusText = "text-emerald-400";
                        badgeBg = "bg-emerald-950 border border-emerald-500/20 text-emerald-300";
                      }

                      if (isSelected) {
                        statusBg = "border-violet-500 bg-violet-600/25";
                      }

                      return (
                        <div
                          key={table.id}
                          onClick={() => setSelectedTableId(table.id)}
                          className={`cursor-pointer rounded-2xl border p-4 transition-all flex flex-col justify-between min-h-[110px] ${statusBg}`}
                        >
                          <div className="flex justify-between items-start">
                            <span className="font-extrabold text-white text-base">Table {table.id}</span>
                            <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded ${badgeBg}`}>
                              {table.status}
                            </span>
                          </div>
                          
                          <div className="mt-4 flex justify-between items-end">
                            <span className="text-[10px] text-slate-400">{table.orders.length} items</span>
                            {activeTotal > 0 && (
                              <span className="text-sm font-bold text-white">${activeTotal}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* MIDDLE & RIGHT Columns: Selected Table Order Console */}
              <div className="lg:col-span-8 flex flex-col gap-6">
                {activeTable ? (
                  <div className="grid gap-6 md:grid-cols-12">
                    
                    {/* Order Details list */}
                    <div className="md:col-span-6 flex flex-col gap-6">
                      <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl flex flex-col h-full justify-between">
                        <div>
                          <div className="flex justify-between items-start border-b border-white/5 pb-4 mb-4">
                            <div>
                              <h2 className="text-xl font-black text-white">Table {activeTable.id} Orders</h2>
                              <p className="text-xs text-slate-400 mt-1">Manage active menu items ordered.</p>
                            </div>
                            <button
                              onClick={() => handleClearActiveTable(activeTable.id)}
                              className="text-xs bg-red-600/20 border border-red-500/30 text-red-300 hover:bg-red-600/35 px-3 py-1 rounded-xl transition"
                            >
                              Clear Table
                            </button>
                          </div>

                          {/* Table status switcher */}
                          <div className="flex items-center gap-2 mb-4 bg-white/5 border border-white/10 rounded-2xl p-2.5 text-xs">
                            <span className="text-slate-400 font-semibold">Table Status:</span>
                            {(["Empty", "Ordering", "Bill Ready"] as HotelTable["status"][]).map((st) => (
                              <button
                                key={st}
                                onClick={() => handleTransitionTableStatus(st)}
                                className={`rounded px-2.5 py-1 font-bold transition uppercase text-[10px] ${
                                  activeTable.status === st
                                    ? st === "Empty" ? "bg-slate-700 text-white" : st === "Ordering" ? "bg-amber-600 text-white" : "bg-emerald-600 text-white"
                                    : "bg-white/5 text-slate-400 hover:bg-white/10"
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>

                          {/* Active Items */}
                          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                            {activeTable.orders.map((order) => (
                              <div
                                key={order.menuItemId}
                                className="flex justify-between items-center rounded-xl border border-white/5 bg-white/5 p-3 text-xs"
                              >
                                <div className="flex-1 min-w-0 pr-2">
                                  <p className="font-bold text-white truncate">{order.name}</p>
                                  <p className="text-[10px] text-slate-400 mt-0.5">${order.price} each</p>
                                </div>
                                
                                <div className="flex items-center gap-3">
                                  <div className="flex items-center bg-slate-950 border border-white/10 rounded-lg">
                                    <button
                                      onClick={() => handleUpdateItemQuantity(order.menuItemId, -1)}
                                      className="px-2 py-1 text-slate-400 hover:text-white hover:bg-white/5 transition font-bold"
                                    >
                                      -
                                    </button>
                                    <span className="px-2 font-mono font-bold text-white text-xs">{order.quantity}</span>
                                    <button
                                      onClick={() => handleUpdateItemQuantity(order.menuItemId, 1)}
                                      className="px-2 py-1 text-slate-400 hover:text-white hover:bg-white/5 transition font-bold"
                                    >
                                      +
                                    </button>
                                  </div>
                                  <span className="font-extrabold text-white text-sm w-12 text-right">
                                    ${order.price * order.quantity}
                                  </span>
                                  <button
                                    onClick={() => handleRemoveOrderItem(order.menuItemId)}
                                    className="text-red-400 hover:text-red-300 font-bold ml-1"
                                    title="Delete item"
                                  >
                                    🗑️
                                  </button>
                                </div>
                              </div>
                            ))}
                            {activeTable.orders.length === 0 && (
                              <p className="text-xs text-slate-500 text-center py-12 border border-dashed border-white/10 rounded-2xl">
                                Table is empty. Tap items from the menu on the right to append them to the order.
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Order Summary & Bill Generation action */}
                        <div className="border-t border-white/10 pt-4 mt-6">
                          <div className="flex justify-between items-center text-sm font-bold text-white mb-4">
                            <span>Subtotal</span>
                            <span className="text-lg text-violet-400">${getTableSubtotal(activeTable.orders)}</span>
                          </div>
                          {activeTable.orders.length > 0 && (
                            <button
                              onClick={() => {
                                handleTransitionTableStatus("Bill Ready");
                                setPrintBillTable(activeTable);
                              }}
                              className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-500 font-extrabold text-white py-3 transition text-sm flex items-center justify-center gap-2 shadow-[0_4px_25px_rgba(16,185,129,0.3)]"
                            >
                              🖨️ Generate Bill & Print
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Menu Selector panel */}
                    <div className="md:col-span-6">
                      <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl flex flex-col h-full">
                        <h2 className="text-lg font-bold text-white mb-2">Append Menu Items</h2>
                        
                        {/* Search menu */}
                        <div className="mb-4">
                          <input
                            type="text"
                            placeholder="Search dishes (e.g. Biryani)..."
                            value={searchMenuQuery}
                            onChange={(e) => setSearchMenuQuery(e.target.value)}
                            className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-2 text-xs text-white focus:outline-none focus:border-violet-500"
                          />
                        </div>

                        {/* Category filter pills */}
                        <div className="flex flex-wrap gap-1.5 mb-4">
                          {categories.map((cat) => (
                            <button
                              key={cat}
                              onClick={() => setSelectedMenuCategory(cat)}
                              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase transition ${
                                selectedMenuCategory === cat
                                  ? "bg-violet-600 text-white"
                                  : "bg-white/5 text-slate-400 hover:bg-white/10"
                              }`}
                            >
                              {cat}
                            </button>
                          ))}
                        </div>

                        {/* Customizable Menu Grid */}
                        <div className="grid gap-2 max-h-[380px] overflow-y-auto pr-1">
                          {filteredMenuItems.map((item) => (
                            <div
                              key={item.id}
                              onClick={() => handleAddOrderItem(item)}
                              className="cursor-pointer flex justify-between items-center rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 p-3 transition"
                            >
                              <div>
                                <span className="text-xs font-bold text-white block">{item.name}</span>
                                <span className="text-[9px] uppercase font-bold text-slate-400 mt-0.5 bg-slate-950 px-2 py-0.5 rounded w-fit block">
                                  {item.category}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-sm text-sky-400">${item.price}</span>
                                <span className="text-xs text-violet-400 bg-violet-950/50 border border-violet-500/25 px-2 py-0.5 rounded-lg">
                                  + Add
                                </span>
                              </div>
                            </div>
                          ))}
                          {filteredMenuItems.length === 0 && (
                            <p className="text-xs text-slate-500 text-center py-12">No menu items found. Go to "Menu Customizer" tab to append new ones!</p>
                          )}
                        </div>
                      </div>
                    </div>

                  </div>
                ) : (
                  <div className="h-[450px] rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl flex flex-col items-center justify-center text-center">
                    <span className="text-4xl font-emoji">🍽️</span>
                    <h3 className="font-bold text-white mt-4">Billing Terminal Idle</h3>
                    <p className="text-slate-400 text-xs mt-1 max-w-xs">
                      Choose an active stay table (1 to 10) on the left panel to begin order punching, modify totals, or print the guest receipt.
                    </p>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 2: menu customizer */}
          {activeTab === "menu" && (
            <div className="grid gap-8 lg:grid-cols-12 print:hidden">
              
              {/* LEFT Column: Menu customizer add/edit form */}
              <div className="lg:col-span-4">
                <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl">
                  <h2 className="text-lg font-bold text-white mb-2">
                    {editingMenuItemId ? "✏️ Edit Menu Item" : "➕ Append Menu Item"}
                  </h2>
                  <p className="text-xs text-slate-400 mb-6">Create dishes or edit active items with prices for your hotel guests.</p>

                  <form onSubmit={handleMenuFormSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                        Dish / Drink Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Masala Dosa, Cold Coffee"
                        value={menuFormName}
                        onChange={(e) => setMenuFormName(e.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                          Price ($)
                        </label>
                        <input
                          type="number"
                          value={menuFormPrice}
                          onChange={(e) => setMenuFormPrice(Number(e.target.value))}
                          className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                          Category
                        </label>
                        <select
                          value={menuFormCategory}
                          onChange={(e) => setMenuFormCategory(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                        >
                          <option value="Starters">Starters</option>
                          <option value="Main Course">Main Course</option>
                          <option value="Breads">Breads</option>
                          <option value="Drinks">Drinks</option>
                          <option value="Desserts">Desserts</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2">
                      <button
                        type="submit"
                        disabled={isPending}
                        className="flex-1 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2.5 text-xs font-bold text-white transition disabled:opacity-50"
                      >
                        {editingMenuItemId ? "Save updates" : "Add menu item"}
                      </button>
                      
                      {editingMenuItemId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMenuItemId(null);
                            setMenuFormName("");
                            setMenuFormPrice(100);
                          }}
                          className="rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 px-4 py-2.5 text-xs text-white transition"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              </div>

              {/* RIGHT Column: Active menu directory */}
              <div className="lg:col-span-8">
                <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl">
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <h2 className="text-lg font-bold text-white">Active customizable menu</h2>
                      <p className="text-xs text-slate-400 mt-1">Directly govern dish availability, categories, and charges.</p>
                    </div>
                    <span className="text-xs bg-white/10 px-3 py-1 rounded-full text-slate-300 font-semibold">
                      {menuItems.length} Dishes
                    </span>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2 max-h-[500px] overflow-y-auto pr-1">
                    {menuItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between items-center rounded-2xl border border-white/5 bg-white/5 p-4 text-xs hover:border-white/10 transition"
                      >
                        <div>
                          <p className="font-extrabold text-sm text-white">{item.name}</p>
                          <span className="inline-block rounded bg-white/10 px-2 py-0.5 text-[9px] uppercase font-bold text-slate-300 mt-1">
                            {item.category}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-4">
                          <span className="font-black text-base text-sky-400">${item.price}</span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleEditMenuItem(item)}
                              className="rounded bg-white/5 hover:bg-white/10 border border-white/10 px-2 py-1 text-[10px] font-bold text-slate-300 transition"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteMenuItem(item.id)}
                              className="rounded bg-red-600/20 hover:bg-red-600/35 border border-red-500/20 px-2 py-1 text-[10px] font-bold text-red-300 transition"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 3: customizer / print settings */}
          {activeTab === "settings" && (
            <div className="max-w-2xl mx-auto print:hidden">
              <div className="rounded-3xl border border-white/10 bg-slate-900/40 p-6 backdrop-blur-xl">
                <h2 className="text-lg font-bold text-white mb-2">⚙️ POS Bill & UPI QR Settings</h2>
                <p className="text-xs text-slate-400 mb-6">Customize the printed receipt header, taxes, and the payment UPI target mapping.</p>

                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Hotel / Company Name
                    </label>
                    <input
                      type="text"
                      value={settingsCompanyName}
                      onChange={(e) => setSettingsCompanyName(e.target.value)}
                      placeholder="e.g. Royal Taj Hotel"
                      className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Billing Address / Location
                    </label>
                    <input
                      type="text"
                      value={settingsAddress}
                      onChange={(e) => setSettingsAddress(e.target.value)}
                      placeholder="e.g. Brigade Road, MG Road, Bangalore"
                      className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                        Contact Phone #
                      </label>
                      <input
                        type="text"
                        value={settingsPhone}
                        onChange={(e) => setSettingsPhone(e.target.value)}
                        placeholder="e.g. +91 99000 12345"
                        className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                        Payment UPI ID (scan to pay target)
                      </label>
                      <input
                        type="text"
                        value={settingsUpiId}
                        onChange={(e) => setSettingsUpiId(e.target.value)}
                        placeholder="e.g. sachin@ybl, merchant@okhdfc"
                        className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                        CGST Rate (%)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={settingsCgst}
                        onChange={(e) => setSettingsCgst(Number(e.target.value))}
                        className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                        SGST Rate (%)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={settingsSgst}
                        onChange={(e) => setSettingsSgst(Number(e.target.value))}
                        className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Printed Receipt Footer Greeting
                    </label>
                    <textarea
                      rows={3}
                      value={settingsFooter}
                      onChange={(e) => setSettingsFooter(e.target.value)}
                      placeholder="e.g. Thank you for dining! Please rate us on Google."
                      className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white focus:outline-none focus:border-violet-500"
                    />
                  </div>

                  {/* Company Logo Upload */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Company Logo (PNG — appears on printed receipt)
                    </label>
                    <div className="flex items-start gap-4">
                      {/* Preview */}
                      <div className="flex-shrink-0 h-20 w-20 rounded-xl border border-white/10 bg-slate-950 flex items-center justify-center overflow-hidden">
                        {companyLogo ? (
                          <img src={companyLogo} alt="Company logo" className="h-full w-full object-contain p-1" />
                        ) : (
                          <span className="text-2xl opacity-30">🏨</span>
                        )}
                      </div>

                      <div className="flex-1 flex flex-col gap-2">
                        <label
                          htmlFor="logo-upload"
                          className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-dashed border-violet-500/40 bg-violet-600/10 hover:bg-violet-600/20 px-4 py-2.5 text-xs font-bold text-violet-300 transition"
                        >
                          📁 Upload PNG Logo
                          <input
                            id="logo-upload"
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = (ev) => {
                                const dataUrl = ev.target?.result as string;
                                setCompanyLogo(dataUrl);
                                localStorage.setItem("pos_company_logo", dataUrl);
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                        </label>

                        {companyLogo && (
                          <button
                            type="button"
                            onClick={() => {
                              setCompanyLogo(null);
                              localStorage.removeItem("pos_company_logo");
                            }}
                            className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition"
                          >
                            🗑️ Remove logo
                          </button>
                        )}

                        <p className="text-[10px] text-slate-500">
                          PNG / JPG · Max 2 MB · Stored locally in browser
                        </p>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isPending}
                    className="w-full rounded-xl bg-violet-600 hover:bg-violet-500 font-extrabold text-white py-3 transition text-sm disabled:opacity-50"
                  >
                    Save settings & update layout
                  </button>
                </form>
              </div>
            </div>
          )}

        </main>

      </div>

      {/* --- PREVIEW BILL MODAL & RECEIPT OVERLAY --- */}
      {printBillTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm print:relative print:z-0 print:bg-white print:p-0">
          
          <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-slate-900 p-6 shadow-2xl flex flex-col justify-between max-h-[90vh] print:border-none print:shadow-none print:bg-white print:p-0 print:max-h-full">
            
            {/* Modal Controls (hidden during print) */}
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-white/10 print:hidden">
              <span className="text-sm font-black text-white">🖨️ POS Thermal Print Preview</span>
              <button
                onClick={() => setPrintBillTable(null)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Close (Esc)
              </button>
            </div>

            {/* RECEIPT RENDER BOX (only this prints in clean thermal layout!) */}
            <div 
              id="pos-thermal-receipt" 
              className="bg-white text-black p-5 font-mono text-[12px] leading-relaxed rounded-2xl overflow-y-auto max-h-[50vh] print:p-0 print:overflow-visible print:max-h-full"
            >
              {/* Header */}
              <div className="text-center pb-4 border-b border-dashed border-slate-300">
                {companyLogo && (
                  <img
                    src={companyLogo}
                    alt="Company logo"
                    className="h-14 w-auto object-contain mx-auto mb-2"
                  />
                )}
                <h3 className="text-lg font-black uppercase tracking-tight leading-tight">{settings.companyName}</h3>
                <p className="text-[10px] text-slate-600 mt-1">{settings.address}</p>
                <p className="text-[10px] text-slate-600 mt-0.5">Ph: {settings.phone}</p>
              </div>

              {/* Details bar */}
              <div className="py-3 border-b border-dashed border-slate-300 space-y-0.5 text-[10px]">
                <div className="flex justify-between">
                  <span>TABLE NO: {printBillTable.id}</span>
                  <span>DATE: {new Date().toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>BILL ID: #POS-{printBillTable.id}-{Math.floor(1000 + Math.random() * 9000)}</span>
                  <span>TIME: {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full my-3 text-[11px] border-b border-dashed border-slate-300">
                <thead>
                  <tr className="border-b border-slate-200 text-left font-bold">
                    <th className="pb-1 w-1/2">ITEM NAME</th>
                    <th className="pb-1 text-center">QTY</th>
                    <th className="pb-1 text-right">PRICE</th>
                    <th className="pb-1 text-right">TOTAL</th>
                  </tr>
                </thead>
                <tbody>
                  {printBillTable.orders.map((item) => (
                    <tr key={item.menuItemId} className="border-b border-slate-50">
                      <td className="py-1 uppercase font-semibold">{item.name}</td>
                      <td className="py-1 text-center font-bold">{item.quantity}</td>
                      <td className="py-1 text-right">${item.price}</td>
                      <td className="py-1 text-right">${item.price * item.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Financial Calculations Sheet */}
              <div className="space-y-1 text-right text-[11px] border-b border-dashed border-slate-300 pb-3">
                <div className="flex justify-between">
                  <span>SUBTOTAL:</span>
                  <span>${getTableFinancials(printBillTable).subtotal.toFixed(2)}</span>
                </div>
                {settings.cgst > 0 && (
                  <div className="flex justify-between text-slate-700">
                    <span>CGST ({settings.cgst}%):</span>
                    <span>${getTableFinancials(printBillTable).cgstAmount.toFixed(2)}</span>
                  </div>
                )}
                {settings.sgst > 0 && (
                  <div className="flex justify-between text-slate-700">
                    <span>SGST ({settings.sgst}%):</span>
                    <span>${getTableFinancials(printBillTable).sgstAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs font-black text-black border-t border-slate-200 pt-1 mt-1">
                  <span>NET AMOUNT:</span>
                  <span>${getTableFinancials(printBillTable).grandTotal.toFixed(2)}</span>
                </div>
              </div>

              {/* QR Code Scan To Pay UPI (GPay, PhonePe, Paytm) */}
              <div className="flex flex-col items-center justify-center text-center py-4 border-b border-dashed border-slate-300">
                <p className="text-[9px] font-black uppercase text-slate-700 mb-2 tracking-wider">Scan QR code to pay using GPay / PhonePe</p>
                <img
                  src={getTableFinancials(printBillTable).qrCodeUrl}
                  alt="UPI Payment QR Code"
                  className="h-32 w-32 border border-slate-200 p-1 bg-white rounded"
                />
                <p className="text-[8px] font-mono text-slate-500 mt-2">UPI ID: {settings.upiId}</p>
                <p className="text-[8px] font-mono text-slate-500 mt-0.5">Amount: ${getTableFinancials(printBillTable).grandTotal.toFixed(2)}</p>
              </div>

              {/* Footer Greetings */}
              <div className="text-center pt-3 text-[10px] text-slate-600">
                <p className="italic">{settings.footer || "Thank you for dining with us! Visit again."}</p>
                <p className="text-[8px] uppercase tracking-widest text-slate-400 font-bold mt-2">Powered by Hotel Bill Studio</p>
              </div>

            </div>

            {/* Print & Control Buttons (hidden during print) */}
            <div className="mt-6 flex flex-col gap-2 print:hidden">
              <button
                onClick={() => {
                  window.print();
                }}
                className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-500 font-bold text-white py-3 transition text-xs flex items-center justify-center gap-2 shadow-[0_4px_15px_rgba(16,185,129,0.3)]"
              >
                🖨️ Open System Print Dialog
              </button>
              
              <button
                onClick={() => {
                  if (confirm("Would you like to settle the bill and clear the table orders?")) {
                    // Save settled bill record before clearing
                    const { subtotal, cgstAmount, sgstAmount, grandTotal } = getTableFinancials(printBillTable);
                    saveSettledBill({
                      id: `BILL-${printBillTable.id}-${Date.now()}`,
                      tableId: printBillTable.id,
                      orders: printBillTable.orders,
                      subtotal,
                      cgst: cgstAmount,
                      sgst: sgstAmount,
                      grandTotal,
                      settledAt: new Date().toISOString(),
                    });
                    clearTable(printBillTable.id);
                    setTables((prev) =>
                      prev.map((t) => (t.id === printBillTable.id ? { ...t, status: "Empty", orders: [] } : t))
                    );
                    setPrintBillTable(null);
                    showFeedback("success", `Table ${printBillTable.id} has been settled and cleared.`);
                  } else {
                    setPrintBillTable(null);
                  }
                }}
                className="w-full rounded-2xl bg-slate-800 border border-white/10 hover:bg-slate-700 font-bold text-white py-3 transition text-xs"
              >
                Done / Settle & Clear Table
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Direct Injection of Custom POS Thermal Print CSS styles */}
      <style jsx global>{`
        @media print {
          /* Hide everything except the receipt overlay content */
          body * {
            visibility: hidden;
            background: white !important;
            color: black !important;
          }
          #pos-thermal-receipt, #pos-thermal-receipt * {
            visibility: visible;
          }
          #pos-thermal-receipt {
            position: absolute;
            left: 0;
            top: 0;
            width: 80mm !important; /* Standard POS Printer roll size */
            margin: 0;
            padding: 0;
            border: none !important;
            box-shadow: none !important;
          }
          /* Prevent page cutoffs */
          html, body {
            width: 80mm !important;
            height: auto;
            overflow: visible;
            margin: 0;
            padding: 0;
          }
          @page {
            size: 80mm auto;
            margin: 0;
          }
        }
      `}</style>

    </div>
  );
}
