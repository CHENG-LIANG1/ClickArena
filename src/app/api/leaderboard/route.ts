import { getLeaderboard } from "@/lib/arena-data";

export async function GET() {
  return Response.json({ listings: await getLeaderboard() });
}
