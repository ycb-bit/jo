import { cn } from "@/lib/utils";

/**
 * AUREM logo — the hand-drawn arch mark from the brand sheet, drawn as an
 * inline SVG so it follows `currentColor` on light and dark surfaces.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="300 150 400 380"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      className={cn("block", className)}
    >
      <path
        d="M 336 268 C 334 232 354 196 392 184 C 424 174 446 212 462 270 C 478 330 498 430 514 468 C 520 482 528 482 532 464 C 548 386 572 258 606 204 C 628 170 660 180 664 226 C 668 258 664 292 648 312"
        stroke="currentColor"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Mark + handwritten wordmark. Inherits color from its parent. */
export function Logo({
  className,
  markClassName,
  wordClassName,
}: {
  className?: string;
  markClassName?: string;
  wordClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2 leading-none", className)}>
      <LogoMark className={cn("h-[1.25em] w-auto", markClassName)} />
      <span
        className={cn(
          "font-hand text-[0.92em] font-bold uppercase leading-none tracking-[0.14em]",
          wordClassName
        )}
      >
        Aurem
      </span>
    </span>
  );
}
