import { cx } from "@/components/admin/ui/cx";
import { AdminPage } from "@/components/admin/ui/page";

/**
 * What a page shows while it loads (each route's `loading.tsx`): the
 * page's shape in quiet canvas-alt bars, so nothing jumps when it arrives.
 * Announced once as "Loading" to screen readers; the bars are hidden from
 * them. Motion is a slow pulse, off for anyone who asks for less motion.
 */
function Bar({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cx("block rounded bg-canvas-alt motion-safe:animate-pulse", className)} />;
}

function HeaderSkeleton() {
  return (
    <div className="mb-6 border-b border-hairline pb-5 lg:mb-8">
      <Bar className="h-3 w-20" />
      <Bar className="mt-3 h-9 w-56 max-w-full" />
      <Bar className="mt-3 h-4 w-80 max-w-full" />
    </div>
  );
}

function LoadingLabel() {
  return (
    <p role="status" className="sr-only">
      Loading…
    </p>
  );
}

/** A list page: header, view tabs, the filter row, then rows on rules. */
export function ListPageSkeleton() {
  return (
    <AdminPage width="wide">
      <LoadingLabel />
      <HeaderSkeleton />
      <div className="mb-4 flex gap-5 border-b border-hairline pb-3">
        {["w-14", "w-20", "w-12", "w-12"].map((width, index) => (
          <Bar key={index} className={cx("h-4", width)} />
        ))}
      </div>
      <div className="mb-4 flex gap-2">
        <Bar className="h-10 w-full sm:w-72" />
        <Bar className="hidden h-10 w-24 sm:block" />
      </div>
      <div className="divide-y divide-hairline border-y border-hairline">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex items-center gap-4 py-4">
            <Bar className="h-4 w-40 max-w-[45%]" />
            <Bar className="ml-auto h-4 w-20" />
            <Bar className="hidden h-4 w-24 md:block" />
          </div>
        ))}
      </div>
    </AdminPage>
  );
}

/** A record's page: header, then the main column and the rail. */
export function DetailPageSkeleton() {
  return (
    <AdminPage width="wide">
      <LoadingLabel />
      <HeaderSkeleton />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-10">
        <div className="flex flex-col gap-4 lg:order-last lg:border-l lg:border-hairline lg:pl-8">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex flex-col gap-2 border-b border-hairline pb-4 last:border-b-0">
              <Bar className="h-3 w-24" />
              <Bar className="h-4 w-full" />
              <Bar className="h-4 w-2/3" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-6">
          <Bar className="h-3 w-24" />
          <Bar className="h-24 w-full" />
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex flex-col gap-2 pl-7">
              <Bar className="h-4 w-3/4" />
              <Bar className="h-3 w-32" />
            </div>
          ))}
        </div>
      </div>
    </AdminPage>
  );
}
