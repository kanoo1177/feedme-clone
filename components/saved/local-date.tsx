"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * 브라우저 시간대의 날짜를 보여 준다. 서버는 사용자의 시간대를 모르므로
 * 서버 렌더링과 hydration에서는 비워 두고, 브라우저에서 바로 채운다.
 */
export function LocalDate({ value }: { value: string }) {
  const text = useSyncExternalStore(
    subscribe,
    () => new Date(value).toLocaleDateString("ko-KR", { dateStyle: "long" }),
    () => "",
  );
  return <time dateTime={value}>{text}</time>;
}
