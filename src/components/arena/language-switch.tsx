import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/types";

export function LanguageSwitch({
  locale,
  onChange,
}: {
  locale: Locale;
  onChange: (locale: Locale) => void;
}) {
  return (
    <div className="language-switch" aria-label="Language / 语言">
      <Button
        variant="ghost"
        size="xs"
        type="button"
        className={locale === "zh" ? "is-active" : ""}
        aria-pressed={locale === "zh"}
        onClick={() => onChange("zh")}
      >
        中
      </Button>
      <span aria-hidden="true">/</span>
      <Button
        variant="ghost"
        size="xs"
        type="button"
        className={locale === "en" ? "is-active" : ""}
        aria-pressed={locale === "en"}
        onClick={() => onChange("en")}
      >
        EN
      </Button>
    </div>
  );
}
