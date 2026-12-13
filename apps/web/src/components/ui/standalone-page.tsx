import type { ReactNode } from "react";

import { T3Wordmark } from "../T3Wordmark";

export function StandalonePage({ children }: { readonly children: ReactNode }) {
  return (
    // The page owns scrolling because root cannot scroll; safe centering keeps oversized cards top-aligned.
    <div className="scrollbar-gutter-both flex h-full items-center-safe justify-center overflow-y-auto bg-background px-5 py-8 text-foreground sm:bg-sidebar sm:px-6 sm:py-12">
      <section className="w-full min-w-0 max-w-xl bg-background sm:rounded-2xl sm:border sm:border-border/80 sm:p-8">
        {children}
      </section>
    </div>
  );
}

export function StandalonePageHeader({
  context,
  title,
  description,
}: {
  readonly context?: ReactNode;
  readonly title: ReactNode;
  readonly description: ReactNode;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-5 text-muted-foreground">
        <span className="flex items-baseline gap-1.5" role="img" aria-label="T3 Code">
          <T3Wordmark className="h-3 w-auto shrink-0 text-foreground" aria-hidden />
          {/* oxlint-disable-next-line t3code/no-untranslated-copy -- product wordmark */}
          <span className="text-lg font-medium tracking-tight text-foreground">Code</span>
        </span>
        {context ? <span className="text-xs font-medium">{context}</span> : null}
      </div>
      <h1 className="mt-6 text-2xl leading-tight font-semibold tracking-tight text-balance break-words">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed break-words text-muted-foreground">
        {description}
      </p>
    </>
  );
}
