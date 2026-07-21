"use server";

import { getAdminDb } from "@repo/firebase/admin";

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
  id: string;          // unique bill ID e.g. "BILL-4-1716900000000"
  tableId: number;
  orders: OrderItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  grandTotal: number;
  settledAt: string;   // ISO timestamp
};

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

let simulatedTables: HotelTable[] = Array.from({ length: 10 }, (_, i) => ({
  id: i + 1,
  status: "Empty",
  orders: [],
}));

let simulatedSettings: RestaurantSettings = {
  companyName: "Royal Taj Hotel & Cafe",
  address: "Premium Plaza, Ground Floor, MG Road, Bangalore",
  phone: "+91 98765 43210",
  upiId: "sachin@ybl",
  cgst: 2.5,
  sgst: 2.5,
  footer: "Thank you for dining with us! Please scan the QR to pay online.",
};

// --- Firebase vs Local Simulation Helpers ---
async function isFirebaseConnected(): Promise<boolean> {
  try {
    const db = getAdminDb();
    if (!db) return false;
    // Fast test read
    await db.collection("settings").limit(1).get();
    return true;
  } catch (e) {
    return false;
  }
}

// --- Menu Actions ---
export async function getMenuItems(): Promise<MenuItem[]> {
  try {
    const db = getAdminDb();
    const snapshot = await db.collection("menu_items").get();
    if (snapshot.empty) {
      // Initialize firestore with seed menu
      for (const item of simulatedMenu) {
        await db.collection("menu_items").doc(item.id).set(item);
      }
      return simulatedMenu;
    }
    return snapshot.docs.map((doc) => doc.data() as MenuItem);
  } catch (e) {
    return simulatedMenu;
  }
}

export async function addMenuItem(item: Omit<MenuItem, "id">): Promise<MenuItem> {
  const newItem: MenuItem = {
    ...item,
    id: `m-${Math.floor(1000 + Math.random() * 9000)}`,
  };
  try {
    const db = getAdminDb();
    await db.collection("menu_items").doc(newItem.id).set(newItem);
    simulatedMenu.push(newItem); // Keep local in sync
    return newItem;
  } catch (e) {
    simulatedMenu.push(newItem);
    return newItem;
  }
}

export async function deleteMenuItem(id: string): Promise<boolean> {
  try {
    const db = getAdminDb();
    await db.collection("menu_items").doc(id).delete();
    simulatedMenu = simulatedMenu.filter((m) => m.id !== id);
    return true;
  } catch (e) {
    simulatedMenu = simulatedMenu.filter((m) => m.id !== id);
    return true;
  }
}

export async function updateMenuItem(updated: MenuItem): Promise<MenuItem> {
  try {
    const db = getAdminDb();
    await db.collection("menu_items").doc(updated.id).set(updated);
    const idx = simulatedMenu.findIndex((m) => m.id === updated.id);
    if (idx !== -1) simulatedMenu[idx] = updated;
    return updated;
  } catch (e) {
    const idx = simulatedMenu.findIndex((m) => m.id === updated.id);
    if (idx !== -1) simulatedMenu[idx] = updated;
    return updated;
  }
}

// --- Table Actions ---
export async function getTables(): Promise<HotelTable[]> {
  try {
    const db = getAdminDb();
    const snapshot = await db.collection("hotel_tables").orderBy("id", "asc").get();
    if (snapshot.empty) {
      // Seed tables
      for (const t of simulatedTables) {
        await db.collection("hotel_tables").doc(`table-${t.id}`).set(t);
      }
      return simulatedTables;
    }
    return snapshot.docs.map((doc) => doc.data() as HotelTable);
  } catch (e) {
    return simulatedTables;
  }
}

export async function updateTableOrder(tableId: number, orders: OrderItem[], status: HotelTable["status"]): Promise<HotelTable> {
  const updatedTable: HotelTable = {
    id: tableId,
    status,
    orders,
  };
  try {
    const db = getAdminDb();
    await db.collection("hotel_tables").doc(`table-${tableId}`).set(updatedTable);
    const idx = simulatedTables.findIndex((t) => t.id === tableId);
    if (idx !== -1) simulatedTables[idx] = updatedTable;
    return updatedTable;
  } catch (e) {
    const idx = simulatedTables.findIndex((t) => t.id === tableId);
    if (idx !== -1) simulatedTables[idx] = updatedTable;
    return updatedTable;
  }
}

export async function clearTable(tableId: number): Promise<HotelTable> {
  const cleared: HotelTable = {
    id: tableId,
    status: "Empty",
    orders: [],
  };
  try {
    const db = getAdminDb();
    await db.collection("hotel_tables").doc(`table-${tableId}`).set(cleared);
    const idx = simulatedTables.findIndex((t) => t.id === tableId);
    if (idx !== -1) simulatedTables[idx] = cleared;
    return cleared;
  } catch (e) {
    const idx = simulatedTables.findIndex((t) => t.id === tableId);
    if (idx !== -1) simulatedTables[idx] = cleared;
    return cleared;
  }
}

// --- Settings Actions ---
export async function getRestaurantSettings(): Promise<RestaurantSettings> {
  try {
    const db = getAdminDb();
    const doc = await db.collection("settings").doc("restaurant_settings").get();
    if (!doc.exists) {
      await db.collection("settings").doc("restaurant_settings").set(simulatedSettings);
      return simulatedSettings;
    }
    return doc.data() as RestaurantSettings;
  } catch (e) {
    return simulatedSettings;
  }
}

export async function updateRestaurantSettings(settings: RestaurantSettings): Promise<RestaurantSettings> {
  try {
    const db = getAdminDb();
    await db.collection("settings").doc("restaurant_settings").set(settings);
    simulatedSettings = settings;
    return settings;
  } catch (e) {
    simulatedSettings = settings;
    return settings;
  }
}

// --- Settled Bills ---
export async function saveSettledBill(bill: SettledBill): Promise<void> {
  try {
    const db = getAdminDb();
    await db.collection("settled_bills").doc(bill.id).set(bill);
  } catch {
    // Silently ignore — do not block the UI if Firestore write fails
  }
}

export async function getSettledBills(): Promise<SettledBill[]> {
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
  try {
    const db = getAdminDb();
    if (!db) {
      return { success: false, source: "local_simulation", error: "Firebase DB not configured." };
    }
    await db.collection("settings").limit(1).get();
    return {
      success: true,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "bill-software-f4c76",
      source: "firestore",
    };
  } catch (e: any) {
    return {
      success: false,
      source: "local_simulation",
      error: e?.message || "Running safely in simulated mode.",
    };
  }
}
