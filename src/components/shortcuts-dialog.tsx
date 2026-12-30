"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Keyboard, X } from "@phosphor-icons/react/ssr";
import type * as React from "react";

type ShortcutItem = {
  keys: string[];
  description: string;
  hidden?: boolean;
};

export function ShortcutsDialog({
  open,
  onClose,
  triggerRef,
  hasFurigana,
  hasEditions,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef?: React.RefObject<HTMLElement | null>;
  hasFurigana: boolean;
  hasEditions: boolean;
}) {
  const sections: { title: string; items: ShortcutItem[] }[] = [
    {
      title: "Navigation",
      items: [
        {
          keys: ["←", "→"],
          description: "Next / previous page in vertical mode (or PgDn / PgUp)",
        },
        { keys: ["j", "k"], description: "Next / previous verse" },
        { keys: ["[", "]"], description: "Previous / next chapter" },
        { keys: ["g"], description: "Open book, chapter & verse picker" },
        {
          keys: ["/", "⌘K", "Ctrl+K"],
          description: "Search scripture or jump to verse",
        },
      ],
    },
    {
      title: "Reading & Study",
      items: [
        { keys: ["p"], description: "Toggle parallel column" },
        {
          keys: ["f"],
          description: "Toggle furigana readings",
          hidden: !hasFurigana,
        },
        {
          keys: ["e"],
          description: "Switch Japanese edition",
          hidden: !hasEditions,
        },
        { keys: ["c"], description: "Copy active verse and link" },
        { keys: ["v"], description: "Open Study Library (bookmarks & vocab)" },
        { keys: ["t"], description: "Toggle light / dark theme" },
        { keys: ["?"], description: "Show keyboard shortcuts" },
      ],
    },
  ];

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-[2px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          finalFocus={triggerRef}
          aria-label="Keyboard shortcuts"
          className="fixed top-[min(12vh,5rem)] left-1/2 z-50 w-[min(28rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none transition-all duration-150 data-ending-style:scale-98 data-ending-style:opacity-0 data-starting-style:scale-98 data-starting-style:opacity-0"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <Keyboard aria-hidden className="size-4 text-primary" />
              <Dialog.Title className="font-en-serif text-base font-semibold">
                Keyboard Shortcuts
              </Dialog.Title>
            </div>
            <Dialog.Close
              aria-label="Close keyboard shortcuts"
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X aria-hidden className="size-4" />
            </Dialog.Close>
          </div>

          <div className="space-y-4 p-4">
            {sections.map((section) => (
              <div key={section.title}>
                <h3 className="mb-2 text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase">
                  {section.title}
                </h3>
                <ul className="space-y-1.5">
                  {section.items
                    .filter((item) => !item.hidden)
                    .map((item) => (
                      <li
                        key={item.description}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="text-foreground/90">
                          {item.description}
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          {item.keys.map((key) => (
                            <kbd
                              key={key}
                              className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground"
                            >
                              {key}
                            </kbd>
                          ))}
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
