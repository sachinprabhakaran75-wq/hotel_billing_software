import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type OrderItem = {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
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

export async function GET() {
  try {
    const { getAdminDb } = await import("@repo/firebase/admin");
    const db = getAdminDb();
    const snapshot = await db
      .collection("settled_bills")
      .orderBy("settledAt", "desc")
      .limit(100)
      .get();

    const bills: SettledBill[] = snapshot.docs.map(
      (doc) => doc.data() as SettledBill
    );
    return NextResponse.json({ bills, source: "firestore" });
  } catch (e: any) {
    return NextResponse.json(
      { bills: [], source: "simulation", warning: e.message },
      { status: 200 }
    );
  }
}
