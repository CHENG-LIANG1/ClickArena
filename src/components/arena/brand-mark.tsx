import { ArrowUp } from "lucide-react";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand-mark" data-compact={compact || undefined} aria-hidden="true">
      <ArrowUp strokeWidth={3.2} />
    </span>
  );
}
