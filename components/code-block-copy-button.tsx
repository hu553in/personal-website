"use client";

import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { play } from "@/lib/sounds";

const copiedStateDurationMs = 2000;

type CopyState = "copied" | "error" | "idle";

const copyFeedback = {
  copied: { announcement: "code copied", label: "copied" },
  error: { announcement: "copy failed", label: "copy failed, retry" },
  idle: { announcement: "", label: "copy code" },
} as const satisfies Record<CopyState, { announcement: string; label: string }>;

const CodeBlockCopyButton = ({ code }: { code: string }) => {
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const copyAttempt = useRef(0);
  const copiedTimeout = useRef<number | undefined>(undefined);
  const copied = copyState === "copied";
  const { announcement, label } = copyFeedback[copyState];

  useEffect(
    () => () => {
      copyAttempt.current += 1;

      window.clearTimeout(copiedTimeout.current);
    },
    []
  );

  const copy = async () => {
    copyAttempt.current += 1;
    const attempt = copyAttempt.current;
    window.clearTimeout(copiedTimeout.current);

    try {
      await navigator.clipboard.writeText(code);

      if (copyAttempt.current !== attempt) {
        return;
      }

      setCopyState("copied");
      play("success");
      copiedTimeout.current = window.setTimeout(() => {
        setCopyState("idle");
      }, copiedStateDurationMs);
    } catch {
      if (copyAttempt.current !== attempt) {
        return;
      }

      setCopyState("error");
    }
  };

  return (
    <>
      <Button
        aria-label={label}
        className="bg-muted text-muted-foreground hover:text-foreground flex size-[24px] scroll-mt-[18px] items-center justify-center rounded-md shadow-[0_0_0_1px_var(--border)]"
        title={label}
        onClick={() => {
          void copy();
        }}
      >
        {copied ? (
          <HugeiconsIcon
            aria-hidden="true"
            className="size-[12px] text-emerald-600 dark:text-emerald-400"
            icon={Tick02Icon}
            strokeWidth={2}
          />
        ) : (
          <HugeiconsIcon
            aria-hidden="true"
            className="size-[12px]"
            icon={Copy01Icon}
            strokeWidth={2}
          />
        )}
      </Button>
      <span aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </>
  );
};

export { CodeBlockCopyButton };
