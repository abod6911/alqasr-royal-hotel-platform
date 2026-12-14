import * as React from "react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger";
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary: "btn-brand-primary border border-transparent font-medium",
    secondary:
      "bg-[var(--brand-accent,#C5A059)] text-[#121212] hover:brightness-105 active:scale-[0.97] border border-transparent font-medium shadow-sm",
    outline: "btn-brand-outline font-medium",
    danger:
      "bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.97] border border-rose-600 font-medium shadow-sm",
  };

  const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
    sm: "min-h-[38px] px-3.5 py-1.5 text-xs",
    md: "min-h-[44px] px-5 py-2.5 text-sm",
    lg: "min-h-[48px] px-6 py-3 text-sm",
  };

  return (
    <button
      type={type}
      style={
        variant === "secondary" || variant === "danger"
          ? { borderRadius: "var(--brand-radius, 9999px)" }
          : undefined
      }
      className={`inline-flex items-center justify-center gap-2 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent,#C5A059)]/60 disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    />
  );
}
