"use client";

import { ArrowUpRight, CircleDashed, Link2, X } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getMessages } from "@/lib/i18n";
import { getComboTier, keepFrozenOrder } from "@/lib/combo";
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
import { PlatformIcon } from "./platform-icon";
import { SubmissionModal } from "./submission-modal";
import { ThemeSwitch } from "./theme-switch";

type BoardTab = "permanent" | "trending" | "latest";
const COMBO_IDLE_MS = 900;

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
  const [sessionBoosts, setSessionBoosts] = useState<Record<string, number>>({});
  const [combo, setCombo] = useState({ listingId: "", count: 0, lastAt: 0, x: 0, y: 0 });
  const [comboResult, setComboResult] = useState({ listingId: "", count: 0, key: 0 });
  const [frozenRanking, setFrozenRanking] = useState<{
    tab: BoardTab;
    listingIds: string[];
  } | null>(null);

  const copy = getMessages(locale);
  const canvasRef = useRef<ImpactCanvasHandle>(null);
  const queueRef = useRef(new Map<string, string[]>());
  const timerRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const comboRef = useRef(combo);
  const comboResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const comboResultResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pageViewSentRef = useRef(false);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const response = await fetch("/api/leaderboard", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { listings: ArenaListing[] };
      setListings(data.listings);
    } catch {
      // The submitted card is already added optimistically; refresh is best-effort.
    }
  }, []);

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
        void refreshLeaderboard();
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
      void refreshLeaderboard();
    }, 10_000);
    const refreshOnFocus = () => void refreshLeaderboard();
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", heartbeat);
    return () => {
      window.clearInterval(heartbeatInterval);
      window.clearInterval(statsInterval);
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", heartbeat);
    };
  }, [refreshLeaderboard]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const sortedListings = useMemo(() => {
    const result = [...listings];
    if (tab === "latest") {
      result.sort(
        (a, b) => new Date(b.approvedAt || 0).getTime() - new Date(a.approvedAt || 0).getTime(),
      );
    } else if (tab === "trending") {
      result.sort(
        (a, b) =>
          (sessionBoosts[b.id] || 0) - (sessionBoosts[a.id] || 0) ||
          b.totalValidBoosts - a.totalValidBoosts,
      );
    } else {
      result.sort((a, b) => b.totalValidBoosts - a.totalValidBoosts);
    }
    return frozenRanking?.tab === tab
      ? keepFrozenOrder(result, frozenRanking.listingIds)
      : result;
  }, [frozenRanking, listings, sessionBoosts, tab]);

  const leaderBoosts = useMemo(
    () => listings.reduce((highest, listing) => Math.max(highest, listing.totalValidBoosts), 0),
    [listings],
  );
  const boostsToFirst = leaderBoosts + 1;
  const heroNumber = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en-US");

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
      if ((queueRef.current.get(listingId) || []).length) {
        scheduleFlush(listingId, (id) => void flushBoosts(id));
      }
    }
  }, [locale, scheduleFlush]);

  function boost(listingId: string, event: React.MouseEvent<HTMLButtonElement>) {
    const now = event.timeStamp;
    const previous = comboRef.current;
    const continuingCombo =
      previous.listingId === listingId && now - previous.lastAt <= COMBO_IDLE_MS;
    const rectangle = event.currentTarget.getBoundingClientRect();
    const nextCombo = {
      listingId,
      count: continuingCombo ? previous.count + 1 : 1,
      lastAt: now,
      x: rectangle.left + rectangle.width / 2,
      y: rectangle.top + rectangle.height / 2,
    };
    if (!continuingCombo) {
      setFrozenRanking({ tab, listingIds: sortedListings.map((listing) => listing.id) });
    }
    comboRef.current = nextCombo;
    setCombo(nextCombo);
    setComboResult((current) =>
      current.count > 0 ? { listingId: "", count: 0, key: current.key } : current,
    );
    if (comboResultResetRef.current) {
      clearTimeout(comboResultResetRef.current);
      comboResultResetRef.current = null;
    }
    if (comboResetRef.current) clearTimeout(comboResetRef.current);
    comboResetRef.current = setTimeout(() => {
      const finished = comboRef.current;
      if (finished.count > 1) {
        const key = Date.now();
        setComboResult({ listingId: finished.listingId, count: finished.count, key });
        canvasRef.current?.settle(finished.x, finished.y, getComboTier(finished.count));
        comboResultResetRef.current = setTimeout(() => {
          setComboResult((current) =>
            current.key === key ? { listingId: "", count: 0, key } : current,
          );
        }, 1500);
      }
      comboRef.current = { listingId: "", count: 0, lastAt: 0, x: 0, y: 0 };
      setCombo(comboRef.current);
      setFrozenRanking(null);
    }, COMBO_IDLE_MS);

    canvasRef.current?.burst(
      nextCombo.x,
      nextCombo.y,
      Math.min(3.2, 1 + nextCombo.count / 18),
      getComboTier(nextCombo.count),
    );

    setListings((current) =>
      current.map((listing) =>
        listing.id === listingId
          ? { ...listing, totalValidBoosts: listing.totalValidBoosts + 1 }
          : listing,
      ),
    );
    setStats((current) => ({ ...current, boosts: current.boosts + 1 }));
    setSessionBoosts((current) => ({ ...current, [listingId]: (current[listingId] || 0) + 1 }));

    const queue = queueRef.current.get(listingId) || [];
    queue.push(crypto.randomUUID());
    queueRef.current.set(listingId, queue);
    scheduleFlush(listingId, (id) => void flushBoosts(id));
  }

  function visit(listingId: string) {
    setListings((current) =>
      current.map((listing) =>
        listing.id === listingId
          ? { ...listing, totalVisits: listing.totalVisits + 1 }
          : listing,
      ),
    );
    setStats((current) => ({
      ...current,
      outboundVisits: current.outboundVisits + 1,
    }));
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
          <div className="header-controls">
            <LanguageSwitch locale={locale} onChange={setLocale} />
            <ThemeSwitch locale={locale} />
          </div>
        </div>
      </header>

      <section className="arena-hero" id="top">
        <h1>
          <span>{copy.headlineLead}</span>
          <strong><em>{heroNumber.format(boostsToFirst)}</em> {copy.headlineStrong}</strong>
        </h1>
        <p className="hero-note">
          {copy.heroLeader} · {heroNumber.format(leaderBoosts)} {copy.heroLeaderUnit}
        </p>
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
        <div
          className="supported-platforms"
          aria-label={`${copy.submitHint}: X, ${copy.platformXiaohongshu}, GitHub, ${copy.otherPublicUrl}`}
        >
          <span className="supported-platforms-label">{copy.submitHint}</span>
          <span className="platform-token platform-token-x platform-token-icon-only" aria-label="X" title="X">
            <PlatformIcon platform="x" />
          </span>
          <span className="platform-token platform-token-xiaohongshu">
            <PlatformIcon platform="xiaohongshu" />
            {copy.platformXiaohongshu}
          </span>
          <span className="platform-token platform-token-github">
            <PlatformIcon platform="github" />
            GitHub
          </span>
          <span className="platform-token platform-token-any">
            <Link2 aria-hidden="true" />
            {copy.otherPublicUrl}
          </span>
        </div>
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
                {sortedListings.length ? (
                  sortedListings.map((listing, index) => (
                    <LeaderboardCard
                      key={listing.id}
                      listing={listing}
                      rank={index + 1}
                      locale={locale}
                      copy={copy}
                      combo={combo.listingId === listing.id ? combo.count : 0}
                      settledCombo={comboResult.listingId === listing.id ? comboResult.count : 0}
                      settlementKey={comboResult.listingId === listing.id ? comboResult.key : 0}
                      onVisit={() => visit(listing.id)}
                      onBoost={(event) => boost(listing.id, event)}
                    />
                  ))
                ) : (
                  <motion.div
                    key="empty-board"
                    className="empty-board"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    <div className="empty-board-mark" aria-hidden="true">
                      <CircleDashed />
                      <span>01</span>
                    </div>
                    <div className="empty-board-copy">
                      <span>{copy.emptyEyebrow}</span>
                      <h2>{copy.emptyTitle}</h2>
                      <p>{copy.emptyBody}</p>
                    </div>
                    <Button type="button" size="lg" onClick={() => openSubmission()}>
                      {copy.emptyAction}
                      <ArrowUpRight data-icon="inline-end" aria-hidden="true" />
                    </Button>
                  </motion.div>
                )}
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
          setUrl("");
          if (listing.status === "approved") {
            setListings((current) => [listing, ...current.filter((item) => item.id !== listing.id)]);
          }
          void refreshLeaderboard();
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
