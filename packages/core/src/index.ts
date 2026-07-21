export type Highlight = {
  title: string;
  description: string;
  tag: string;
};

export const APP_NAME = "Hotel Bill Studio";
export const TAGLINE =
  "Premium, personalized billing with IEP-led guest experiences across every touchpoint.";

export const CLIENT_FEATURES: Highlight[] = [
  {
    title: "Personalized billing flows",
    description:
      "Auto-recall guest preferences, rate plans, and package entitlements at checkout.",
    tag: "Personalization",
  },
  {
    title: "IEP-guided experiences",
    description:
      "Structure every stay with Intent, Experience, and Payment milestones.",
    tag: "IEP",
  },
  {
    title: "Mobile-first receipts",
    description:
      "Touch-friendly summaries that look premium on phones, tablets, and kiosks.",
    tag: "UX",
  },
  {
    title: "Smart add-ons",
    description:
      "Surface spa, dining, and upsell options at the perfect moment.",
    tag: "Revenue",
  },
];

export const ADMIN_FEATURES: Highlight[] = [
  {
    title: "Policy-aware billing",
    description:
      "Align tariffs, taxes, and discounts with brand policy and local rules.",
    tag: "Governance",
  },
  {
    title: "IEP orchestration",
    description:
      "Design the Intent → Experience → Payment journey in minutes.",
    tag: "IEP",
  },
  {
    title: "Personalization controls",
    description:
      "Map guest profiles to benefits, upgrades, and priority services.",
    tag: "Personalization",
  },
  {
    title: "Audit-ready reporting",
    description:
      "Generate clean ledgers with variance tracking and approval trails.",
    tag: "Compliance",
  },
];

export const IEP_PILLARS = [
  {
    title: "Intent capture",
    description: "Reason for stay, guest persona, and planned spend.",
  },
  {
    title: "Experience tracking",
    description: "Service usage, upsells, and real-time adjustments.",
  },
  {
    title: "Payment clarity",
    description: "Transparent totals, taxes, and payment preferences.",
  },
];

export const PERSONALIZATION_SIGNALS = [
  "Guest tier, stay history, and loyalty benefits",
  "Room preferences, dietary notes, and service context",
  "Business vs leisure intent and itinerary timing",
  "Preferred payment method and billing cadence",
];
