export interface Command {
  id: string;
  name: string;
  activationPhrase: string;
  ip: string;
  port: number;
  payload: string;
  category: string;
  icon: string;
  color: string; // Tailwind color class or hex string
  autoExecute: boolean;
  mode: "local" | "cloud" | "hybrid";
  firebasePath: string;
  firebaseValue: string;
}

export interface CustomButton {
  id: string;
  name: string;
  icon: string;
  color: string;
  state: "ON" | "OFF" | null;
  commandId: string; // The Command ID associated with this button
  pageId: string; // For folders / pages of buttons
}

export interface FirebaseConnectionConfig {
  apiKey: string;
  projectId: string;
  appId: string;
  databaseUrl: string;
  collectionPath: string; // e.g. "garden/comandos" or doc reference
}

export interface LogEntry {
  id: string;
  timestamp: string;
  type: "UDP" | "FIREBASE" | "SYSTEM" | "GEMINI";
  message: string;
  status: "success" | "pending" | "fail";
}

export interface NetworkDevice {
  ip: string;
  device: string;
  rtt: string;
  status: "online" | "offline";
  protocol: string;
}
