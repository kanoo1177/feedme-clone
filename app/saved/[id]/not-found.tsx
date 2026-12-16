import { FileQuestionMarkIcon } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default function NotFound() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileQuestionMarkIcon />
        </EmptyMedia>
        <EmptyTitle>찾을 수 없습니다</EmptyTitle>
        <EmptyDescription>지웠거나 주소가 잘못된 글입니다.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link href="/saved" className={buttonVariants({ variant: "outline" })}>
          저장한 글 목록
        </Link>
      </EmptyContent>
    </Empty>
  );
}
