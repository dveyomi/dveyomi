import type { ReactNode } from "react";

type CardProps = {
  children: ReactNode;
  /** Raised cards sit on top of another card (e.g. a stat inside a panel). */
  raised?: boolean;
  as?: "div" | "section" | "article";
  /** Layout only (spacing, grid placement). */
  className?: string;
  /** The id of its heading: a section then reads as a named region. */
  labelledBy?: string;
};

export function Card({ children, raised = false, as: Tag = "div", className = "", labelledBy }: CardProps) {
  return (
    <Tag aria-labelledby={labelledBy} className={`rounded-md p-4 ${raised ? "bg-card-raised" : "bg-card"} ${className}`}>
      {children}
    </Tag>
  );
}
