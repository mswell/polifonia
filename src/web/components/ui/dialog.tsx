import type { ReactNode } from "react";
import { Dialog } from "radix-ui";

export function Modal({ trigger, title, children, open, onOpenChange, onCloseAutoFocus }: {
  trigger: ReactNode;
  title: string;
  children: ReactNode;
  open?: boolean;
  onCloseAutoFocus?: (event: Event) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 print:hidden" />
        <Dialog.Content
          onCloseAutoFocus={onCloseAutoFocus}
          aria-describedby={undefined}
          className="menu-pop fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[min(530px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-panel border bg-card p-5 text-foreground outline-none print:hidden"
        >
          <Dialog.Title className="mb-4 font-display text-xl font-bold">{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const CloseModal = Dialog.Close;
