"use client";
import { useEffect, useRef, useState } from "react";

export function CopyLink() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (state === "failed") field.current?.select();
    if (state !== "copied") return;
    const id = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(id);
  }, [state]);

  if (state === "failed")
    return <input ref={field} className="button ghost" readOnly aria-label="Link to this release" value={window.location.href} />;
  return (
    <button
      type="button"
      className="button ghost"
      onClick={() => navigator.clipboard.writeText(window.location.href).then(() => setState("copied"), () => setState("failed"))}
    >
      <span role="status">{state === "copied" ? "Link copied" : "Copy link"}</span>
    </button>
  );
}
