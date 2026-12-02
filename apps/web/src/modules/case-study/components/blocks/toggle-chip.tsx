"use client";

/**
 * A toggle that keeps a block's view: a 44 px chip, pressed while its view shows (`aria-pressed`),
 * solid when pressed and outlined otherwise, so the state never rests on colour alone. A muted
 * label inside (such as "Follow:") takes the chip's own colour while it is pressed, for contrast.
 */
export function ToggleChip({
  pressed,
  onPressedChange,
  children,
}: {
  readonly pressed: boolean;
  readonly onPressedChange: (pressed: boolean) => void;
  readonly children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => {
        onPressedChange(!pressed);
      }}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-pretty transition-colors outline-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:[&_.type-label]:text-inherit"
    >
      {children}
    </button>
  );
}
