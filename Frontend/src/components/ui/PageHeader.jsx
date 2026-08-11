export default function PageHeader({ title, subtitle, actionLabel, onAction, extra, afterAction }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <div className="min-w-0">
        <h2 className="text-lg font-bold text-slate-900 sm:text-2xl">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{subtitle}</p> : null}
      </div>
      <div className="page-header-actions flex w-full min-w-0 flex-col gap-2 sm:max-w-[min(100%,42rem)] sm:flex-row sm:flex-wrap sm:items-end sm:justify-end sm:gap-2">
        {extra}
        {actionLabel && onAction ? (
          <button type="button" onClick={onAction} className="ref-btn-primary w-full whitespace-nowrap sm:w-auto">
            + {actionLabel}
          </button>
        ) : null}
        {afterAction}
      </div>
    </div>
  );
}
