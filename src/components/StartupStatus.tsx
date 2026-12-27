// The recovery link is ordinary server HTML, independent of React event handlers.
export function StartupStatus({ label }: { label: string }) {
  return (
    <main className="book-width startup" data-daftar-starting="">
      <p role="status">{label}</p>
      <div className="startup-help">
        <noscript>فعّل JavaScript في المتصفح عشان تفتح دفتر.</noscript>
        <p>لو الصفحة ما فتحتش، اتأكد من الإنترنت وجرّب تاني.</p>
        <a className="book-action" data-daftar-reload="" href="?_daftar_retry=manual">حاول تاني</a>
      </div>
    </main>
  );
}
