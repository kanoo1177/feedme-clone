export default function SavedLayout({ children }: LayoutProps<"/saved">) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-6 pb-12 break-keep sm:px-6">
      {children}
    </main>
  );
}
