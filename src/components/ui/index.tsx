import Link from "next/link";
import { cn } from "@/lib/utils";
import { ChevronRight, Info } from "lucide-react";

type BtnVariant = "primary" | "secondary" | "soft" | "ghost" | "accent" | "danger" | "inverse";
const btn: Record<BtnVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-dark shadow-sm",
  secondary: "border-[1.5px] border-primary-2 text-primary-2 hover:bg-soft dark:text-link dark:border-link",
  soft: "bg-soft text-primary hover:bg-[#d5e2dc] dark:text-link dark:hover:bg-surface-2",
  ghost: "text-muted hover:bg-surface-2 hover:text-ink",
  accent: "bg-accent text-on-accent hover:brightness-95 font-bold",
  danger: "bg-danger text-white hover:brightness-95",
  inverse: "bg-white text-primary hover:bg-bg font-bold shadow-md",
};
const sizes = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-11 px-5 text-sm" };

export function buttonClass(variant: BtnVariant = "primary", size: keyof typeof sizes = "md", extra?: string) {
  return cn("inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-50 disabled:pointer-events-none select-none", btn[variant], sizes[size], extra);
}

export function Button({ variant = "primary", size = "md", className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: keyof typeof sizes }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function LinkButton({ href, variant = "primary", size = "md", className, children, ...rest }: { href: string; variant?: BtnVariant; size?: keyof typeof sizes; className?: string; children: React.ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}

export function Card({ className, children, as: Tag = "div", ...rest }: { className?: string; children: React.ReactNode; as?: "div" | "section" | "article" } & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag className={cn("rounded-2xl border border-line bg-surface p-6 shadow-card", className)} {...rest}>
      {children}
    </Tag>
  );
}

export function CardHeader({ title, subtitle, action, icon }: { title: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {icon && <div className="mt-0.5 text-primary dark:text-link">{icon}</div>}
        <div>
          <h3 className="text-base font-bold tracking-tight text-ink">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

type Tone = "soft" | "accent" | "success" | "danger" | "neutral" | "primary" | "outline";
const tones: Record<Tone, string> = {
  soft: "bg-soft text-primary dark:text-link",
  accent: "bg-accent-soft text-accent-text",
  success: "bg-success-soft text-success",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-surface-2 text-muted",
  primary: "bg-primary text-on-primary",
  outline: "border border-line text-muted",
};
export function Badge({ tone = "soft", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap", tones[tone], className)}>{children}</span>;
}

export function Progress({ value, tone = "primary", className, label }: { value: number; tone?: "primary" | "accent" | "success"; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  const fill = tone === "accent" ? "bg-accent" : tone === "success" ? "bg-success-fill" : "bg-primary dark:bg-link";
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-soft", className)} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn("h-full rounded-full transition-all duration-500", fill)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function PageHeader({ title, subtitle, eyebrow, action, breadcrumb }: { title: React.ReactNode; subtitle?: React.ReactNode; eyebrow?: React.ReactNode; action?: React.ReactNode; breadcrumb?: Array<{ label: string; href?: string }> }) {
  return (
    <div className="mb-8">
      {breadcrumb && (
        <nav aria-label="Trilha de navegação" className="mb-2 flex flex-wrap items-center gap-1 text-xs text-muted">
          {breadcrumb.map((b, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="h-3 w-3" aria-hidden />}
              {b.href ? <Link className="hover:text-ink" href={b.href}>{b.label}</Link> : <span className="font-medium text-ink">{b.label}</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {eyebrow && <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{eyebrow}</div>}
          <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight text-ink md:text-[32px]">{title}</h1>
          {subtitle && <p className="mt-1.5 max-w-3xl text-sm text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}

export function Tabs({ items, active }: { items: Array<{ key: string; label: string; href: string }>; active: string }) {
  return (
    <div className="mb-6 inline-flex flex-wrap gap-1 rounded-2xl border border-line bg-surface p-1" role="tablist">
      {items.map((t) => (
        <Link key={t.key} href={t.href} role="tab" aria-selected={t.key === active} className={cn("rounded-xl px-4 py-2 text-sm font-medium transition", t.key === active ? "bg-primary text-on-primary shadow-sm" : "text-muted hover:bg-surface-2 hover:text-ink")}>
          {t.label}
        </Link>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: React.ReactNode; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-12 text-center">
      {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-soft text-primary dark:text-link">{icon}</div>}
      <h3 className="text-base font-bold text-ink">{title}</h3>
      {text && <p className="mt-1 max-w-md text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function IconTile({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-soft text-primary dark:text-link", className)}>{children}</div>;
}

/** detalhe recolhido por ícone informativo (8.10, 10.10) */
export function InfoDetails({ summary, children, className }: { summary: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <details className={cn("group rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-xs text-muted", className)}>
      <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-ink">
        <Info className="h-3.5 w-3.5 text-primary dark:text-link" aria-hidden /> {summary}
      </summary>
      <div className="mt-2 leading-relaxed">{children}</div>
    </details>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</div>
      <div className="font-display text-2xl font-extrabold text-ink">{value}</div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <label className="block" htmlFor={htmlFor}>
      <span className="mb-1.5 block text-xs font-semibold text-ink">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-[11px] font-medium text-danger">{error}</span>}
    </label>
  );
}

export const inputClass = "h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-subtle focus:border-primary-2 focus:outline-none focus:ring-2 focus:ring-primary-2/30";
export const textareaClass = "w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-subtle focus:border-primary-2 focus:outline-none focus:ring-2 focus:ring-primary-2/30";

export function Notice({ tone = "soft", children, className }: { tone?: "soft" | "accent" | "danger" | "success"; children: React.ReactNode; className?: string }) {
  const t = { soft: "bg-surface-2 border-line text-ink", accent: "bg-warning-soft border-accent/50 text-ink", danger: "bg-danger-soft border-danger/30 text-danger", success: "bg-success-soft border-success/30 text-success" }[tone];
  return <div className={cn("rounded-xl border px-4 py-3 text-sm", t, className)}>{children}</div>;
}
