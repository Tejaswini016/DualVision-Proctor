import { io, Socket } from "socket.io-client";
import { API_URL, token } from "./api";

type AlertSeverity = "warning" | "high" | "critical";
type ViolationType =
  | "face_missing"
  | "face_mismatch"
  | "multiple_faces"
  | "candidate_absent"
  | "looking_away"
  | "suspicious_head_movement"
  | "talking"
  | "microphone_activity"
  | "browser_switch"
  | "screen_switch"
  | "browser_minimize"
  | "fullscreen_exit"
  | "copy_paste"
  | "shortcut"
  | "network_tamper"
  | "device_disconnected"
  | "phone_detected"
  | "tablet_detected"
  | "book_detected"
  | "paper_detected"
  | "calculator_detected"
  | "smartwatch_detected"
  | "earphones_detected"
  | "external_monitor_detected"
  | "usb_device_detected"
  | "additional_person"
  | "suspicious_object";

type NativeFaceDetector = {
  detect(input: CanvasImageSource): Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
};

declare global {
  interface Window {
    FaceDetector?: new (options?: { fastMode?: boolean; maxDetectedFaces?: number }) => NativeFaceDetector;
  }
}

export type LaptopMonitorStatus = {
  camera: "starting" | "connected" | "blocked" | "error";
  microphone: "starting" | "connected" | "blocked" | "error";
  recording: "idle" | "recording" | "stopped" | "error";
  face: "checking" | "present" | "missing" | "multiple" | "unavailable";
  browser: "focused" | "switched" | "fullscreen-exited" | "minimized";
  screenshots: number;
  audioLevel: number;
  recordedChunks: number;
};

export type LaptopMonitorControls = {
  stop: () => void;
  enterFullscreen: () => Promise<void>;
  stream: MediaStream;
};

export function connectMonitor(): Socket {
  return io(API_URL, { transports: ["websocket"], auth: { token: token() } });
}

export async function startLaptopCapture(video: HTMLVideoElement) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play();
  return stream;
}

export function createMonitoringEvent(
  sessionId: string,
  type: ViolationType,
  metadata: Record<string, unknown> = {},
  options: { device?: "laptop" | "mobile"; severity?: AlertSeverity } = {}
) {
  const highRisk = new Set<ViolationType>([
    "face_missing",
    "multiple_faces",
    "candidate_absent",
    "screen_switch",
    "fullscreen_exit",
    "browser_minimize",
    "additional_person",
    "external_monitor_detected"
  ]);
  const severity: AlertSeverity = options.severity ?? (highRisk.has(type) ? "high" : "warning");
  return {
    sessionId,
    candidateId: "current",
    device: options.device ?? ("laptop" as const),
    type,
    severity,
    confidence: Number(metadata.confidence ?? 0.92),
    metadata,
    occurredAt: new Date().toISOString()
  };
}

export async function startLaptopProctoring(options: {
  sessionId: string;
  video: HTMLVideoElement;
  socket: Socket;
  onStatus: (status: LaptopMonitorStatus) => void;
  screenshotIntervalMs?: number;
  faceIntervalMs?: number;
}): Promise<LaptopMonitorControls> {
  const { sessionId, video, socket, onStatus } = options;
  const screenshotIntervalMs = options.screenshotIntervalMs ?? 30_000;
  const faceIntervalMs = options.faceIntervalMs ?? 1_500;
  const status: LaptopMonitorStatus = {
    camera: "starting",
    microphone: "starting",
    recording: "idle",
    face: "checking",
    browser: document.hidden ? "switched" : "focused",
    screenshots: 0,
    audioLevel: 0,
    recordedChunks: 0
  };
  const update = (patch: Partial<LaptopMonitorStatus>) => {
    Object.assign(status, patch);
    onStatus({ ...status });
  };
  const emit = (type: ViolationType, metadata: Record<string, unknown> = {}) => {
    socket.emit("monitoring:event", createMonitoringEvent(sessionId, type, metadata));
  };

  update({});

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    update({ camera: "connected", microphone: "connected" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Device permission failed";
    update({ camera: "blocked", microphone: "blocked", recording: "error" });
    emit("device_disconnected", { reason: "media_permission_denied", message });
    throw error;
  }

  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play();

  const cleanup: Array<() => void> = [];
  const recorder = startRecording(stream, update, emit);
  cleanup.push(() => recorder.stop());
  cleanup.push(startAudioMeter(stream, update, emit));
  cleanup.push(startFaceMonitor(video, update, emit, faceIntervalMs));
  cleanup.push(startScreenshotCapture(video, update, emit, screenshotIntervalMs));
  cleanup.push(installBrowserTamperHooks(emit, update));

  const trackWatcher = () => emit("device_disconnected", { reason: "media_track_ended" });
  for (const track of stream.getTracks()) {
    track.addEventListener("ended", trackWatcher);
    cleanup.push(() => track.removeEventListener("ended", trackWatcher));
  }

  return {
    stream,
    enterFullscreen: async () => {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    },
    stop: () => {
      cleanup.splice(0).forEach((dispose) => dispose());
      stream.getTracks().forEach((track) => track.stop());
      update({ recording: "stopped" });
    }
  };
}

function startRecording(
  stream: MediaStream,
  update: (status: Partial<LaptopMonitorStatus>) => void,
  emit: (type: ViolationType, metadata?: Record<string, unknown>) => void
) {
  let recorder: MediaRecorder | undefined;
  let chunks = 0;
  try {
    recorder = new MediaRecorder(stream, { mimeType: preferredMimeType() });
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks += 1;
        update({ recordedChunks: chunks });
      }
    };
    recorder.onerror = () => {
      update({ recording: "error" });
      emit("device_disconnected", { reason: "recording_error" });
    };
    recorder.start(10_000);
    update({ recording: "recording" });
  } catch (error) {
    update({ recording: "error" });
    emit("device_disconnected", { reason: "recording_unavailable", message: String(error) });
  }

  return {
    stop: () => {
      if (recorder && recorder.state !== "inactive") recorder.stop();
    }
  };
}

function preferredMimeType() {
  const types = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  return types.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

function startAudioMeter(
  stream: MediaStream,
  update: (status: Partial<LaptopMonitorStatus>) => void,
  emit: (type: ViolationType, metadata?: Record<string, unknown>) => void
) {
  const context = new AudioContext();
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);
  const data = new Uint8Array(analyser.frequencyBinCount);
  let speechFrames = 0;
  let lastTalkAlert = 0;
  let stopped = false;

  const tick = () => {
    if (stopped) return;
    analyser.getByteFrequencyData(data);
    const level = data.reduce((sum, value) => sum + value, 0) / data.length / 255;
    update({ audioLevel: Number(level.toFixed(2)) });
    speechFrames = level > 0.22 ? speechFrames + 1 : Math.max(0, speechFrames - 1);
    const now = Date.now();
    if (speechFrames > 18 && now - lastTalkAlert > 12_000) {
      lastTalkAlert = now;
      emit("talking", { audioLevel: level, reason: "sustained_microphone_activity" });
      emit("microphone_activity", { audioLevel: level });
    }
    window.setTimeout(tick, 500);
  };
  tick();

  return () => {
    stopped = true;
    source.disconnect();
    analyser.disconnect();
    void context.close();
  };
}

function startFaceMonitor(
  video: HTMLVideoElement,
  update: (status: Partial<LaptopMonitorStatus>) => void,
  emit: (type: ViolationType, metadata?: Record<string, unknown>) => void,
  intervalMs: number
) {
  if (!window.FaceDetector) {
    update({ face: "unavailable" });
    return () => undefined;
  }

  const detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 4 });
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  let missingFrames = 0;
  let awayFrames = 0;
  let lastFaceAlert = 0;
  let lastAbsentAlert = 0;
  let lastAwayAlert = 0;
  let lastCenterX = 0;
  let movementFrames = 0;

  const timer = window.setInterval(async () => {
    if (!context || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    canvas.width = Math.max(1, video.videoWidth);
    canvas.height = Math.max(1, video.videoHeight);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    try {
      const faces = await detector.detect(canvas);
      const now = Date.now();
      if (faces.length === 0) {
        missingFrames += 1;
        awayFrames = 0;
        update({ face: "missing" });
        if (missingFrames >= 4 && now - lastFaceAlert > 10_000) {
          lastFaceAlert = now;
          emit("face_missing", { frames: missingFrames, detector: "FaceDetector" });
        }
        if (missingFrames >= 10 && now - lastAbsentAlert > 12_000) {
          lastAbsentAlert = now;
          emit("candidate_absent", { frames: missingFrames, detector: "FaceDetector" });
        }
        return;
      }

      missingFrames = 0;
      if (faces.length > 1) {
        update({ face: "multiple" });
        emit("multiple_faces", { count: faces.length, detector: "FaceDetector" });
        return;
      }

      update({ face: "present" });
      const face = faces[0].boundingBox;
      const centerX = (face.x + face.width / 2) / canvas.width;
      const faceWidth = face.width / canvas.width;
      const offCenter = centerX < 0.28 || centerX > 0.72 || faceWidth < 0.12;
      awayFrames = offCenter ? awayFrames + 1 : Math.max(0, awayFrames - 1);
      if (awayFrames >= 5 && now - lastAwayAlert > 12_000) {
        lastAwayAlert = now;
        emit("looking_away", { centerX, faceWidth, frames: awayFrames, detector: "FaceDetector" });
      }

      if (lastCenterX && Math.abs(centerX - lastCenterX) > 0.22) {
        movementFrames += 1;
      } else {
        movementFrames = Math.max(0, movementFrames - 1);
      }
      lastCenterX = centerX;
      if (movementFrames >= 4) {
        movementFrames = 0;
        emit("suspicious_head_movement", { centerX, detector: "FaceDetector" });
      }
    } catch {
      update({ face: "unavailable" });
    }
  }, intervalMs);

  return () => window.clearInterval(timer);
}

function startScreenshotCapture(
  video: HTMLVideoElement,
  update: (status: Partial<LaptopMonitorStatus>) => void,
  _emit: (type: ViolationType, metadata?: Record<string, unknown>) => void,
  intervalMs: number
) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  let screenshots = 0;
  const timer = window.setInterval(() => {
    if (!context || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    canvas.width = Math.max(1, video.videoWidth);
    canvas.height = Math.max(1, video.videoHeight);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    screenshots += 1;
    update({ screenshots });
  }, intervalMs);

  return () => window.clearInterval(timer);
}

function installBrowserTamperHooks(
  emit: (type: ViolationType, metadata?: Record<string, unknown>) => void,
  update: (status: Partial<LaptopMonitorStatus>) => void
) {
  const disposers: Array<() => void> = [];
  const add = <K extends keyof WindowEventMap>(
    target: Window,
    type: K,
    listener: (event: WindowEventMap[K]) => void
  ) => {
    target.addEventListener(type, listener);
    disposers.push(() => target.removeEventListener(type, listener));
  };
  const addDoc = <K extends keyof DocumentEventMap>(
    type: K,
    listener: (event: DocumentEventMap[K]) => void
  ) => {
    document.addEventListener(type, listener);
    disposers.push(() => document.removeEventListener(type, listener));
  };

  addDoc("visibilitychange", () => {
    if (document.hidden) {
      update({ browser: "switched" });
      emit("browser_switch", { reason: "document_hidden" });
      emit("browser_minimize", { reason: "document_hidden" });
    } else {
      update({ browser: "focused" });
    }
  });
  addDoc("fullscreenchange", () => {
    if (!document.fullscreenElement) {
      update({ browser: "fullscreen-exited" });
      emit("fullscreen_exit", { reason: "fullscreenchange" });
    }
  });
  addDoc("copy", () => emit("copy_paste", { action: "copy" }));
  addDoc("paste", () => emit("copy_paste", { action: "paste" }));
  addDoc("cut", () => emit("copy_paste", { action: "cut" }));
  add(window, "blur", () => {
    update({ browser: "switched" });
    emit("browser_switch", { reason: "window_blur" });
    emit("screen_switch", { reason: "window_blur" });
  });
  add(window, "focus", () => update({ browser: "focused" }));
  add(window, "resize", () => {
    const minimized = window.outerWidth < 300 || window.outerHeight < 300;
    if (minimized) {
      update({ browser: "minimized" });
      emit("browser_minimize", { outerWidth: window.outerWidth, outerHeight: window.outerHeight });
    }
  });
  add(window, "keydown", (event) => {
    const key = event.key.toLowerCase();
    const isCopyPaste = (event.ctrlKey || event.metaKey) && ["c", "v", "x", "a", "p", "s"].includes(key);
    const isSystemSwitch = event.altKey && ["tab", "escape"].includes(key);
    const isDevTools = event.key === "F12" || ((event.ctrlKey || event.metaKey) && event.shiftKey && ["i", "j", "c"].includes(key));
    if (isCopyPaste) emit("copy_paste", { shortcut: key });
    if (isSystemSwitch || isDevTools) emit("shortcut", { key: event.key, altKey: event.altKey, ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey });
  });

  const screenDetails = window.screen as Screen & { isExtended?: boolean };
  if (screenDetails.isExtended) {
    emit("external_monitor_detected", { reason: "extended_screen_detected" });
  }

  let lastScreenX = window.screenX;
  let lastScreenY = window.screenY;
  const screenTimer = window.setInterval(() => {
    const movedAcrossScreen = Math.abs(window.screenX - lastScreenX) > 80 || Math.abs(window.screenY - lastScreenY) > 80;
    if (movedAcrossScreen) {
      emit("screen_switch", { previous: { x: lastScreenX, y: lastScreenY }, current: { x: window.screenX, y: window.screenY } });
      lastScreenX = window.screenX;
      lastScreenY = window.screenY;
    }
  }, 2_000);
  disposers.push(() => window.clearInterval(screenTimer));

  return () => disposers.forEach((dispose) => dispose());
}
