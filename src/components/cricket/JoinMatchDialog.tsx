import { X } from "lucide-react";

export function JoinMatchDialog({
  open,
  code,
  error,
  onChangeCode,
  onClose,
  onSubmit,
}: {
  open: boolean;
  code: string;
  error: string | null;
  onChangeCode: (value: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-title"
    >
      <form
        onSubmit={onSubmit}
        className="flex w-full max-w-sm flex-col gap-3.5 rounded-2xl bg-card p-4 ring-1 ring-border shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="join-title" className="font-display text-xl font-bold text-foreground">
            Join a match
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <input
          type="text"
          autoFocus
          value={code}
          maxLength={10}
          onChange={(e) => onChangeCode(e.target.value.toUpperCase())}
          placeholder="e.g. ABC 123"
          className="min-h-[46px] rounded-xl bg-input px-4 text-center font-display text-2xl font-bold tracking-[0.18em] text-foreground outline-none ring-1 ring-border focus:ring-primary"
        />
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
        <button
          type="submit"
          disabled={code.replace(/\s+/g, "").length < 4}
          className="min-h-[44px] rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
        >
          Open match
        </button>
      </form>
    </div>
  );
}
