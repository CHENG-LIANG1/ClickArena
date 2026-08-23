import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
const { db, sqlClient } = await import("./client");
const { linkTargets, listings, siteCounters } = await import("./schema");

const seedListings = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    slug: "tonight-no-cartoon",
    canonicalUrl: "https://example.com/tonight-no-cartoon",
    originalUrl: "https://example.com/tonight-no-cartoon",
    titleZh: "今晚没有动画片",
    titleEn: "No Cartoons Tonight",
    descriptionZh: "一部关于电视、记忆和夜晚的 AI 短片。",
    descriptionEn: "An AI short about television, memory, and the night.",
    coverUrl: "/artworks/tonight-no-cartoon.png",
    creatorName: "DreamLoop",
    creatorHandle: "@DreamLoop",
    category: "film",
    status: "approved",
    totalValidBoosts: 36842,
    totalRawBoosts: 36921,
    approvedAt: new Date("2026-08-18T08:00:00Z"),
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    slug: "missing-53-frames",
    canonicalUrl: "https://example.com/missing-53-frames",
    originalUrl: "https://example.com/missing-53-frames",
    titleZh: "缺失的 53 帧",
    titleEn: "The Missing 53 Frames",
    descriptionZh: "从破损影格中寻找被抹去的记忆。",
    descriptionEn: "Searching corrupted frames for an erased memory.",
    coverUrl: "/artworks/missing-53-frames.png",
    creatorName: "Visionary X",
    creatorHandle: "@Visionary_X",
    category: "animation",
    status: "approved",
    totalValidBoosts: 28651,
    totalRawBoosts: 28742,
    approvedAt: new Date("2026-08-18T09:00:00Z"),
  },
  {
    id: "10000000-0000-4000-8000-000000000003",
    slug: "neural-garden",
    canonicalUrl: "https://example.com/neural-garden",
    originalUrl: "https://example.com/neural-garden",
    titleZh: "神经花园",
    titleEn: "Neural Garden",
    descriptionZh: "会回应观众动作的生物发光数字花园。",
    descriptionEn: "A bioluminescent digital garden that responds to movement.",
    coverUrl: "/artworks/neural-garden.png",
    creatorName: "NeuroGarden",
    creatorHandle: "@NeuroGarden",
    category: "art",
    status: "approved",
    totalValidBoosts: 24307,
    totalRawBoosts: 24411,
    approvedAt: new Date("2026-08-19T08:00:00Z"),
  },
  {
    id: "10000000-0000-4000-8000-000000000004",
    slug: "lunar-mart",
    canonicalUrl: "https://example.com/lunar-mart",
    originalUrl: "https://example.com/lunar-mart",
    titleZh: "月球便利店",
    titleEn: "Lunar Convenience Store",
    descriptionZh: "月球背面唯一一家二十四小时便利店。",
    descriptionEn: "The only twenty-four-hour store on the far side of the moon.",
    coverUrl: "/artworks/lunar-mart.png",
    creatorName: "LunarMart",
    creatorHandle: "@LunarMart",
    category: "illustration",
    status: "approved",
    totalValidBoosts: 19842,
    totalRawBoosts: 19913,
    approvedAt: new Date("2026-08-20T08:00:00Z"),
  },
  {
    id: "10000000-0000-4000-8000-000000000005",
    slug: "paper-city",
    canonicalUrl: "https://example.com/paper-city",
    originalUrl: "https://example.com/paper-city",
    titleZh: "纸片城市",
    titleEn: "Paper City",
    descriptionZh: "由折纸和一束数据光搭建的城市。",
    descriptionEn: "A city folded from paper and a single stream of data-light.",
    coverUrl: "/artworks/paper-city.png",
    creatorName: "PaperCity",
    creatorHandle: "@PaperCity",
    category: "art",
    status: "approved",
    totalValidBoosts: 15936,
    totalRawBoosts: 16008,
    approvedAt: new Date("2026-08-21T08:00:00Z"),
  },
  {
    id: "10000000-0000-4000-8000-000000000006",
    slug: "model-dreamwalk",
    canonicalUrl: "https://example.com/model-dreamwalk",
    originalUrl: "https://example.com/model-dreamwalk",
    titleZh: "模型梦游",
    titleEn: "Model Sleepwalk",
    descriptionZh: "在渲染尚未完成的梦里寻找出口。",
    descriptionEn: "Looking for an exit inside a dream still being rendered.",
    coverUrl: "/artworks/model-dreamwalk.png",
    creatorName: "ModelDreamer",
    creatorHandle: "@ModelDreamer",
    category: "film",
    status: "approved",
    totalValidBoosts: 12418,
    totalRawBoosts: 12490,
    approvedAt: new Date("2026-08-22T08:00:00Z"),
  },
] as const;

await db.insert(listings).values([...seedListings]).onConflictDoNothing();

await db
  .insert(linkTargets)
  .values(
    seedListings.map((listing, index) => ({
      id: `20000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      listingId: listing.id,
      kind: "primary",
      platform: "website",
      labelZh: "访问作品",
      labelEn: "Visit work",
      url: listing.originalUrl,
      canonicalUrl: listing.canonicalUrl,
      totalVisits: [2418, 1972, 1635, 1274, 987, 812][index],
      uniqueVisitors: [1832, 1494, 1208, 930, 744, 610][index],
    })),
  )
  .onConflictDoNothing();

await db
  .insert(siteCounters)
  .values({
    id: 1,
    totalPageViews: 6924,
    totalVisitors: 18420,
    totalOutboundVisits: 12806,
  })
  .onConflictDoNothing();

console.log(`Seeded ${seedListings.length} listings.`);
await sqlClient.end();
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
