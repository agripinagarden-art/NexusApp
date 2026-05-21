import { Command, CustomButton, FirebaseConnectionConfig } from "./types";

export const CATEGORIES = [
  "Iluminação",
  "Climatização",
  "Segurança",
  "Jardim & Piscina",
  "Áudio & Vídeo",
  "Outros",
];

export const INITIAL_COMMANDS: Command[] = [
  {
    id: "cmd_piscina",
    name: "Ligar Piscina",
    activationPhrase: "ativar piscina",
    ip: "192.168.1.100",
    port: 1234,
    payload: "RELE1_ON",
    category: "Jardim & Piscina",
    icon: "waves",
    color: "#22c55e", // Green
    autoExecute: true,
    mode: "hybrid",
    firebasePath: "garden/comandos/piscina",
    firebaseValue: "ON",
  },
  {
    id: "cmd_ac",
    name: "Gelar Sala",
    activationPhrase: "gelar sala",
    ip: "192.168.1.101",
    port: 5000,
    payload: "AC_COOL_18",
    category: "Climatização",
    icon: "snowflake",
    color: "#3b82f6", // Blue
    autoExecute: true,
    mode: "local",
    firebasePath: "living/ac/status",
    firebaseValue: "COOL_18",
  },
  {
    id: "cmd_garagem",
    name: "Abrir Garagem",
    activationPhrase: "abrir garagem",
    ip: "192.168.1.215",
    port: 8888,
    payload: "GATE_ACTIVATE",
    category: "Segurança",
    icon: "lock-open",
    color: "#f59e0b", // Amber/Yellow
    autoExecute: true,
    mode: "hybrid",
    firebasePath: "garage/door/control",
    firebaseValue: "OPEN",
  },
];

export const INITIAL_BUTTONS: CustomButton[] = [
  {
    id: "btn_1",
    name: "Ligar Piscina",
    icon: "groove",
    color: "#22c55e",
    state: "OFF",
    commandId: "cmd_piscina",
    pageId: "page_main",
  },
  {
    id: "btn_2",
    name: "Gelar Sala AC",
    icon: "snowflake",
    color: "#3b82f6",
    state: "OFF",
    commandId: "cmd_ac",
    pageId: "page_main",
  },
  {
    id: "btn_3",
    name: "Toggle Garagem",
    icon: "key",
    color: "#f59e0b",
    state: "OFF",
    commandId: "cmd_garagem",
    pageId: "page_main",
  },
  {
    id: "btn_4",
    name: "Regador Jardim",
    icon: "droplet",
    color: "#06b6d4", // Teal
    state: null,
    commandId: "cmd_piscina", // trigger pool command or custom
    pageId: "page_garden",
  },
];

export const DEFAULT_FIREBASE_CONFIG: FirebaseConnectionConfig = {
  apiKey: "AIzaSyA88S_32KjL92Xm-N09as_uK",
  projectId: "garden-voice-nexus",
  appId: "1:482930491:web:2f9a2e",
  databaseUrl: "https://garden-voice-nexus.firebaseio.com",
  collectionPath: "telemetry/v1/core_nodes",
};
