import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={"glass " + className}>{children}</section>;
}
export function Status({
  children,
  online = false,
}: {
  children: ReactNode;
  online?: boolean;
}) {
  return (
    <span className="status" data-online={online}>
      <i />
      {children}
    </span>
  );
}
export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="stat">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}
export function Rail({
  items,
  active,
  select,
}: {
  items: { name: string; icon: LucideIcon }[];
  active: string;
  select: (name: string) => void;
}) {
  return (
    <nav aria-label="Orbit sections">
      {items.map(({ name, icon: Icon }) => (
        <button
          key={name}
          title={name}
          aria-label={name}
          aria-pressed={active === name}
          onClick={() => select(name)}
        >
          <Icon size={21} />
          <span>{name}</span>
        </button>
      ))}
    </nav>
  );
}
