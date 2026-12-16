export function Card({ className = "", id, children }: { className?: string; id?: string; children: React.ReactNode }) {
  return <section id={id} data-reveal className={`rounded-[28px] bg-surface p-5 sm:p-6 ${className}`}>{children}</section>;
}

/** Inner tray: the slightly darker rounded area that groups items inside a card. */
export function Tray({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={`rounded-[20px] bg-surface-2 p-3 ${className}`}>{children}</div>;
}
