"use client";

import { ArrowUpRight, Link2, X } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMessages } from "@/lib/i18n";
import type { ArenaListing, Locale, PublicStats } from "@/lib/types";
import { normalizeHttpUrlInput } from "@/lib/url";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BrandMark } from "./brand-mark";
import { ImpactCanvas, type ImpactCanvasHandle } from "./impact-canvas";
import { LanguageSwitch } from "./language-switch";
import { LeaderboardCard } from "./leaderboard-card";
import { LiveMetrics } from "./live-metrics";
import { SubmissionModal } from "./submission-modal";

type BoardTab = "permanent" | "trending" | "latest";
export function ArenaApp({
  initialListings,
  initialStats,
}: {
  initialListings: ArenaListing[];
  initialStats: PublicStats;
}) {
  const [locale, setLocale] = useState<Locale>("zh");
  const [listings, setListings] = useState(initialListings);
  const [stats, setStats] = useState(initialStats);
  const [tab, setTab] = useState<BoardTab>("permanent");
  const [url, setUrl] = useState("");
  const [submissionOpen, setSubmissionOpen] = useState(false);
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<Record<string, number>>({});
  const [sessionBoosts, setSessionBoosts] = useState<Record<string, number>>({});
  const [combo, setCombo] = useState({ listingId: "", count: 0, lastAt: 0 });

  const copy = getMessages(locale);
  const canvasRef = useRef<ImpactCanvasHandle>(null);
  const queueRef = useRef(new Map<string, string[]>());
  const timerRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const comboRef = useRef(combo);
  const comboResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pageViewSentRef = useRef(false);

  useEffect(() => {
    const stored = window.localStorage.getItem("arena_locale");
    if (stored === "zh" || stored === "en") {
      const timer = window.setTimeout(() => setLocale(stored), 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
    window.localStorage.setItem("arena_locale", locale);
  }, [locale]);

  useEffect(() => {
    if (pageViewSentRef.current) return;
    const timer = window.setTimeout(async () => {
      if (document.visibilityState !== "visible" || pageViewSentRef.current) return;
      pageViewSentRef.current = true;
      try {
        const response = await fetch("/api/analytics/page-view", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            path: window.location.pathname,
            referrer: document.referrer || null,
            locale,
          }),
        });
        if (response.ok) {
          const data = (await response.json()) as { stats: PublicStats };
          setStats(data.stats);
        }
      } catch {
        // Analytics must never block the product UI.
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [locale]);

  useEffect(() => {
    const heartbeat = () => {
      if (document.visibilityState === "visible") {
        void fetch("/api/analytics/heartbeat", { method: "POST" }).catch(() => undefined);
      }
    };
    const heartbeatInterval = window.setInterval(heartbeat, 60_000);
    const statsInterval = window.setInterval(async () => {
      try {
        const response = await fetch("/api/stats/public", { cache: "no-store" });
        if (response.ok) {
          const data = (await response.json()) as { stats: PublicStats };
          setStats(data.stats);
        }
      } catch {
        // Live refresh is best-effort.
      }
    }, 10_000);
    document.addEventListener("visibilitychange", heartbeat);
    return () => {
      window.clearInterval(heartbeatInterval);
      window.clearInterval(statsInterval);
      document.removeEventListener("visibilitychange", heartbeat);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const sortedListings = useMemo(() => {
    const result = [...listings];
    if (tab === "latest") {
      return result.sort(
        (a, b) => new Date(b.approvedAt || 0).getTime() - new Date(a.approvedAt || 0).getTime(),
      );
    }
    if (tab === "trending") {
      return result.sort(
        (a, b) =>
          (sessionBoosts[b.id] || 0) - (sessionBoosts[a.id] || 0) ||
          b.totalValidBoosts - a.totalValidBoosts,
      );
    }
    return result.sort((a, b) => b.totalValidBoosts - a.totalValidBoosts);
  }, [listings, sessionBoosts, tab]);

  const scheduleFlush = useCallback((listingId: string, flush: (id: string) => void) => {
    if (timerRef.current.has(listingId)) return;
    const timer = setTimeout(() => {
      timerRef.current.delete(listingId);
      flush(listingId);
    }, 180);
    timerRef.current.set(listingId, timer);
  }, []);

  const flushBoosts = useCallback(async (listingId: string) => {
    const queue = queueRef.current.get(listingId) || [];
    const batch = queue.splice(0, 20);
    queueRef.current.set(listingId, queue);
    if (!batch.length) return;

    try {
      const response = await fetch(`/api/listings/${listingId}/boost`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ interactionIds: batch }),
      });
      const data = (await response.json()) as {
        total?: number;
        acceptedCount?: number;
      };
      if (!response.ok || typeof data.total !== "number") throw new Error("boost_failed");
      const correction = (data.acceptedCount || 0) - batch.length;
      setListings((current) =>
        current.map((listing) =>
          listing.id === listingId
            ? {
                ...listing,
                totalValidBoosts: Math.max(data.total!, listing.totalValidBoosts + correction),
              }
            : listing,
        ),
      );
      if (correction !== 0) {
        setStats((current) => ({ ...current, boosts: Math.max(0, current.boosts + correction) }));
      }
    } catch {
      setListings((current) =>
        current.map((listing) =>
          listing.id === listingId
            ? { ...listing, totalValidBoosts: Math.max(0, listing.totalValidBoosts - batch.length) }
            : listing,
        ),
      );
      setStats((current) => ({ ...current, boosts: Math.max(0, current.boosts - batch.length) }));
      setNotice(locale === "zh" ? "网络波动，本批助推未确认" : "Network issue: this boost batch was not confirmed");
    } finally {
      setPending((current) => ({
        ...current,
        [listingId]: Math.max(0, (current[listingId] || 0) - batch.length),
      }));
      if ((queueRef.current.get(listingId) || []).length) {
        scheduleFlush(listingId, (id) => void flushBoosts(id));
      }
    }
  }, [locale, scheduleFlush]);

  function boost(listingId: string, event: React.MouseEvent<HTMLButtonElement>) {
    const now = event.timeStamp;
    const previous = comboRef.current;
    const nextCombo = {
      listingId,
      count: previous.listingId === listingId && now - previous.lastAt <= 800 ? previous.count + 1 : 1,
      lastAt: now,
    };
    comboRef.current = nextCombo;
    setCombo(nextCombo);
    if (comboResetRef.current) clearTimeout(comboResetRef.current);
    comboResetRef.current = setTimeout(() => {
      comboRef.current = { listingId: "", count: 0, lastAt: 0 };
      setCombo(comboRef.current);
    }, 900);

    const rectangle = event.currentTarget.getBoundingClientRect();
    canvasRef.current?.burst(
      rectangle.left + rectangle.width / 2,
      rectangle.top + rectangle.height / 2,
      Math.min(2.4, 1 + nextCombo.count / 24),
    );

    setListings((current) =>
      current.map((listing) =>
        listing.id === listingId
          ? { ...listing, totalValidBoosts: listing.totalValidBoosts + 1 }
          : listing,
      ),
    );
    setStats((current) => ({ ...current, boosts: current.boosts + 1 }));
    setPending((current) => ({ ...current, [listingId]: (current[listingId] || 0) + 1 }));
    setSessionBoosts((current) => ({ ...current, [listingId]: (current[listingId] || 0) + 1 }));

    const queue = queueRef.current.get(listingId) || [];
    queue.push(crypto.randomUUID());
    queueRef.current.set(listingId, queue);
    scheduleFlush(listingId, (id) => void flushBoosts(id));
  }

  function openSubmission(value = "") {
    setSubmissionUrl(value.trim());
    setSubmissionOpen(true);
  }

  function submitHero(event: FormEvent) {
    event.preventDefault();
    try {
      const normalizedUrl = normalizeHttpUrlInput(url).toString();
      setUrl(normalizedUrl);
      openSubmission(normalizedUrl);
    } catch {
      setNotice(copy.invalidUrl);
    }
  }

  return (
    <main className="arena-shell">
      <ImpactCanvas ref={canvasRef} />
      <header className="site-header">
        <div className="header-inner">
          <a className="site-brand" href="#top" aria-label={copy.brand}>
            <BrandMark />
            <span>{copy.brand}</span>
          </a>
          <LiveMetrics stats={stats} copy={copy} />
          <LanguageSwitch locale={locale} onChange={setLocale} />
        </div>
      </header>

      <section className="arena-hero" id="top">
        <h1>
          <span>{copy.headlineLead}</span>
          <strong>{copy.headlineStrong}<sup>*</sup></strong>
        </h1>
        <p className="hero-note">{copy.heroNote}</p>
        <p className="hero-pitch">{copy.subline}</p>
        <form className="submit-bar" onSubmit={submitHero} noValidate>
          <div className="submit-control">
            <Link2 aria-hidden="true" />
            <Input
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder={copy.inputPlaceholder}
              aria-label={copy.inputPlaceholder}
            />
            <Button type="submit" size="lg">
              {copy.submitFree}
              <ArrowUpRight data-icon="inline-end" aria-hidden="true" />
            </Button>
          </div>
        </form>
        <p className="submit-hint">{copy.submitHint}</p>
      </section>

      <section className="board-section" id="board">
        <Tabs value={tab} onValueChange={(value) => setTab(value as BoardTab)}>
          <TabsList className="board-tabs" aria-label={copy.navLeaderboard}>
            {(["permanent", "trending", "latest"] as const).map((key) => (
              <TabsTrigger value={key} key={key}>{copy[key]}</TabsTrigger>
            ))}
          </TabsList>
          <LayoutGroup>
            <div className="leaderboard-list">
              <AnimatePresence initial={false}>
                {sortedListings.map((listing, index) => (
                  <LeaderboardCard
                    key={listing.id}
                    listing={listing}
                    rank={index + 1}
                    locale={locale}
                    copy={copy}
                    combo={combo.listingId === listing.id ? combo.count : 0}
                    pending={pending[listing.id] || 0}
                    onBoost={(event) => boost(listing.id, event)}
                  />
                ))}
              </AnimatePresence>
            </div>
          </LayoutGroup>
        </Tabs>
      </section>

      <footer className="site-footer">
        <BrandMark compact />
        <span>{locale === "zh" ? "排名只由真人有效助推决定" : "Ranked only by valid human boosts"}</span>
        <span>© 2026 Click Arena</span>
      </footer>

      <SubmissionModal
        open={submissionOpen}
        initialUrl={submissionUrl}
        copy={copy}
        onClose={() => setSubmissionOpen(false)}
        onCreated={(listing) => {
          if (listing.approvedAt) setListings((current) => [listing, ...current]);
        }}
        onNotice={setNotice}
      />
      <AnimatePresence>
        {notice && (
          <motion.div
            className="notice-toast"
            role="status"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
          >
            <span>{notice}</span>
            <Button variant="ghost" size="icon-sm" type="button" onClick={() => setNotice("")} aria-label={copy.close}>
              <X aria-hidden="true" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
