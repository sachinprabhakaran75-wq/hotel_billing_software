import { NextResponse } from "next/server";
import { requireSessionRole } from "../../../lib/auth";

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
    await requireSessionRole(["admin"]);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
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
  } catch {
    return NextResponse.json(
      { tables: defaultTables, source: "simulation" },
      { status: 200 },
    );
  }
}
