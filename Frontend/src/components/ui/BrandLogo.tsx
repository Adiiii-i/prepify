import React from "react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  showText?: boolean;
  className?: string;
}

export const BrandMark: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={cn(
      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.14] bg-white/[0.05] text-zinc-100",
      className
    )}
  >
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M3 12.5V3.5H8.5C10.433 3.5 12 5.067 12 7C12 8.933 10.433 10.5 8.5 10.5H3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="1.5" fill="#60A5FA" />
    </svg>
  </div>
);

export const BrandLogo: React.FC<BrandLogoProps> = ({
  showText = true,
  className,
}) => (
  <div className={cn("inline-flex items-center gap-2.5", className)}>
    <BrandMark />
    {showText && (
      <span className="text-[15px] font-medium tracking-[-0.02em] text-zinc-100 whitespace-pre">
        Prepify
      </span>
    )}
  </div>
);

export default BrandLogo;
