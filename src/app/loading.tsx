import { LogoLoader } from "@/components/logo-loader";

/** Route transition loader — the AUREM mark spins while the page loads. */
export default function Loading() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <LogoLoader />
    </div>
  );
}
