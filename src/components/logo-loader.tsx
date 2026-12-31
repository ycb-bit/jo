import { LogoMark } from "./logo";
import { cn } from "@/lib/utils";

/**
 * Loading screen: the AUREM mark spins while content loads.
 * Uses currentColor, so it works on the bone storefront and the black admin.
 */
export function LogoLoader({
  className,
  label = "Loading",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn("flex w-full flex-col items-center justify-center gap-4 py-24", className)}
    >
      <div className="logo-spin">
        <LogoMark className="h-16 w-auto" />
      </div>
      <span className="font-hand text-2xl font-bold uppercase tracking-[0.28em]">
        Aurem
      </span>
      <span className="text-[10px] uppercase tracking-[0.3em] opacity-50">{label}…</span>
    </div>
  );
}
