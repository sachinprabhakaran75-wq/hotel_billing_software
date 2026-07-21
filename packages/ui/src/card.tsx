import { type ReactNode } from "react";

type CardProps = {
  title: string;
  children: ReactNode;
  href?: string;
};

export function Card({ title, children, href }: CardProps) {
  const content = (
    <>
      <div className="ui:flex ui:items-center ui:justify-between ui:gap-3">
        <h3 className="ui:text-lg ui:font-semibold ui:text-white">{title}</h3>
        {href ? (
          <span
            aria-hidden
            className="ui:text-white/70 ui:transition-transform ui:duration-300 ui:group-hover:translate-x-1"
          >
            →
          </span>
        ) : null}
      </div>
      <div className="ui:text-sm ui:leading-relaxed ui:text-slate-200/80">
        {children}
      </div>
    </>
  );

  const className =
    "ui:group ui:relative ui:flex ui:flex-col ui:gap-3 ui:rounded-2xl ui:border ui:border-white/10 ui:bg-white/5 ui:px-5 ui:py-4 ui:backdrop-blur-xl ui:shadow-[0_18px_45px_rgba(0,0,0,0.35)] ui:transition ui:duration-300 ui:hover:border-white/20 ui:hover:bg-white/10";

  if (href) {
    return (
      <a className={className} href={href} rel="noreferrer" target="_blank">
        {content}
      </a>
    );
  }

  return <div className={className}>{content}</div>;
}
