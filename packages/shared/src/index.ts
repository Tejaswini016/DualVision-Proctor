export type DeviceType = "laptop" | "mobile";
export type AlertSeverity = "warning" | "high" | "critical";
export type RiskBand = "low" | "medium" | "high" | "critical";

export type ViolationType =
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

export interface MonitoringEvent {
  sessionId: string;
  candidateId: string;
  device: DeviceType;
  type: ViolationType;
  severity: AlertSeverity;
  confidence: number;
  metadata?: Record<string, unknown>;
  occurredAt: string;
}

export interface RiskState {
  sessionId: string;
  score: number;
  band: RiskBand;
  reasons: Array<{ type: ViolationType; delta: number; count: number }>;
  updatedAt: string;
}

export const RISK_WEIGHTS: Record<ViolationType, number> = {
  face_missing: 15,
  face_mismatch: 35,
  multiple_faces: 30,
  candidate_absent: 25,
  looking_away: 5,
  suspicious_head_movement: 8,
  talking: 8,
  microphone_activity: 6,
  browser_switch: 10,
  screen_switch: 10,
  browser_minimize: 10,
  fullscreen_exit: 10,
  copy_paste: 12,
  shortcut: 10,
  network_tamper: 20,
  device_disconnected: 25,
  phone_detected: 20,
  tablet_detected: 20,
  book_detected: 15,
  paper_detected: 15,
  calculator_detected: 15,
  smartwatch_detected: 20,
  earphones_detected: 15,
  external_monitor_detected: 25,
  usb_device_detected: 15,
  additional_person: 30,
  suspicious_object: 10
};

export function riskBand(score: number): RiskBand {
  if (score >= 80) return "critical";
  if (score >= 55) return "high";
  if (score >= 25) return "medium";
  return "low";
}
