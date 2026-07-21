type GlowProps = {
  className?: string;
  variant?: "sky" | "violet" | "gold";
};

const VARIANTS: Record<NonNullable<GlowProps["variant"]>, string> = {
  sky: "ui:bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.45),rgba(14,116,144,0.2),transparent_70%)]",
  violet:
    "ui:bg-[radial-gradient(circle_at_center,rgba(167,139,250,0.45),rgba(88,28,135,0.2),transparent_70%)]",
  gold: "ui:bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.35),rgba(120,53,15,0.15),transparent_70%)]",
};

export function Glow({ className, variant = "sky" }: GlowProps) {
  return (
    <span
      className={`ui:pointer-events-none ui:absolute ui:rounded-full ui:blur-3xl ui:opacity-70 ${VARIANTS[variant]} ${className ?? ""}`}
    />
  );
}
