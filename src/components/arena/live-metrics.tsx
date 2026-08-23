import { Circle } from "lucide-react";

import type { getMessages } from "@/lib/i18n";
import type { PublicStats } from "@/lib/types";

type Copy = ReturnType<typeof getMessages>;

const format = new Intl.NumberFormat("en-US");

export function LiveMetrics({ stats, copy }: { stats: PublicStats; copy: Copy }) {
  const items = [
    { key: "online", value: stats.online, label: copy.online },
    { key: "visitors", value: stats.visitors, label: copy.visitors },
    { key: "pv", value: stats.pageViews, label: copy.todayPv },
    { key: "boosts", value: stats.boosts, label: copy.boosts },
    {
      key: "outbound",
      value: stats.outboundVisits,
      label: copy.outbound,
    },
  ];

  return (
    <section className="metrics-rail" aria-label={copy.statsTitle}>
      <div className="metrics-inner">
        {items.map(({ key, value, label }, index) => (
          <div className={`metric metric-${key}`} key={key}>
            {index === 0 && <Circle aria-hidden="true" className="online-dot" fill="currentColor" />}
            <strong>{format.format(value)}</strong>
            <span>{label}</span>
            {index < items.length - 1 && <i aria-hidden="true">·</i>}
          </div>
        ))}
      </div>
    </section>
  );
}
