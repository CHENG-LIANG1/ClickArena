import { ArenaApp } from "@/components/arena/arena-app";
import { getLeaderboard, getPublicStats } from "@/lib/arena-data";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [listings, stats] = await Promise.all([getLeaderboard(), getPublicStats()]);
  return <ArenaApp initialListings={listings} initialStats={stats} />;
}
