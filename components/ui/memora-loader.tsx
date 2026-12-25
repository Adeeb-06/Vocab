import type { HTMLAttributes } from "react";
import Image from "next/image";

type MemoraLoaderProps = HTMLAttributes<HTMLDivElement> & {
  label?: string;
  size?: "sm" | "md" | "lg";
  fullScreen?: boolean;
  compact?: boolean;
};

const markSizes = {
  sm: "h-8 w-8",
  md: "h-11 w-11",
  lg: "h-14 w-14",
};

/** A compact, accessible loading mark with the KAIROS app icon. */
export function MemoraLoader({
  label = "Loading",
  size = "md",
  fullScreen = false,
  compact = false,
  className = "",
  ...props
}: MemoraLoaderProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className={`flex items-center justify-center ${fullScreen ? "min-h-screen bg-background" : compact ? "min-h-0" : "min-h-24"} ${className}`}
      {...props}
    >
      <span className={`relative inline-flex shrink-0 items-center justify-center rounded-full bg-sage/70 ${markSizes[size]}`} aria-hidden="true">
        <span className="absolute inset-0 rounded-full border-2 border-soft-green" />
        <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary border-r-accent motion-safe:animate-spin motion-reduce:animate-none" />
        <Image
          src="/fav300.png"
          alt=""
          width={300}
          height={300}
          className="app-loader-icon relative z-10 rounded-[22%] object-cover shadow-sm"
        />
      </span>
      <span className="sr-only">{label}</span>
    </div>
  );
}
