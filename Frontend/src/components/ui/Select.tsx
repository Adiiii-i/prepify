import React from "react";
import { ChevronDown } from "lucide-react";

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
}

const Select: React.FC<SelectProps> = ({
  label,
  error,
  options,
  className = "",
  ...props
}) => {
  return (
    <div>
      {label && (
        <label className="block text-[12px] font-medium text-zinc-400 mb-1.5">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          className={`
            w-full bg-white/[0.03] border border-white/[0.1] text-zinc-100
            rounded-lg px-3.5 py-2.5 text-[13px] leading-relaxed
            appearance-none cursor-pointer
            transition-premium
            focus:outline-none focus:border-white/[0.28] focus:bg-white/[0.05]
            disabled:opacity-50 disabled:cursor-not-allowed
            ${error ? "border-rose-500/60" : ""}
            ${className}
          `}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-[#090b12] text-zinc-100">
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500 pointer-events-none" />
      </div>
      {error && <p className="text-[12px] text-rose-400 mt-1">{error}</p>}
    </div>
  );
};

export default Select;
