import { Skeleton } from "@/components/ui/skeleton";

export function SearchResultsSkeleton({
  home = false,
  japanese,
  readings,
}: {
  home?: boolean;
  japanese: boolean;
  readings: boolean;
}) {
  return (
    <div role="status" className="@container space-y-1">
      <span className="sr-only">Searching…</span>
      {[1, 2, 3, 4, 5, 6].map((row) => {
        // Kana searches mix direct text hits with taller annotated readings.
        const annotated = readings && row > 2;
        const compact = readings && !annotated;
        return (
          <div key={row} className={home ? "px-3.5 py-2.5" : "px-3 py-2.5"}>
            <div className="flex min-h-lh items-center justify-between text-xs">
              <Skeleton className="h-3 w-24" />
              {annotated && <Skeleton className="h-[1.225rem] w-20" />}
            </div>
            <div className="mt-1 text-sm leading-relaxed">
              <div className="flex h-lh items-center">
                <Skeleton className="h-3.5 w-full" />
              </div>
              <div
                className={
                  compact
                    ? "flex h-lh items-center sm:hidden"
                    : "flex h-lh items-center"
                }
              >
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            </div>
            {annotated && (
              <div className="mt-0.5 flex h-lh items-center text-xs">
                <Skeleton className="h-3 w-1/2" />
              </div>
            )}
            <div className="mt-0.5 text-xs leading-relaxed">
              <div className="flex h-lh items-center">
                <Skeleton className="h-3 w-11/12" />
              </div>
              <div
                className={
                  japanese && !compact
                    ? "flex h-lh items-center"
                    : !japanese && !home && row === 1
                      ? "flex h-lh items-center @min-[21rem]:hidden"
                      : "flex h-lh items-center sm:hidden"
                }
              >
                <Skeleton className="h-3 w-3/5" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
