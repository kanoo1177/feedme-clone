import { Converter } from "@/components/feed-me/converter";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-2 pb-12 break-keep sm:px-6">
      <div className="flex h-9 justify-end">
        <ThemeToggle />
      </div>
      <header className="mt-3 mb-7">
        <h1 className="font-heading text-[40px] leading-none font-extrabold tracking-tight sm:text-[52px]">
          FEED-ME
        </h1>
        <p className="mt-3 text-base text-muted-foreground">어떤 URL이든, Markdown으로.</p>
      </header>
      <Converter />
    </main>
  );
}
