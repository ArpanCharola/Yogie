"use client";
import { useEffect, useRef } from "react";
import { stageHost } from "@/lib/stage-host";
import { useViewMode } from "@/lib/view-mode";
import s from "./StageCanvas.module.css";

/** Where the canvas lives: over the whole page, so a CD can move anywhere in it. */
export function StageCanvas() {
  const host = useRef<HTMLDivElement>(null);
  const mode = useViewMode();
  useEffect(() => (mode === "3d" && host.current ? stageHost.attach(host.current) : undefined), [mode]);
  return <div ref={host} className={s.host} />;
}
