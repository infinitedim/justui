export type FailOn = "none" | "fail" | "warn";
export type Status = "PASS" | "WARN" | "FAIL";

export interface Finding {
  severity: "INFO" | "WARN" | "FAIL";
  message: string;
}

export interface LongTask {
  startMs: number;
  durationMs: number;
}

export interface FlutterTiming {
  buildUs: number;
  rasterUs: number;
  totalUs: number;
}

export interface ProbeSnapshot {
  navigatorVendor: string;
  crossOriginIsolated: boolean;
  dpr: number;
  viewport: { width: number; height: number };
  horizontalOverflowPx: number;
  domScrollDeltaPx: number;
  renderer: string;
  flutterDetectedAtMs: number | null;
  firstSceneAtMs: number | null;
  flutterFirstFrameMs: number | null;
  navigation: {
    ttfbMs: number;
    domContentLoadedMs: number;
    loadMs: number;
  } | null;
  fpMs: number | null;
  fcpMs: number | null;
  lcpMs: number | null;
  cls: number;
  longTasks: LongTask[];
  bootLongTasks: LongTask[];
  interactiveLongTasks: LongTask[];
  rafStats: {
    frameCount: number;
    avgFps: number;
    p50Ms: number;
    p95Ms: number;
    p99Ms: number;
    maxMs: number;
    droppedOver20Ms: number;
    jankOver33Ms: number;
    severeOver50Ms: number;
  };
  flutterEngineTimings: FlutterTiming[] | null;
}

export type EvaluationSnapshot = Pick<
  ProbeSnapshot,
  | "renderer"
  | "viewport"
  | "horizontalOverflowPx"
  | "domScrollDeltaPx"
  | "flutterDetectedAtMs"
  | "firstSceneAtMs"
  | "flutterFirstFrameMs"
  | "longTasks"
  | "flutterEngineTimings"
> &
  Partial<Pick<ProbeSnapshot, "bootLongTasks" | "interactiveLongTasks">> & {
    rafStats: Pick<ProbeSnapshot["rafStats"], "p95Ms" | "severeOver50Ms">;
  };

export interface FailedRequest {
  url: string;
  reason: string;
}
