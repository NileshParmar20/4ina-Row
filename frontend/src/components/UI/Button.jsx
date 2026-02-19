import React from "react";

const variants = {
  primary:  "bg-brand-600 hover:bg-brand-500 text-white shadow-lg shadow-brand-900/50",
  secondary:"bg-white/10 hover:bg-white/20 text-white border border-white/10",
  danger:   "bg-red-700 hover:bg-red-600 text-white shadow-lg shadow-red-900/50",
  ghost:    "text-white/70 hover:text-white hover:bg-white/10",
};

const sizes = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-5 py-2.5 text-sm",
  lg: "px-7 py-3.5 text-base",
};

export default function Button({
  children,
  variant = "primary",
  size    = "md",
  loading = false,
  disabled,
  className = "",
  ...props
}) {
  return (
    <button
      disabled={disabled || loading}
      className={`
        inline-flex items-center justify-center gap-2
        font-display font-semibold rounded-xl
        transition-all duration-150 active:scale-95
        disabled:opacity-50 disabled:cursor-not-allowed
        ${variants[variant]} ${sizes[size]} ${className}
      `}
      {...props}
    >
      {loading && (
        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      )}
      {children}
    </button>
  );
}
