import React from "react";
import { cn } from "../../lib/utils";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevation?: 0 | 1 | 2;
  noPadding?: boolean;
  accentBorder?: boolean;
}

const elevationStyles: Record<number, string> = {
  0: "border border-white/[0.08]",
  1: "border border-white/[0.08] hover:border-white/[0.14]",
  2: "border border-white/[0.12] shadow-2xl shadow-black/50",
};

const Card: React.FC<CardProps> = ({
  elevation = 0,
  noPadding = false,
  accentBorder = false,
  className,
  children,
  ...props
}) => {
  return (
    <div
      className={cn(
        "bg-[#060911]/65 backdrop-blur-xl rounded-xl transition-premium",
        elevationStyles[elevation],
        !noPadding && "p-5",
        accentBorder && "border-l-2 border-l-[#60A5FA]/70",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

interface CardHeaderProps {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export const CardHeader: React.FC<CardHeaderProps> = ({ title, icon, action }) => (
  <div className="flex items-center justify-between mb-4">
    <h3 className="text-[13px] font-medium text-zinc-200 flex items-center gap-2 tracking-[-0.01em]">
      {icon && <span className="text-zinc-500">{icon}</span>}
      {title}
    </h3>
    {action}
  </div>
);

export default Card;
