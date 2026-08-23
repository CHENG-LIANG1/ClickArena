import { getPublicStats } from "@/lib/arena-data";

export async function GET() {
  return Response.json({ stats: await getPublicStats() });
}
