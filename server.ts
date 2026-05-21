import express from "express";
import path from "path";
import dgram from "dgram";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

// Middleware for parsing JSON and text
app.use(express.json());

// Command execution logs cached in-memory on the server
interface LogEntry {
  id: string;
  timestamp: string;
  type: "UDP" | "FIREBASE" | "SYSTEM" | "GEMINI";
  message: string;
  status: "success" | "pending" | "fail";
}
const commandLogs: LogEntry[] = [
  {
    id: "log_1",
    timestamp: new Date(Date.now() - 30000).toISOString(),
    type: "SYSTEM",
    message: "Garden Voice Automation system node initialized.",
    status: "success",
  },
];

// Lazy Gemini API Client Initializer
let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is required to execute AI parsing");
    }
    geminiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return geminiClient;
}

// REST API endpoint to send UDP messages
app.post("/api/udp/send", (req, res) => {
  const { ip, port, payload, name } = req.body;

  if (!ip || !port || !payload) {
    return res.status(400).json({ error: "Missing destination IP, Port, or Payload" });
  }

  const portNumber = parseInt(port, 10);
  if (isNaN(portNumber)) {
    return res.status(400).json({ error: "Invalid Port number" });
  }

  const client = dgram.createSocket("udp4");
  const messageBuffer = Buffer.from(payload);

  client.send(messageBuffer, 0, messageBuffer.length, portNumber, ip, (err) => {
    client.close();

    const timestamp = new Date().toISOString();
    if (err) {
      const log: LogEntry = {
        id: `log_${Date.now()}`,
        timestamp,
        type: "UDP",
        message: `Failed sending UDP [${payload}] to ${ip}:${portNumber} - ${err.message}`,
        status: "fail",
      };
      commandLogs.push(log);
      return res.status(500).json({ success: false, error: err.message });
    } else {
      const log: LogEntry = {
        id: `log_${Date.now()}`,
        timestamp,
        type: "UDP",
        message: `UDP packet sent successfully to ${ip}:${portNumber} [${payload}] for command: "${name || 'Unnamed'}"`,
        status: "success",
      };
      commandLogs.push(log);
      return res.json({ success: true, message: `Payload '${payload}' sent to ${ip}:${portNumber}` });
    }
  });
});

// Fetch system logs
app.get("/api/logs", (req, res) => {
  res.json(commandLogs);
});

// Clear system logs
app.post("/api/logs/clear", (req, res) => {
  commandLogs.length = 0;
  res.json({ success: true });
});

// Helper to push a manual log entry
app.post("/api/logs/add", (req, res) => {
  const { type, message, status } = req.body;
  const newLog: LogEntry = {
    id: `log_${Date.now()}`,
    timestamp: new Date().toISOString(),
    type: type || "SYSTEM",
    message: message || "",
    status: status || "success",
  };
  commandLogs.push(newLog);
  res.json(newLog);
});

// REST API Endpoint for Gemini Smart Command Interpreter
app.post("/api/gemini/parse", async (req, res) => {
  const { spokenText, customCommands } = req.body;

  if (!spokenText) {
    return res.status(400).json({ error: "Missing spoken text parameter" });
  }

  try {
    const aiClient = getGeminiClient();

    // We build a context-based instruction for Gemini to check if it matches any of user's registered phrases,
    // or if it can determine semantic similarity to trigger a command.
    const commandsListStr = JSON.stringify(customCommands || []);

    const promptText = `
Given the spoken voice input: "${spokenText}"
And the user's registered local automation commands:
${commandsListStr}

Please analyze if the spoken text refers to or intends to activate any of these commands.
Usually the voice trigger phrase (activationPhrase) is spoken.
For example, if activationPhrase is "Ativar piscina" or "piscina" and spoken input is "Ligue a piscina" or "Ativar piscina", it's a MATCH.

Examine the meanings in Portuguese.
If it is a match, return a JSON response of the exact matched command.
If it is not a direct match check if it is highly semantically similar to any command name or activation phrase.
If yes, return it.

Format your response EXACTLY as a JSON object with two fields:
- "matched": boolean
- "commandId": string (or null if no match)
- "aiExplanation": string (brief message in Portuguese explaining why or suggesting what was matched)

Do not include markdown blocks like \`\`\`json. Just raw text JSON.
`;

    const response = await aiClient.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptText,
      config: {
        responseMimeType: "application/json",
      }
    });

    const resultText = response.text || "{}";
    const cleanedText = resultText.replace(/```json/g, "").replace(/```/g, "").trim();
    const resultObj = JSON.parse(cleanedText);

    // Save logs of Gemini processing
    commandLogs.push({
      id: `log_gemini_${Date.now()}`,
      timestamp: new Date().toISOString(),
      type: "GEMINI",
      message: `AI parsing triggered for: "${spokenText}". Match: ${resultObj.matched ? 'YES (' + resultObj.commandId + ')' : 'NO'}. explanation: "${resultObj.aiExplanation}"`,
      status: resultObj.matched ? "success" : "fail",
    });

    res.json(resultObj);
  } catch (error: any) {
    console.error("Gemini parse failed:", error);
    // Graceful fallback to simple javascript matching to keep system functioning
    // if API key is not present or limit exceeded.
    const cleanSpoken = spokenText.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    let fallbackMatchObj: any = { matched: false, commandId: null, aiExplanation: "Modo simplificado (Offline/Sem chave de IA)." };

    if (customCommands && Array.isArray(customCommands)) {
      for (const cmd of customCommands) {
        const p1 = (cmd.activationPhrase || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const p2 = (cmd.name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (cleanSpoken.includes(p1) || p1.includes(cleanSpoken) || cleanSpoken.includes(p2)) {
          fallbackMatchObj = {
            matched: true,
            commandId: cmd.id,
            aiExplanation: `Correspondência exata local para "${cmd.name}"`,
          };
          break;
        }
      }
    }

    res.json(fallbackMatchObj);
  }
});

// Simulated UDP network scanner
app.post("/api/network/scan", (req, res) => {
  // Simulate scanning typical home automation ranges
  const devices = [
    { ip: "192.168.1.100", device: "ESP32 Pool Relay Controller", rtt: "8ms", status: "online", protocol: "UDP" },
    { ip: "192.168.1.101", device: "ESP8266 Living Room AC Dimmer", rtt: "12ms", status: "online", protocol: "UDP/Firebase" },
    { ip: "192.168.1.105", device: "ESP32 Security Gates Relay", rtt: "15ms", status: "online", protocol: "UDP" },
    { ip: "192.168.1.110", device: "ESP32 Server Rack Power Strip", rtt: "4ms", status: "online", protocol: "UDP/Firebase" },
    { ip: "192.168.1.200", device: "Garden Pump Sensor", rtt: "32ms", status: "online", protocol: "UDP" },
    { ip: "192.168.1.215", device: "Garage Door ESP8266 Controller", rtt: "24ms", status: "online", protocol: "UDP" }
  ];

  commandLogs.push({
    id: `log_scan_${Date.now()}`,
    timestamp: new Date().toISOString(),
    type: "SYSTEM",
    message: `Network UDP scan completed. 6 active automation nodes cataloged.`,
    status: "success",
  });

  res.json({ success: true, devices });
});

// Setup Vite & App routes
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // Serve HTML
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Garden Voice Automation running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
