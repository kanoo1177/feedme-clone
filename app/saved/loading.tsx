import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <>
      <h1 className="mb-6 font-heading text-2xl font-bold tracking-tight">저장한 글</h1>
      <div role="status" aria-busy="true" aria-label="불러오는 중" className="flex flex-col gap-4">
        <Skeleton className="h-19 w-full" />
        <Skeleton className="h-19 w-full" />
        <Skeleton className="h-19 w-full" />
      </div>
    </>
  );
}
