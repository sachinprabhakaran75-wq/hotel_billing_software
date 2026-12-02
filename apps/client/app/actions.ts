"use server";

import { getAdminDb } from "@repo/firebase/admin";
import { requireSessionRole } from "../lib/auth";

export type MenuItem = {
  id: string;
  name: string;
  price: number;
  category: string;
};

export type OrderItem = {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
};

export type HotelTable = {
  id: number; // 1 to 10
  status: "Empty" | "Ordering" | "Bill Ready";
  orders: OrderItem[];
};

export type RestaurantSettings = {
  companyName: string;
  address: string;
  phone: string;
  upiId: string;
  cgst: number; // e.g. 2.5 (%)
  sgst: number; // e.g. 2.5 (%)
  footer: string;
};

export type SettledBill = {
  id: string;
  tableId: number;
  orders: OrderItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  grandTotal: number;
  settledAt: string;
};

const VALID_STATUSES: readonly HotelTable["status"][] = [
  "Empty",
  "Ordering",
  "Bill Ready",
];

function assertSafeDocId(id: string): string {
  if (!id || typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(id)) {
    throw new Error("Invalid identifier.");
  }
  return id;
}

function assertValidTableId(tableId: number): number {
  if (!Number.isInteger(tableId) || tableId < 1 || tableId > 50) {
    throw new Error("Invalid table identifier.");
  }
  return tableId;
}

function sanitizeOrders(orders: OrderItem[]): OrderItem[] {
  if (!Array.isArray(orders)) throw new Error("Invalid orders payload.");
  return orders.map((o) => {
    if (
      !o ||
      typeof o.name !== "string" ||
      !Number.isFinite(o.price) ||
      o.price < 0 ||
      !Number.isInteger(o.quantity) ||
      o.quantity < 1 ||
      o.quantity > 500
    ) {
      throw new Error("Invalid order item.");
    }
    return {
      menuItemId: assertSafeDocId(o.menuItemId),
      name: o.name.trim().slice(0, 120),
      price: Number(o.price),
      quantity: o.quantity,
    };
  });
}

// --- In-Memory Local Simulation Data ---
let simulatedMenu: MenuItem[] = [
  { id: "m1", name: "Special Chicken Biryani", price: 280, category: "Main Course" },
  { id: "m2", name: "Paneer Butter Masala", price: 210, category: "Main Course" },
  { id: "m3", name: "Butter Roti", price: 30, category: "Breads" },
  { id: "m4", name: "Garlic Naan", price: 60, category: "Breads" },
  { id: "m5", name: "Crispy Chilli Baby Corn", price: 170, category: "Starters" },
  { id: "m6", name: "Chicken Tikka Kebab", price: 240, category: "Starters" },
  { id: "m7", name: "Fresh Masala Lime Soda", price: 80, category: "Drinks" },
  { id: "m8", name: "Masala Chai", price: 20, category: "Drinks" },
  { id: "m9", name: "Gulab Jamun with Ice Cream", price: 120, category: "Desserts" },
  { id: "m10", name: "Double Chocolate Brownie", price: 150, category: "Desserts" },
];

const simulatedTables: HotelTable[] = Array.from({ length: 10 }, (_, i) => ({
  id: i + 1,
  status: "Empty",
  orders: [],
}));

let simulatedSettings: RestaurantSettings = {
  companyName: "Royal Taj Hotel & Cafe",
  address: "Premium Plaza, Ground Floor, MG Road, Bangalore",
  phone: "+91 00000 00000",
  upiId: "merchant@upi",
  cgst: 2.5,
  sgst: 2.5,
  footer: "Thank you for dining with us! Please scan the QR to pay online.",
};

// --- Menu Actions ---
export async function getMenuItems(): Promise<MenuItem[]> {
  await requireSessionRole(["pos", "admin"]);
  try {
    const db = getAdminDb();
    const snapshot = await db.collection("menu_items").get();
    if (snapshot.empty) {
      for (const item of simulatedMenu) {
        await db.collection("menu_items").doc(item.id).set(item);
      }
      return simulatedMenu;
    }
    return snapshot.docs.map((doc) => doc.data() as MenuItem);
  } catch {
    return simulatedMenu;
  }
}

export async function addMenuItem(item: Omit<MenuItem, "id">): Promise<MenuItem> {
  await requireSessionRole(["pos", "admin"]);
  if (
    !item ||
    typeof item.name !== "string" ||
    !item.name.trim() ||
    typeof item.category !== "string" ||
    !item.category.trim() ||
    !Number.isFinite(item.price) ||
    item.price < 0
  ) {
    throw new Error("Invalid menu item payload.");
  }
  const newItem: MenuItem = {
    name: item.name.trim().slice(0, 120),
    category: item.category.trim().slice(0, 60),
    price: Number(item.price),
    id: `m-${Math.floor(1000 + Math.random() * 9000)}`,
  };
  try {
    const db = getAdminDb();
    await db.collection("menu_items").doc(newItem.id).set(newItem);
    simulatedMenu.push(newItem);
    return newItem;
  } catch {
    simulatedMenu.push(newItem);
    return newItem;
  }
}

export async function deleteMenuItem(id: string): Promise<boolean> {
  await requireSessionRole(["pos", "admin"]);
  const safeId = assertSafeDocId(id);
  try {
    const db = getAdminDb();
    await db.collection("menu_items").doc(safeId).delete();
    simulatedMenu = simulatedMenu.filter((m) => m.id !== safeId);
    return true;
  } catch {
    simulatedMenu = simulatedMenu.filter((m) => m.id !== safeId);
    return true;
  }
}

export async function updateMenuItem(updated: MenuItem): Promise<MenuItem> {
  await requireSessionRole(["pos", "admin"]);
  const safeId = assertSafeDocId(updated.id);
  if (
    typeof updated.name !== "string" ||
    !updated.name.trim() ||
    typeof updated.category !== "string" ||
    !updated.category.trim() ||
    !Number.isFinite(updated.price) ||
    updated.price < 0
  ) {
    throw new Error("Invalid menu item payload.");
  }
  const sanitized: MenuItem = {
    id: safeId,
    name: updated.name.trim().slice(0, 120),
    category: updated.category.trim().slice(0, 60),
    price: Number(updated.price),
  };
  try {
    const db = getAdminDb();
    await db.collection("menu_items").doc(safeId).set(sanitized);
    const idx = simulatedMenu.findIndex((m) => m.id === safeId);
    if (idx !== -1) simulatedMenu[idx] = sanitized;
    return sanitized;
  } catch {
    const idx = simulatedMenu.findIndex((m) => m.id === safeId);
    if (idx !== -1) simulatedMenu[idx] = sanitized;
    return sanitized;
  }
}

// --- Table Actions ---
export async function getTables(): Promise<HotelTable[]> {
  await requireSessionRole(["pos", "admin"]);
  try {
    const db = getAdminDb();
    const snapshot = await db.collection("hotel_tables").orderBy("id", "asc").get();
    if (snapshot.empty) {
      for (const t of simulatedTables) {
        await db.collection("hotel_tables").doc(`table-${t.id}`).set(t);
      }
      return simulatedTables;
    }
    return snapshot.docs.map((doc) => doc.data() as HotelTable);
  } catch {
    return simulatedTables;
  }
}

export async function updateTableOrder(
  tableId: number,
  orders: OrderItem[],
  status: HotelTable["status"],
): Promise<HotelTable> {
  await requireSessionRole(["pos", "admin"]);
  const safeTableId = assertValidTableId(tableId);
  if (!VALID_STATUSES.includes(status)) {
    throw new Error("Invalid table status.");
  }
  const updatedTable: HotelTable = {
    id: safeTableId,
    status,
    orders: sanitizeOrders(orders),
  };
  try {
    const db = getAdminDb();
    await db.collection("hotel_tables").doc(`table-${safeTableId}`).set(updatedTable);
    const idx = simulatedTables.findIndex((t) => t.id === safeTableId);
    if (idx !== -1) simulatedTables[idx] = updatedTable;
    return updatedTable;
  } catch {
    const idx = simulatedTables.findIndex((t) => t.id === safeTableId);
    if (idx !== -1) simulatedTables[idx] = updatedTable;
    return updatedTable;
  }
}

export async function clearTable(tableId: number): Promise<HotelTable> {
  await requireSessionRole(["pos", "admin"]);
  const safeTableId = assertValidTableId(tableId);
  const cleared: HotelTable = {
    id: safeTableId,
    status: "Empty",
    orders: [],
  };
  try {
    const db = getAdminDb();
    await db.collection("hotel_tables").doc(`table-${safeTableId}`).set(cleared);
    const idx = simulatedTables.findIndex((t) => t.id === safeTableId);
    if (idx !== -1) simulatedTables[idx] = cleared;
    return cleared;
  } catch {
    const idx = simulatedTables.findIndex((t) => t.id === safeTableId);
    if (idx !== -1) simulatedTables[idx] = cleared;
    return cleared;
  }
}

// --- Settings Actions ---
export async function getRestaurantSettings(): Promise<RestaurantSettings> {
  await requireSessionRole(["pos", "admin"]);
  try {
    const db = getAdminDb();
    const doc = await db.collection("settings").doc("restaurant_settings").get();
    if (!doc.exists) {
      await db.collection("settings").doc("restaurant_settings").set(simulatedSettings);
      return simulatedSettings;
    }
    return doc.data() as RestaurantSettings;
  } catch {
    return simulatedSettings;
  }
}

export async function updateRestaurantSettings(
  settings: RestaurantSettings,
): Promise<RestaurantSettings> {
  await requireSessionRole(["pos", "admin"]);
  if (
    !settings ||
    typeof settings.companyName !== "string" ||
    !settings.companyName.trim() ||
    !Number.isFinite(settings.cgst) ||
    settings.cgst < 0 ||
    settings.cgst > 50 ||
    !Number.isFinite(settings.sgst) ||
    settings.sgst < 0 ||
    settings.sgst > 50
  ) {
    throw new Error("Invalid restaurant settings payload.");
  }
  const sanitized: RestaurantSettings = {
    companyName: settings.companyName.trim().slice(0, 120),
    address: String(settings.address || "").trim().slice(0, 250),
    phone: String(settings.phone || "").trim().slice(0, 32),
    upiId: String(settings.upiId || "").trim().slice(0, 80),
    cgst: Number(settings.cgst),
    sgst: Number(settings.sgst),
    footer: String(settings.footer || "").trim().slice(0, 250),
  };
  try {
    const db = getAdminDb();
    await db.collection("settings").doc("restaurant_settings").set(sanitized);
    simulatedSettings = sanitized;
    return sanitized;
  } catch {
    simulatedSettings = sanitized;
    return sanitized;
  }
}

// --- Settled Bills ---
export async function saveSettledBill(bill: SettledBill): Promise<void> {
  await requireSessionRole(["pos", "admin"]);
  const safeId = assertSafeDocId(bill.id);
  const safeTableId = assertValidTableId(bill.tableId);
  const sanitizedOrders = sanitizeOrders(bill.orders);
  const subtotal = sanitizedOrders.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  const settings = await getRestaurantSettings();
  const cgst = Number(((subtotal * settings.cgst) / 100).toFixed(2));
  const sgst = Number(((subtotal * settings.sgst) / 100).toFixed(2));
  const grandTotal = Number((subtotal + cgst + sgst).toFixed(2));

  try {
    const db = getAdminDb();
    await db.collection("settled_bills").doc(safeId).set({
      id: safeId,
      tableId: safeTableId,
      orders: sanitizedOrders,
      subtotal,
      cgst,
      sgst,
      grandTotal,
      settledAt: new Date().toISOString(),
    });
  } catch {
    // Do not block UI if Firestore write fails
  }
}

export async function getSettledBills(): Promise<SettledBill[]> {
  await requireSessionRole(["pos", "admin"]);
  try {
    const db = getAdminDb();
    const snapshot = await db
      .collection("settled_bills")
      .orderBy("settledAt", "desc")
      .limit(100)
      .get();
    return snapshot.docs.map((doc) => doc.data() as SettledBill);
  } catch {
    return [];
  }
}

// --- Diagnostic Connection Test ---
export async function verifyDiagnosticStatus(): Promise<{
  success: boolean;
  projectId?: string;
  source: "firestore" | "local_simulation";
  error?: string;
}> {
  await requireSessionRole(["pos", "admin"]);
  try {
    const db = getAdminDb();
    if (!db) {
      return { success: false, source: "local_simulation", error: "Firebase DB not configured." };
    }
    await db.collection("settings").limit(1).get();
    return {
      success: true,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "configured",
      source: "firestore",
    };
  } catch {
    return {
      success: false,
      source: "local_simulation",
      error: "Running safely in simulated mode.",
    };
  }
}
