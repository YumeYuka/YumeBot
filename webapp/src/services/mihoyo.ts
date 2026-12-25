import { bundledRegions, type Region, type RegionQuery } from "../domain/login";

function validRegion(item: unknown): item is Region {
  return (
    !!item &&
    typeof item === "object" &&
    "region" in item &&
    "region_name" in item &&
    typeof item.region === "string" &&
    !!item.region &&
    typeof item.region_name === "string" &&
    !!item.region_name
  );
}

export async function loadRegions(options: RegionQuery, signal: AbortSignal) {
  const { game_biz: gameBiz } = options;
  const fallback = bundledRegions(gameBiz);
  if (import.meta.env.DEV) {
    try {
      const response = await fetch("/api/regions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(options),
        credentials: "omit",
        signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      });
      if (response.ok) {
        const { list } = (await response.json()) as { list?: unknown[] };
        if (Array.isArray(list) && list.length && list.every(validRegion)) {
          const order = new Map(fallback.map((item, index) => [item.region, index]));
          return list.sort(
            (a, b) =>
              (order.get(a.region) ?? fallback.length) - (order.get(b.region) ?? fallback.length),
          );
        }
      }
    } catch {
      // The optional local documentation tool may be offline.
    }
  }
  return fallback;
}
