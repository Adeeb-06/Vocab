import type { HTMLAttributes } from "react";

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

/** A compact, accessible loading mark that carries Memora's leaf motif. */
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
        <span className="relative h-[42%] w-[48%]">
          <span className="absolute bottom-[12%] left-[7%] h-[68%] w-[43%] -rotate-[38deg] rounded-tl-full rounded-br-full bg-primary motion-safe:animate-pulse motion-reduce:animate-none" />
          <span className="absolute right-[5%] top-[4%] h-[72%] w-[43%] rotate-[38deg] rounded-tl-full rounded-br-full bg-success motion-safe:animate-pulse motion-reduce:animate-none [animation-delay:180ms]" />
        </span>
      </span>
      <span className="sr-only">{label}</span>
    </div>
  );
}
