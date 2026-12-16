import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="불러오는 중">
      <Skeleton className="h-8 w-16" />
      <Skeleton className="mt-4 h-7 w-1/2" />
      <Skeleton className="mt-2.5 h-4 w-1/3" />
      <Skeleton className="mt-3 ml-auto h-9 w-52" />
      <Skeleton className="mt-12 h-3.5 w-full" />
      <Skeleton className="mt-3 h-3.5 w-11/12" />
      <Skeleton className="mt-3 h-3.5 w-2/3" />
    </div>
  );
}
