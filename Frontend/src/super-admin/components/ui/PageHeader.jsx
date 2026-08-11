export default function PageHeader({ title, subtitle, actionLabel, onAction, extra, afterAction, dark = false }) {
  return (
    <div className="flex flex-col gap-2 py-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-2">
      <div className="min-w-0">
        <h2 className={`text-lg font-bold sm:text-2xl ${dark ? "text-white" : "text-slate-900"}`}>{title}</h2>
        {subtitle ? <p className={`mt-0.5 text-xs sm:text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>{subtitle}</p> : null}
      </div>
      <div className="page-header-actions flex w-full min-w-0 flex-col gap-2 sm:max-w-[min(100%,42rem)] sm:flex-row sm:flex-wrap sm:items-end sm:justify-end sm:gap-2 sm:self-center">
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
