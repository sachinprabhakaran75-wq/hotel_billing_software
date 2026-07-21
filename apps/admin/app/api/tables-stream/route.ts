import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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

const defaultTables: HotelTable[] = Array.from({ length: 10 }, (_, i) => ({
  id: i + 1,
  status: "Empty" as const,
  orders: [],
}));

export async function GET() {
  try {
    // Dynamically import to avoid module-level init errors
    const { getAdminDb } = await import("@repo/firebase/admin");
    const db = getAdminDb();
    const snapshot = await db
      .collection("hotel_tables")
      .orderBy("id", "asc")
      .get();

    const tables: HotelTable[] = snapshot.empty
      ? defaultTables
      : snapshot.docs.map((doc) => doc.data() as HotelTable);

    return NextResponse.json({ tables, source: "firestore" });
  } catch (e: any) {
    // Firebase not available — return empty default tables
    return NextResponse.json(
      { tables: defaultTables, source: "simulation", warning: e.message },
      { status: 200 }
    );
  }
}
