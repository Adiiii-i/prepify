import React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  icon?: React.ReactNode;
  error?: string;
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

const inputBaseClass = `
  w-full bg-white/[0.03] border border-white/[0.1] text-zinc-100
  rounded-lg px-3.5 py-2.5 text-[13px] leading-relaxed
  placeholder:text-zinc-500
  transition-premium
  focus:outline-none focus:border-white/[0.28] focus:bg-white/[0.05]
  disabled:opacity-50 disabled:cursor-not-allowed
`;

const labelClass = "block text-[12px] font-medium text-zinc-400 mb-1.5";
const errorClass = "text-[12px] text-rose-400 mt-1";

export const Input: React.FC<InputProps> = ({
  label,
  icon,
  error,
  className = "",
  ...props
}) => {
  return (
    <div>
      {label && <label className={labelClass}>{label}</label>}
      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none">
            {icon}
          </span>
        )}
        <input
          className={`${inputBaseClass} ${icon ? "pl-9" : ""} ${
            error ? "border-rose-500/60 focus:border-rose-400" : ""
          } ${className}`}
          {...props}
        />
      </div>
      {error && <p className={errorClass}>{error}</p>}
    </div>
  );
};

export const Textarea: React.FC<TextareaProps> = ({
  label,
  error,
  className = "",
  ...props
}) => {
  return (
    <div>
      {label && <label className={labelClass}>{label}</label>}
      <textarea
        className={`${inputBaseClass} resize-none ${
          error ? "border-rose-500/60 focus:border-rose-400" : ""
        } ${className}`}
        {...props}
      />
      {error && <p className={errorClass}>{error}</p>}
    </div>
  );
};

export default Input;
