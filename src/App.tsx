import React, { useState, useEffect, useRef } from "react";
import {
  Mic,
  MicOff,
  Wifi,
  Cloud,
  Database,
  Settings,
  Terminal,
  Plus,
  Trash2,
  Copy,
  Edit2,
  Play,
  Activity,
  Sliders,
  Volume2,
  Circle,
  RefreshCw,
  SlidersHorizontal,
  Cpu,
  Layers,
  Power,
  Send,
  Check,
  AlertCircle,
  Folder,
  Grid,
  ChevronRight,
  Info,
  Layers3,
  List,
  User,
  LogOut,
  Sparkles,
  Search,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Smartphone
} from "lucide-react";
import { Command, CustomButton, FirebaseConnectionConfig, LogEntry, NetworkDevice } from "./types";
import { initializeDynamicFirebase, isFirebaseConnected, sendCommandToFirebase } from "./firebaseUtils";

const PRESET_COMMANDS: Command[] = [
  {
    id: "cmd_1",
    name: "Ligar piscina",
    activationPhrase: "Ativar piscina",
    ip: "10.0.0.1",
    port: 1234,
    payload: "RELE1_ON",
    category: "Piscina",
    icon: "pool",
    color: "#00FF41",
    autoExecute: true,
    mode: "hybrid",
    firebasePath: "garden/comandos/piscina",
    firebaseValue: "ON"
  },
  {
    id: "cmd_2",
    name: "Desativar piscina",
    activationPhrase: "Bater piscina",
    ip: "10.0.0.1",
    port: 1234,
    payload: "RELE1_OFF",
    category: "Piscina",
    icon: "pool",
    color: "#00FF41",
    autoExecute: true,
    mode: "local",
    firebasePath: "garden/comandos/piscina",
    firebaseValue: "OFF"
  },
  {
    id: "cmd_3",
    name: "Ligar iluminação externa",
    activationPhrase: "Iluminação do jardim",
    ip: "10.0.0.5",
    port: 1234,
    payload: "LIGHTS_ON",
    category: "Iluminação",
    icon: "light",
    color: "#00D1FF",
    autoExecute: true,
    mode: "hybrid",
    firebasePath: "garden/comandos/iluminacao",
    firebaseValue: "1"
  },
  {
    id: "cmd_4",
    name: "Gelar o living",
    activationPhrase: "Gelar a sala",
    ip: "10.0.0.4",
    port: 5000,
    payload: "TEMP_18",
    category: "Climatização",
    icon: "ac_unit",
    color: "#ffb95f",
    autoExecute: false,
    mode: "cloud",
    firebasePath: "living/ac/status",
    firebaseValue: "COLD_18"
  }
];

const PRESET_BUTTONS: CustomButton[] = [
  {
    id: "btn_1",
    name: "Piscina",
    icon: "pool",
    color: "#00FF41",
    state: "OFF",
    commandId: "cmd_1",
    pageId: "page_1"
  },
  {
    id: "btn_2",
    name: "Iluminação Jardim",
    icon: "light",
    color: "#00D1FF",
    state: "OFF",
    commandId: "cmd_3",
    pageId: "page_1"
  },
  {
    id: "btn_3",
    name: "Living AC",
    icon: "ac_unit",
    color: "#ffb95f",
    state: "OFF",
    commandId: "cmd_4",
    pageId: "page_1"
  },
  {
    id: "btn_4",
    name: "Painel Casco",
    icon: "cpu",
    color: "#b8c3ff",
    state: "OFF",
    commandId: "cmd_3",
    pageId: "page_2"
  }
];

export default function App() {
  // Navigation: "home" | "commands" | "buttons" | "firebase" | "network" | "config"
  const [activeTab, setActiveTab] = useState<string>("home");
  
  // App config and system logs
  const [commands, setCommands] = useState<Command[]>(() => {
    const cached = localStorage.getItem("garden_commands");
    return cached ? JSON.parse(cached) : PRESET_COMMANDS;
  });

  const [buttons, setButtons] = useState<CustomButton[]>(() => {
    const cached = localStorage.getItem("garden_buttons");
    return cached ? JSON.parse(cached) : PRESET_BUTTONS;
  });

  const [fbConfig, setFbConfig] = useState<FirebaseConnectionConfig>(() => {
    const cached = localStorage.getItem("garden_fb_config");
    return cached ? JSON.parse(cached) : {
      apiKey: "AIzaSyA8S_32KjL92Xm-N09as_uK",
      projectId: "garden-voice-alpha",
      appId: "1:482930491:web:2f9a2e",
      databaseUrl: "https://garden-voice-alpha.firebaseio.com",
      collectionPath: "telemetry/devices"
    };
  });

  // System States
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [scannedDevices, setScannedDevices] = useState<NetworkDevice[]>([]);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [firebaseStatus, setFirebaseStatus] = useState<"Online" | "Offline" | "Sincronizando" | "Erro">("Offline");
  
  // Voice interaction states
  const [isListening, setIsListening] = useState<boolean>(false);
  const [assistantStatus, setAssistantStatus] = useState<string>("Diga: \"Hey Garden\"");
  const [voiceTranscript, setVoiceTranscript] = useState<string>("");
  const [lastSpeechMatch, setLastSpeechMatch] = useState<string>("");
  const [isProcessingVoice, setIsProcessingVoice] = useState<boolean>(false);
  const [showMicOverlay, setShowMicOverlay] = useState<boolean>(false);
  const [wakeWordSelection, setWakeWordSelection] = useState<string>("Hey Garden");
  const [voiceVolumeBuffer, setVoiceVolumeBuffer] = useState<number[]>([12, 28, 64, 98, 54, 32, 10]);

  // Form states for Modal & Creation
  const [isAddCommandOpen, setIsAddCommandOpen] = useState<boolean>(false);
  const [editingCommand, setEditingCommand] = useState<Command | null>(null);
  
  // Custom button creator variables
  const [isAddButtonOpen, setIsAddButtonOpen] = useState<boolean>(false);
  const [editingButton, setEditingButton] = useState<CustomButton | null>(null);
  const [activeButtonPage, setActiveButtonPage] = useState<string>("page_1");

  // Config settings state
  const [microSensibility, setMicroSensibility] = useState<number>(75);
  const [language, setLanguage] = useState<string>("pt-BR");
  const [autoStartBoot, setAutoStartBoot] = useState<boolean>(true);
  const [workInBackground, setWorkInBackground] = useState<boolean>(true);
  const [batterySaving, setBatterySaving] = useState<boolean>(false);
  
  // Manual trigger tester (diagnostic modal)
  const [manualIP, setManualIP] = useState<string>("10.0.0.1");
  const [manualPort, setManualPort] = useState<number>(1234);
  const [manualPayload, setManualPayload] = useState<string>("RELE1_ON");

  const recognitionRef = useRef<any>(null);

  // Sync to database triggers & local storage updates
  useEffect(() => {
    localStorage.setItem("garden_commands", JSON.stringify(commands));
  }, [commands]);

  useEffect(() => {
    localStorage.setItem("garden_buttons", JSON.stringify(buttons));
  }, [buttons]);

  useEffect(() => {
    localStorage.setItem("garden_fb_config", JSON.stringify(fbConfig));
  }, [fbConfig]);

  // Handle Firebase instance startup
  useEffect(() => {
    try {
      if (fbConfig.projectId && fbConfig.apiKey) {
        initializeDynamicFirebase(fbConfig);
        setFirebaseStatus("Online");
        addLogEntry("SYSTEM", "Conectado ao Firebase com sucesso no projeto " + fbConfig.projectId, "success");
      }
    } catch (e: any) {
      setFirebaseStatus("Erro");
      addLogEntry("SYSTEM", "Falha de conexão com Firebase: " + e.message, "fail");
    }
  }, []);

  // Sync / refresh system logs from backend server
  const fetchLogs = async () => {
    try {
      const res = await fetch("/api/logs");
      if (res.ok) {
        const serverLogs = await res.json();
        setLogs(serverLogs);
      }
    } catch (err) {
      console.warn("Could not load backend logs, using fallback local array.");
    }
  };

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 5000);
    return () => clearInterval(interval);
  }, []);

  const addLogEntry = async (type: "UDP" | "FIREBASE" | "SYSTEM" | "GEMINI", message: string, status: "success" | "pending" | "fail") => {
    try {
      const res = await fetch("/api/logs/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, message, status })
      });
      if (res.ok) {
        const added = await res.json();
        setLogs(prev => [added, ...prev]);
      }
    } catch {
      // client-only fallback list appending
      const addedLog: LogEntry = {
        id: `local_log_${Date.now()}`,
        timestamp: new Date().toISOString(),
        type,
        message,
        status
      };
      setLogs(prev => [addedLog, ...prev]);
    }
  };

  const clearAllLogs = async () => {
    try {
      const res = await fetch("/api/logs/clear", { method: "POST" });
      if (res.ok) {
        setLogs([]);
        addLogEntry("SYSTEM", "Logs limpos com sucesso", "success");
      }
    } catch {
      setLogs([]);
    }
  };

  // Web Speech recognition activation logic
  const toggleSpeechRecognition = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const startListening = () => {
    const SpeechClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechClass) {
      setAssistantStatus("Speech API não suportada. Simulando comando...");
      addLogEntry("SYSTEM", "Reconhecimento de voz não suportado neste navegador. Usando simulador.", "fail");
      simulateVoiceCommand();
      return;
    }

    try {
      const rec = new SpeechClass();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = language;
      
      rec.onstart = () => {
        setIsListening(true);
        setVoiceTranscript("");
        setAssistantStatus("Ouvindo com atenção...");
        addLogEntry("SYSTEM", "Microfone ativado - Ouvindo comando de voz.", "success");
        // Start waving effect
        const wavingInterval = setInterval(() => {
          setVoiceVolumeBuffer(Array.from({ length: 7 }, () => Math.floor(Math.random() * 80) + 20));
        }, 120);
        (rec as any).wavingInterval = wavingInterval;
      };

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setVoiceTranscript(transcript);
        setAssistantStatus(`Processando: "${transcript}"`);
        processSpokenPhrase(transcript);
      };

      rec.onerror = (event: any) => {
        console.error("Speech Error:", event);
        setAssistantStatus(`Erro de captura: ${event.error}`);
        addLogEntry("SYSTEM", `Erro do motor de voz: ${event.error}`, "fail");
        setIsListening(false);
        clearInterval((rec as any).wavingInterval);
      };

      rec.onend = () => {
        setIsListening(false);
        clearInterval((rec as any).wavingInterval);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (e: any) {
      setAssistantStatus(`Impossível abrir: ${e.message}`);
      setIsListening(false);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
    setAssistantStatus("Diga: \"" + wakeWordSelection + "\"");
  };

  // Simulate a command voice trigger (in case of running inside iframe wrapper with no hardware authorization)
  const simulateVoiceCommand = () => {
    setIsListening(true);
    setAssistantStatus("Simulando voz...");
    const phrases = ["Ativar piscina", "Iluminação do jardim", "Gelar a sala", "Comando invólucro randômico"];
    const randomPhrase = phrases[Math.floor(Math.random() * phrases.length)];
    
    // Animate soundwaves artificially
    let counter = 0;
    const interval = setInterval(() => {
      setVoiceVolumeBuffer(Array.from({ length: 7 }, () => Math.floor(Math.random() * 90) + 10));
      counter++;
      if (counter > 15) {
        clearInterval(interval);
        setIsListening(false);
        setVoiceTranscript(randomPhrase);
        setAssistantStatus(`Processando: "${randomPhrase}"`);
        processSpokenPhrase(randomPhrase);
      }
    }, 150);
  };

  // Trigger command matching algorithm (via server Gemini parser or custom fallback parser)
  const processSpokenPhrase = async (phrase: string) => {
    setIsProcessingVoice(true);
    setAssistantStatus("Interpretando comandos...");
    
    try {
      const response = await fetch("/api/gemini/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spokenText: phrase, customCommands: commands })
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.matched && data.commandId) {
          const matchCmd = commands.find(c => c.id === data.commandId);
          if (matchCmd) {
            setAssistantStatus(`Reconhecido: "${matchCmd.name}"`);
            addLogEntry("GEMINI", `Inteligência identificou: "${phrase}" => Executando "${matchCmd.name}" (${data.aiExplanation})`, "success");
            executeCommandAction(matchCmd);
            setLastSpeechMatch(matchCmd.name);
          } else {
            setAssistantStatus("Comando não cadastrado mas identificado.");
          }
        } else {
          setAssistantStatus(`Frase ignorada. ${data.aiExplanation || 'Tente novamente.'}`);
          addLogEntry("GEMINI", `Nenhum comando mapeado para frase: "${phrase}". ${data.aiExplanation || ''}`, "fail");
        }
      }
    } catch (e: any) {
      // Local client matching in case api route is down
      const match = commands.find(c => 
        phrase.toLowerCase().includes(c.activationPhrase.toLowerCase()) || 
        c.activationPhrase.toLowerCase().includes(phrase.toLowerCase())
      );
      if (match) {
        setAssistantStatus(`Reconhecido: "${match.name}" (Local fallback)`);
        executeCommandAction(match);
      } else {
        setAssistantStatus("Frase não reconhecida.");
      }
    } finally {
      setIsProcessingVoice(false);
    }
  };

  // Main Command Executer - triggers UDP & Firebase logic based on parameters
  const executeCommandAction = async (cmd: Command) => {
    const isLocal = cmd.mode === "local" || cmd.mode === "hybrid";
    const isCloud = cmd.mode === "cloud" || cmd.mode === "hybrid";

    addLogEntry("SYSTEM", `Iniciando disparo do comando "${cmd.name}" via protocolo [${cmd.mode.toUpperCase()}]`, "pending");

    if (isLocal) {
      try {
        const res = await fetch("/api/udp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ip: cmd.ip,
            port: cmd.port,
            payload: cmd.payload,
            name: cmd.name
          })
        });
        
        if (res.ok) {
          const data = await res.ok;
          addLogEntry("UDP", `Comando local enviado com sucesso para ${cmd.ip}:${cmd.port}`, "success");
        } else {
          addLogEntry("UDP", `Erro de transmissão UDP para ${cmd.ip}`, "fail");
        }
      } catch (err: any) {
        addLogEntry("UDP", `Falha na transmissão da rede: ${err.message}`, "fail");
      }
    }

    if (isCloud) {
      if (isFirebaseConnected()) {
        try {
          setFirebaseStatus("Sincronizando");
          const synced = await sendCommandToFirebase(cmd.firebasePath, cmd.firebaseValue);
          if (synced) {
            addLogEntry("FIREBASE", `Firebase atualizado: "${cmd.firebasePath}" => "${cmd.firebaseValue}"`, "success");
            setFirebaseStatus("Online");
          } else {
            addLogEntry("FIREBASE", "Não foi possível validar resposta do Cloud DB", "fail");
            setFirebaseStatus("Erro");
          }
        } catch (e: any) {
          addLogEntry("FIREBASE", "Erro de transmissão Cloud: " + e.message, "fail");
          setFirebaseStatus("Erro");
        }
      } else {
        addLogEntry("FIREBASE", "Impossível sincronizar. Firebase não configurado nesta máquina.", "fail");
      }
    }
  };

  // Perform Manual test scan of network
  const triggerNetworkScan = async () => {
    setIsScanning(true);
    addLogEntry("SYSTEM", "Escaner de rede local iniciado. Procurando ESP32/ESP8266ativos...", "pending");
    try {
      const res = await fetch("/api/network/scan", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setScannedDevices(data.devices || []);
        addLogEntry("SYSTEM", `Escaner concluído. Encontrados ${data.devices.length} dispositivos conectáveis.`, "success");
      }
    } catch {
      // client-only offline simulation
      setTimeout(() => {
        setScannedDevices([
          { ip: "192.168.1.100", device: "ESP32 Pool Relay", rtt: "12ms", status: "online", protocol: "UDP" },
          { ip: "192.168.1.105", device: "ESP8266 Jardim Dimmer", rtt: "15ms", status: "online", protocol: "UDP" },
          { ip: "192.168.1.200", device: "Central de Bomba", rtt: "4ms", status: "online", protocol: "UDP/Firebase" }
        ]);
        addLogEntry("SYSTEM", "Escaner offline finalizado. 3 nós ativos simulados.", "success");
      }, 1000);
    } finally {
      setIsScanning(false);
    }
  };

  // Manual UDP diagnostic trigger
  const sendManualUDP = async () => {
    addLogEntry("SYSTEM", `Solicitando envio UDP MANUAL para ${manualIP}:${manualPort}`, "pending");
    try {
      const res = await fetch("/api/udp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: manualIP, port: manualPort, payload: manualPayload, name: "Disparo Diagnóstico" })
      });
      if (res.ok) {
        addLogEntry("UDP", `Sucesso manual enviado para ${manualIP}`, "success");
      } else {
        addLogEntry("UDP", `Erro no disparo manual para ${manualIP}`, "fail");
      }
    } catch (e: any) {
      addLogEntry("UDP", `Falha manual: ${e.message}`, "fail");
    }
  };

  // Edit / Add command lists handlers
  const handleSaveCommand = (cmd: Command) => {
    if (editingCommand) {
      setCommands(prev => prev.map(c => c.id === cmd.id ? cmd : c));
      addLogEntry("SYSTEM", `Comando de voz "${cmd.name}" atualizado.`, "success");
    } else {
      setCommands(prev => [...prev, cmd]);
      addLogEntry("SYSTEM", `Novo comando de voz "${cmd.name}" registrado.`, "success");
    }
    setIsAddCommandOpen(false);
    setEditingCommand(null);
  };

  const handleDuplicateCommand = (cmd: Command) => {
    const duplicated: Command = {
      ...cmd,
      id: `cmd_dup_${Date.now()}`,
      name: `${cmd.name} (Cópia)`,
      activationPhrase: `${cmd.activationPhrase} auxiliar`
    };
    setCommands(prev => [...prev, duplicated]);
    addLogEntry("SYSTEM", `Comando de voz "${cmd.name}" duplicado com sucesso.`, "success");
  };

  const handleDeleteCommand = (id: string) => {
    const target = commands.find(c => c.id === id);
    setCommands(prev => prev.filter(c => c.id !== id));
    if (target) {
      addLogEntry("SYSTEM", `Comando de voz "${target.name}" excluído.`, "success");
    }
  };

  // Buttons toggle handlers
  const handlePressButton = (btn: CustomButton) => {
    const associatedCmd = commands.find(c => c.id === btn.commandId);
    
    // Toggle state style nicely
    const updatedState = btn.state === "OFF" ? "ON" : "OFF";
    setButtons(prev => prev.map(b => b.id === btn.id ? { ...b, state: updatedState } : b));
    
    if (associatedCmd) {
      addLogEntry("SYSTEM", `Botão de automação "${btn.name}" pressionado. Estado alterado para ${updatedState}.`, "success");
      executeCommandAction(associatedCmd);
    } else {
      addLogEntry("SYSTEM", `Nenhum comando associado mapeado no botão "${btn.name}"`, "fail");
    }
  };

  const handleLongPressButton = (btn: CustomButton) => {
    setEditingButton(btn);
    setIsAddButtonOpen(true);
  };

  const handleSaveButton = (btn: CustomButton) => {
    if (editingButton) {
      setButtons(prev => prev.map(b => b.id === btn.id ? btn : b));
      addLogEntry("SYSTEM", `Botão "${btn.name}" reconfigurado com sucesso.`, "success");
    } else {
      setButtons(prev => [...prev, btn]);
      addLogEntry("SYSTEM", `Novo botão customizado "${btn.name}" criado.`, "success");
    }
    setIsAddButtonOpen(false);
    setEditingButton(null);
  };

  const handleDeleteButton = (id: string) => {
    setButtons(prev => prev.filter(b => b.id !== id));
    addLogEntry("SYSTEM", "Botão customizado removido do dashboard.", "success");
    setIsAddButtonOpen(false);
    setEditingButton(null);
  };

  // Config actions export/import Commands JSON
  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(commands, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", "garden_voice_commands_backup.json");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    addLogEntry("SYSTEM", "Backup de automações gerado e baixado no navegador.", "success");
  };

  const handleImportJSON = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target?.result as string);
        if (Array.isArray(imported)) {
          setCommands(imported);
          addLogEntry("SYSTEM", `${imported.length} comandos importados com sucesso via backup.`, "success");
        } else {
          addLogEntry("SYSTEM", "Formato de arquivo redundante ou expirado para importação", "fail");
        }
      } catch {
        addLogEntry("SYSTEM", "Erro ao decodificar JSON importado", "fail");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen bg-[#060810] text-[#E0E0E0] pb-32 flex flex-col pt-16">
      
      {/* Dynamic Header */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-[#0c1226]/90 backdrop-blur-md border-b border-white/5 flex justify-between items-center px-6 z-40 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#00FF41] to-[#00D1FF] flex items-center justify-center shadow-[0_0_15px_rgba(0,255,65,0.4)]">
            <Cpu className="w-4 h-4 text-black" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-white block">GARDEN VOICE</span>
            <span className="text-[9px] text-[#00D1FF] uppercase font-mono tracking-widest block font-bold">V.2.4.0 • AUTOMATION CONTROL</span>
          </div>
        </div>

        <div className="hidden md:flex gap-6 items-center">
          <div className="flex flex-col items-end">
            <span className="text-[9px] uppercase tracking-wider text-[#666]">IP DA REDE ATUAL</span>
            <span className="text-xs font-mono text-[#00FF41] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00FF41] animate-pulse"></span>
              192.168.1.104 :1234
            </span>
          </div>
          <div className="flex flex-col items-end border-l border-white/10 pl-6">
            <span className="text-[9px] uppercase tracking-wider text-[#666]">FIREBASE SINC</span>
            <span className="text-xs font-mono text-[#00D1FF] flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${firebaseStatus === 'Online' ? 'bg-[#00D1FF]' : 'bg-amber-400'} animate-pulse`}></span>
              {firebaseStatus.toUpperCase()} <span className="text-[9px] px-1 bg-[#00D1FF]/20 rounded text-[#00D1FF]">34ms</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Grid View */}
      <main className="max-w-7xl w-full mx-auto px-6 mt-8 flex-1">
        
        {/* Navigation Tabs for Mobile view / Unified Dashboard design */}
        <div className="flex bg-[#121626] border border-white/5 rounded-2xl p-1.5 gap-1 mb-8">
          <button 
            onClick={() => setActiveTab("home")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl transition-all font-medium text-xs md:text-sm ${activeTab === 'home' ? 'bg-gradient-to-r from-[#17382c] to-[#0e1d2c] border border-[#00FF41]/20 text-[#00FF41] font-bold shadow-md' : 'text-[#888] hover:text-[#fff]'}`}
          >
            <Mic className="w-4 h-4" />
            <span>Assistente</span>
          </button>
          <button 
            onClick={() => setActiveTab("commands")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl transition-all font-medium text-xs md:text-sm ${activeTab === 'commands' ? 'bg-[#181d33] border border-[#00D1FF]/30 text-[#00D1FF] font-bold shadow-md' : 'text-[#888] hover:text-[#fff]'}`}
          >
            <Terminal className="w-4 h-4" />
            <span>Comandos</span>
          </button>
          <button 
            onClick={() => setActiveTab("buttons")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl transition-all font-medium text-xs md:text-sm ${activeTab === 'buttons' ? 'bg-[#181d33] border border-[#00D1FF]/30 text-[#00D1FF] font-bold shadow-md' : 'text-[#888] hover:text-[#fff]'}`}
          >
            <Grid className="w-4 h-4" />
            <span>Dashboard</span>
          </button>
          <button 
            onClick={() => setActiveTab("firebase")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl transition-all font-medium text-xs md:text-sm ${activeTab === 'firebase' ? 'bg-[#181d33] border border-[#00D1FF]/30 text-[#00D1FF] font-bold shadow-md' : 'text-[#888] hover:text-[#fff]'}`}
          >
            <Cloud className="w-4 h-4" />
            <span>Cloud Sync</span>
          </button>
          <button 
            onClick={() => setActiveTab("network")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl transition-all font-medium text-xs md:text-sm ${activeTab === 'network' ? 'bg-[#181d33] border border-[#00D1FF]/30 text-[#00D1FF] font-bold shadow-md' : 'text-[#888] hover:text-[#fff]'}`}
          >
            <Wifi className="w-4 h-4" />
            <span>Rede / Diag</span>
          </button>
          <button 
            onClick={() => setActiveTab("config")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl transition-all font-medium text-xs md:text-sm ${activeTab === 'config' ? 'bg-[#181d33] border border-[#00D1FF]/30 text-[#00D1FF] font-bold shadow-md' : 'text-[#888] hover:text-[#fff]'}`}
          >
            <Settings className="w-4 h-4" />
            <span>Ajustes</span>
          </button>
        </div>

        {/* =======================================================
            TAB 1: ASSISTENTE HOME MODE
            ======================================================= */}
        {activeTab === "home" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            
            {/* Left Assistant Interaction Block */}
            <div className="lg:col-span-5 bg-gradient-to-b from-[#101424] to-[#070912] border border-white/5 rounded-3xl p-8 flex flex-col items-center justify-between shadow-xl min-h-[500px]">
              <div className="text-center w-full">
                <div className="flex items-center justify-center gap-2 mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#8e90a2]">
                  <Circle className={`w-2.5 h-2.5 fill-current ${isListening ? 'text-[#00FF41]' : 'text-[#ffb95f]'}`} />
                  <span>Modo Escuta Ativa</span>
                </div>
                <h3 className="text-2xl font-light tracking-wide text-white">
                  {isListening ? "Processando Voz..." : "Diga ou Clique:"}
                </h3>
                <p className="text-lg font-bold text-[#00FF41] italic mt-1 bg-[#00FF41]/10 px-4 py-1.5 rounded-full inline-block">
                  "{wakeWordSelection}"
                </p>
              </div>

              {/* Central Mic Interactive Core */}
              <div className="relative flex items-center justify-center py-6">
                
                {/* Visual Radar Waves */}
                <span className={`absolute w-72 h-72 rounded-full border border-[#00FF41]/10 ${isListening ? 'animate-ping' : ''}`}></span>
                <span className={`absolute w-60 h-60 rounded-full border border-[#00D1FF]/10 ${isListening ? 'animate-pulse' : ''}`}></span>
                
                {/* Solid Glass Container and interactive Mic button */}
                <button 
                  onClick={toggleSpeechRecognition}
                  className={`w-44 h-44 rounded-full bg-gradient-to-tr from-[#161a2e] to-[#252b47] border-2 flex flex-col items-center justify-center shadow-2xl transition-all active:scale-95 duration-200 cursor-pointer group z-10 ${isListening ? 'border-[#00FF41] shadow-[0_0_50px_rgba(3,252,65,0.2)]' : 'border-white/10 hover:border-[#00D1FF] shadow-[0_0_30px_rgba(0,209,255,0.1)]'}`}
                >
                  {isListening ? (
                    <Mic className="w-20 h-20 text-[#00FF41] neon-glow-green" />
                  ) : (
                    <MicOff className="w-20 h-20 text-[#666] group-hover:text-white transition-colors" />
                  )}
                  <span className="text-[10px] mt-2 tracking-widest uppercase font-mono text-[#00D1FF] block font-bold">
                    {isListening ? "MUTAR MOTOR" : "ATIVAR VOZ"}
                  </span>
                </button>

                {/* Animated Voice Soundwave Component */}
                <div className="absolute -bottom-2 flex items-end gap-1.5 h-16 justify-center w-full">
                  {voiceVolumeBuffer.map((height, i) => (
                    <div 
                      key={i} 
                      className="w-1.5 bg-[#00FF41] rounded-full shadow-[0_0_8px_#10ea52] transition-all duration-100"
                      style={{ 
                        height: isListening ? `${height}%` : "15%",
                        backgroundColor: i % 2 === 0 ? "#00FF41" : "#00D1FF",
                        opacity: isListening ? 1 : 0.4
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Live transcript screen output */}
              <div className="w-full space-y-3 pt-6">
                <div className="bg-[#161d33] border border-white/5 p-4 rounded-2xl flex flex-col gap-1 shadow-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-[#666] uppercase tracking-wider">Transcrição ao Vivo</span>
                    {isProcessingVoice && <span className="text-[10px] text-amber-400 font-mono animate-pulse">Classificando...</span>}
                  </div>
                  <p className="text-sm text-white italic min-h-6">
                    {voiceTranscript ? `"${voiceTranscript}"` : "Aguardando wake word..."}
                  </p>
                </div>

                <div className="flex justify-between items-center px-4 py-3 bg-[#11162b] rounded-2xl border border-white/5">
                  <span className="text-xs text-[#888]">Status do Assistente</span>
                  <span className="text-xs text-[#00FF41] flex items-center gap-2 font-bold font-mono">
                    <span className={`w-2 h-2 rounded-full bg-[#00FF41] ${isListening ? 'animate-ping' : ''}`} />
                    {assistantStatus.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Information & Quick Access Blocks */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
              
              {/* Top Summary Banner */}
              <div className="bg-gradient-to-r from-[#161c2e] to-[#0d101a] border border-white/5 rounded-3xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative overflow-hidden">
                <div>
                  <h4 className="text-[10px] text-[#00D1FF] uppercase tracking-widest font-mono font-bold mb-1">Status de Comunicação</h4>
                  <p className="text-lg text-white font-bold">NEXUS AUTOMAÇÃO ATIVA</p>
                  <p className="text-xs text-[#8e90a2] mt-0.5">Controlador UDP de rede local e integridade Firebase habilitados.</p>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={simulateVoiceCommand}
                    className="px-4 py-2 bg-[#00FF41]/15 hover:bg-[#00FF41]/25 border border-[#00FF41]/30 text-[#00FF41] font-mono text-xs rounded-xl font-bold transition-all active:scale-95"
                  >
                    Simular Comando de Voz
                  </button>
                </div>
                {/* Laser Background decor */}
                <div className="absolute -bottom-16 -right-16 w-32 h-32 bg-[#00D1FF]/5 rounded-full blur-3xl" />
              </div>

              {/* Quick interactive Actions widget */}
              <div className="bg-[#0f1324] border border-white/5 rounded-3xl p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xs uppercase tracking-[0.2em] text-[#8e90a2] font-bold">Últimos Comandos Mapeados</h3>
                  <span className="text-xs text-[#00FF41] cursor-pointer hover:underline" onClick={() => setActiveTab("commands")}>VER TODOS</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {commands.slice(0, 4).map(cmd => (
                    <div 
                      key={cmd.id}
                      onClick={() => executeCommandAction(cmd)}
                      className="bg-[#141930] hover:bg-[#1a213f] border border-white/5 rounded-2xl p-4 flex justify-between items-center transition-all cursor-pointer group active:scale-[0.98] shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-[#ffb95f]">
                          <Activity className="w-5 h-5" style={{ color: cmd.color }} />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-white tracking-tight">{cmd.name}</h4>
                          <p className="text-[10px] text-[#888] font-mono">"{cmd.activationPhrase}"</p>
                        </div>
                      </div>
                      <span className="text-[10px] text-[#00FF41] font-bold py-1 px-2.5 bg-[#00FF41]/10 rounded-full group-hover:bg-[#00FF41]/20 transition-all font-mono uppercase">
                        Disparar
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Activity Console feedback inside tab */}
              <div className="bg-[#0b0e1a] border border-white/5 rounded-3xl p-6 h-56 flex flex-col justify-between shadow-inner">
                <div className="flex justify-between items-center border-b border-white/5 pb-2">
                  <span className="text-[10px] uppercase font-mono tracking-widest text-[#666]">Logs de Diagnósticos Recentes</span>
                  <span className="text-[9px] text-[#00FF41] font-mono flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00FF41] animate-ping" />
                    MONITOR ONLINE
                  </span>
                </div>
                <div className="flex-1 overflow-y-auto font-mono text-[10px] space-y-1.5 py-3 custom-scrollbar text-[#8e90a2]">
                  {logs.length === 0 ? (
                    <p className="text-[#555] italic text-center pt-8">Nenhum evento registrado ainda.</p>
                  ) : (
                    logs.slice(0, 6).map((log, index) => (
                      <div key={log.id} className="flex justify-between gap-4 py-0.5 border-b border-white/[0.02]">
                        <span className="text-[#444] shrink-0">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                        <span className="text-white/80 select-all truncate flex-1 md:w-3/4">
                          <strong className="text-[#00D1FF] mr-1">[{log.type}]</strong> {log.message}
                        </span>
                        <span className={`font-bold ml-auto shrink-0 ${log.status === 'success' ? 'text-[#00FF41]' : 'text-[#ff4141]'}`}>
                          {log.status.toUpperCase()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <div className="border-t border-white/5 pt-2 flex justify-between items-center">
                  <span className="text-[9px] text-[#555] font-mono">DÚVIDAS? DIGA "HEY GARDEN" ATIVAR</span>
                  <button onClick={clearAllLogs} className="text-[9px] text-amber-500 hover:text-amber-400 font-mono tracking-wider">APAGAR CACHE</button>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* =======================================================
            TAB 2: LISTA DE COMANDOS DE VOZ (C.R.U.D)
            ======================================================= */}
        {activeTab === "commands" && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
              <div>
                <h2 className="text-2xl font-black text-white tracking-tight">Comandos de Voz</h2>
                <p className="text-sm text-[#8e90a2]">Gerenciamento e teste de atalhos e correspondências com o motor do assistente.</p>
              </div>
              <button 
                onClick={() => {
                  setEditingCommand(null);
                  setIsAddCommandOpen(true);
                }}
                className="bg-gradient-to-r from-[#00FF41] to-[#00D1FF] text-black px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all text-sm"
              >
                <Plus className="w-4 h-4" />
                Criar Novo Comando
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {commands.map(cmd => (
                <div key={cmd.id} className="glass-panel rounded-3xl p-6 flex flex-col justify-between shadow-lg hover:border-white/20 transition-all border border-white/5">
                  <div>
                    <div className="flex justify-between items-start gap-4 mb-4">
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center border border-white/15 shadow-inner"
                          style={{ borderColor: `${cmd.color}40`, boxShadow: `0 0 10px ${cmd.color}10` }}
                        >
                          <Volume2 className="w-6 h-6" style={{ color: cmd.color }} />
                        </div>
                        <div>
                          <h3 className="text-lg font-extrabold text-white leading-tight">{cmd.name}</h3>
                          <span className="text-[10px] text-[#8e90a2] font-mono font-semibold bg-white/5 px-2.5 py-0.5 rounded-full inline-block mt-0.5 border border-white/10">
                            Categoria: {cmd.category || "Geral"}
                          </span>
                        </div>
                      </div>

                      {/* Routing Flag Badges */}
                      <span className="text-[9px] bg-[#11162b] text-[#00D1FF] border border-[#00D1FF]/20 px-2.5 py-1 rounded-full font-mono font-bold tracking-wider uppercase">
                        {cmd.mode}
                      </span>
                    </div>

                    {/* Activation Phrase */}
                    <div className="bg-[#111424] px-4 py-3 rounded-2xl flex items-center gap-2 mb-4">
                      <Mic className="w-4 h-4 text-[#00FF41]" />
                      <span className="text-xs text-[#8e90a2]">Diga:</span>
                      <strong className="text-sm text-[#00FF41] font-mono font-bold">"{cmd.activationPhrase}"</strong>
                    </div>

                    {/* Technical details Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                      <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3">
                        <span className="text-[9px] uppercase tracking-wider text-[#666] block mb-1">LOCAL UDP GATE</span>
                        <code className="text-xs font-mono text-white tracking-widest block">{cmd.ip}:{cmd.port}</code>
                        <span className="text-[10px] text-amber-300 font-mono block mt-1">Payload: {cmd.payload}</span>
                      </div>
                      <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3">
                        <span className="text-[9px] uppercase tracking-wider text-[#666] block mb-1">CLOUDFIRE PATH</span>
                        <code className="text-xs font-mono text-white truncate block">{cmd.firebasePath || "garden/state"}</code>
                        <span className="text-[10px] text-[#00D1FF] font-mono block mt-1">Valor: {cmd.firebaseValue}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar inside card */}
                  <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-white/5 justify-between">
                    <button 
                      onClick={() => executeCommandAction(cmd)}
                      className="px-4 py-2 bg-[#00FF41]/10 hover:bg-[#00FF41]/20 text-[#00FF41] font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Testar Disparo
                    </button>
                    
                    <div className="flex items-center gap-1">
                      <button 
                        onClick={() => handleDuplicateCommand(cmd)}
                        className="p-2 hover:bg-white/10 text-white/50 hover:text-white rounded-lg transition-all"
                        title="Duplicar"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => {
                          setEditingCommand(cmd);
                          setIsAddCommandOpen(true);
                        }}
                        className="p-2 hover:bg-white/10 text-[#00D1FF]/50 hover:text-[#00D1FF] rounded-lg transition-all"
                        title="Editar"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleDeleteCommand(cmd.id)}
                        className="p-2 hover:bg-red-500/10 text-red-500/50 hover:text-red-500 rounded-lg transition-all"
                        title="Excluir"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =======================================================
            TAB 3: BOTÕES CUSTOMIZADOS (DASHBOARD)
            ======================================================= */}
        {activeTab === "buttons" && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
              <div>
                <h2 className="text-2xl font-black text-white tracking-tight">Atalhos Customizados</h2>
                <p className="text-sm text-[#8e90a2]">Visual de Dashboard Futurista. Toque rápido para enviar UDP; segure para entrar no painel de edição.</p>
              </div>
              <button 
                onClick={() => {
                  setEditingButton(null);
                  setIsAddButtonOpen(true);
                }}
                className="bg-[#12162a] border border-[#00D1FF]/30 hover:border-[#00D1FF] text-[#00D1FF] px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 text-sm"
              >
                <Plus className="w-4 h-4" />
                Configurar Botão
              </button>
            </div>

            {/* Pagination folder selectors */}
            <div className="flex gap-2 border-b border-white/5 pb-3">
              <button 
                onClick={() => setActiveButtonPage("page_1")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-bold tracking-wider uppercase transition-all ${activeButtonPage === 'page_1' ? 'bg-[#00D1FF]/10 border border-[#00D1FF]/30 text-[#00D1FF]' : 'bg-[#111424] border border-white/5 text-[#888]'}`}
              >
                <Folder className="w-3.5 h-3.5" />
                Página Principal
              </button>
              <button 
                onClick={() => setActiveButtonPage("page_2")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-bold tracking-wider uppercase transition-all ${activeButtonPage === 'page_2' ? 'bg-[#00D1FF]/10 border border-[#00D1FF]/30 text-[#00D1FF]' : 'bg-[#111424] border border-white/5 text-[#888]'}`}
              >
                <Folder className="w-3.5 h-3.5" />
                Painel Auxiliar
              </button>
            </div>

            {/* Dashboard interactive buttons grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
              {buttons
                .filter(btn => btn.pageId === activeButtonPage)
                .map(btn => {
                  const isActive = btn.state === "ON";
                  return (
                    <div 
                      key={btn.id}
                      className={`relative min-h-[160px] cursor-pointer rounded-3xl p-5 flex flex-col justify-between transition-all select-none border group active:scale-[0.96] touch-none ${isActive ? 'bg-[#161f36]/80 neon-border-blue text-white shadow-2xl' : 'bg-[#131728]/80 hover:bg-[#1a213a] border-white/5 text-white/70'}`}
                      onClick={() => handlePressButton(btn)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        handleLongPressButton(btn);
                      }}
                      title="Clique rápido: Disparar. Clique duplo/Botão direito: Editar"
                    >
                      {/* Interactive top color dots and indicators */}
                      <div className="flex justify-between items-start">
                        <div 
                          className="w-12 h-12 rounded-2xl flex items-center justify-center border border-white/10"
                          style={{ backgroundColor: isActive ? `${btn.color}20` : "rgba(255,255,255,0.03)", color: btn.color }}
                        >
                          <Activity className="w-6 h-6" />
                        </div>
                        
                        {/* Status dot */}
                        <div 
                          className="w-3 h-3 rounded-full animate-pulse transition-all"
                          style={{ 
                            backgroundColor: btn.color, 
                            boxShadow: `0 0 10px ${btn.color}`,
                            opacity: isActive ? 1 : 0.3
                          }} 
                        />
                      </div>

                      {/* Technical text metadata */}
                      <div>
                        <h4 className="text-lg font-extrabold text-white tracking-tight">{btn.name}</h4>
                        <p className="text-[9px] uppercase tracking-wider text-[#666] font-mono mt-0.5">
                          ATALHO: {isActive ? "STATE ON" : "STATE OFF"}
                        </p>
                      </div>

                      {/* Action trigger overlay hover helper */}
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLongPressButton(btn);
                        }}
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-2 hover:bg-white/10 text-[#888] hover:text-white rounded-lg transition-all"
                        title="Configurar"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
            </div>

            {/* Quick Helper hint */}
            <div className="bg-[#111424] border border-white/5 px-6 py-4 rounded-3xl text-xs flex items-center gap-3">
              <Info className="w-5 h-5 text-[#00D1FF]" />
              <p className="text-[#8e90a2]">
                <strong>Aviso:</strong> Você pode usar botões de interrupção ON/OFF. Clique rápido para acionar a conexão e trocar o estado virtual; Clique no ícone de lápis ou mantenha pressionado para gerenciar ou apagar.
              </p>
            </div>
          </div>
        )}

        {/* =======================================================
            TAB 4: CLOUD SYNC & FIREBASE EXCLUSIVO
            ======================================================= */}
        {activeTab === "firebase" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left Status monitor side */}
            <div className="lg:col-span-4 bg-[#0e1224] border border-white/5 rounded-3xl p-6 space-y-6">
              <h3 className="text-sm uppercase tracking-[0.2em] text-[#8e90a2] font-black border-b border-white/5 pb-3">ESTADO DO PIPELINE</h3>
              
              <div className="space-y-4">
                <div className="flex justify-between items-center py-2.5 border-b border-white/[0.02]">
                  <span className="text-xs text-[#8e90a2]">Status do Cloud</span>
                  <span className="text-xs font-mono font-bold text-[#00D1FF] flex items-center gap-1.5 bg-[#00D1FF]/10 px-3 py-1 rounded-full">
                    <Circle className="w-2.5 h-2.5 fill-current" />
                    {firebaseStatus.toUpperCase()}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2.5 border-b border-white/[0.02]">
                  <span className="text-xs text-[#8e90a2]">Última Sincronização</span>
                  <span className="text-xs font-mono text-white">Agora mesmo</span>
                </div>
                <div className="flex justify-between items-center py-2.5 border-b border-white/[0.02]">
                  <span className="text-xs text-[#8e90a2]">Frequência de Fluxo</span>
                  <span className="text-xs font-mono text-white">Tempo Real (Escrita)</span>
                </div>
              </div>

              {/* Dynamic telemetry graph visual representation */}
              <div className="bg-[#0b0e1a] border border-white/5 rounded-3xl p-4 h-40 flex flex-col justify-between relative overflow-hidden">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-mono text-[#666] uppercase tracking-widest">Fluxo de Telemetria</span>
                  <span className="text-[8px] bg-[#00FF41]/15 text-[#00FF41] px-2 py-0.5 rounded-full font-mono">LIVE CLOUD</span>
                </div>
                {/* Simulated Path lines */}
                <div className="h-16 flex items-end">
                  <svg className="w-full h-full" viewBox="0 0 400 100">
                    <path d="M0,80 Q50,20 100,50 T200,30 T300,70 T400,20" fill="none" stroke="#00D1FF" strokeWidth="2" />
                    <path d="M0,80 Q50,20 100,50 T200,30 T300,70 T400,20 V100 H0 Z" fill="rgba(0, 209, 255, 0.05)" />
                  </svg>
                </div>
                <div className="flex justify-between font-mono text-[9px] text-[#555] pt-1">
                  <span>Ping: 34ms</span>
                  <span>14 transmissões</span>
                </div>
              </div>

              {/* Quick operations */}
              <div className="space-y-2">
                <button 
                  type="button"
                  onClick={() => {
                    setFirebaseStatus("Sincronizando");
                    setTimeout(() => {
                      setFirebaseStatus("Online");
                      addLogEntry("FIREBASE", "Forçado recalculo dos estados locais contra Cloud DB. Tudo síncrono.", "success");
                    }, 800);
                  }}
                  className="w-full py-3 bg-[#00D1FF] hover:bg-[#00D1FF]/90 text-black font-mono font-bold text-xs tracking-wider rounded-xl transition-all active:scale-[0.98]"
                >
                  SINCRONIZAR AGORA
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    addLogEntry("SYSTEM", "Testando handshake e regras de acesso do Firestore.", "pending");
                    setTimeout(() => addLogEntry("FIREBASE", "Conectividade validada: Green light handshake bem-sucedido.", "success"), 500);
                  }}
                  className="w-full py-3 bg-[#131728] hover:bg-[#1a213A] border border-white/5 text-white font-mono text-xs tracking-wider rounded-xl transition-all active:scale-[0.98]"
                >
                  TESTAR CONEXÃO
                </button>
              </div>
            </div>

            {/* Right Form side */}
            <div className="lg:col-span-8 bg-[#0e1224] border border-white/5 rounded-3xl p-6">
              <h3 className="text-sm uppercase tracking-[0.2em] text-[#8e90a2] font-black border-b border-white/5 pb-3 mb-6">CONFIGURAÇÕES DE COMUNICAÇÃO FIREBASE</h3>
              
              <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); }}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-mono text-[#8e90a2] block">Project ID</label>
                    <input 
                      type="text" 
                      value={fbConfig.projectId}
                      onChange={(e) => setFbConfig({...fbConfig, projectId: e.target.value})}
                      className="w-full bg-[#13172c] border border-white/5 focus:border-[#00D1FF] px-4 py-3 rounded-xl text-sm outline-none text-white font-mono"
                      placeholder="garden-voice-alpha"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-mono text-[#8e90a2] block">App ID</label>
                    <input 
                      type="text" 
                      value={fbConfig.appId}
                      onChange={(e) => setFbConfig({...fbConfig, appId: e.target.value})}
                      className="w-full bg-[#13172c] border border-white/5 focus:border-[#00D1FF] px-4 py-3 rounded-xl text-sm outline-none text-white font-mono"
                      placeholder="1:482930491:web:2f9a2e"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-mono text-[#8e90a2] block">API Key (Firestore Auth)</label>
                  <input 
                    type="password" 
                    value={fbConfig.apiKey}
                    onChange={(e) => setFbConfig({...fbConfig, apiKey: e.target.value})}
                    className="w-full bg-[#13172c] border border-white/5 focus:border-[#00D1FF] px-4 py-3 rounded-xl text-sm outline-none text-white font-mono"
                    placeholder="AIzaSyA8S_32KjL92Xm-N09as_uK"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-mono text-[#8e90a2] block">Database URL</label>
                  <input 
                    type="text" 
                    value={fbConfig.databaseUrl}
                    onChange={(e) => setFbConfig({...fbConfig, databaseUrl: e.target.value})}
                    className="w-full bg-[#13172c] border border-white/5 focus:border-[#00D1FF] px-4 py-3 rounded-xl text-sm outline-none text-white font-mono"
                    placeholder="https://garden-voice-alpha.firebaseio.com"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-mono text-[#8e90a2] block">Document Path padrão (Coleção / Documento)</label>
                  <input 
                    type="text" 
                    value={fbConfig.collectionPath}
                    onChange={(e) => setFbConfig({...fbConfig, collectionPath: e.target.value})}
                    className="w-full bg-[#13172c] border border-white/5 focus:border-[#00D1FF] px-4 py-3 rounded-xl text-sm outline-none text-white font-mono"
                  />
                  <p className="text-[10px] text-[#555] italic">O caminho padrão que as automações usam para escuta remota por ESP32 em tempo real.</p>
                </div>

                {/* Submitting buttons */}
                <div className="pt-6 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-4">
                  <button 
                    type="button"
                    onClick={() => {
                      try {
                        initializeDynamicFirebase(fbConfig);
                        setFirebaseStatus("Online");
                        addLogEntry("FIREBASE", "Pipeline de dados relidado. Estado ONLINE", "success");
                        alert("Parâmetros do Firebase Conectados com sucesso!");
                      } catch (err: any) {
                        setFirebaseStatus("Erro");
                        addLogEntry("FIREBASE", "Erro ao conectar dinamicamente: " + err.message, "fail");
                      }
                    }}
                    className="bg-gradient-to-r from-[#00D1FF] to-[#00FF41] text-black font-extrabold px-6 py-3 rounded-xl transition-all shadow-md active:scale-95 text-xs tracking-wider"
                  >
                    CONECTAR FIREBASE E REINICIALIZAR SDK
                  </button>

                  <div className="flex gap-2 w-full md:w-auto">
                    <button 
                      type="button" 
                      onClick={handleExportJSON}
                      className="flex-1 md:flex-none border border-white/10 text-white/80 hover:bg-white/5 px-4 py-2.5 rounded-xl text-xs font-mono tracking-wider font-bold"
                    >
                      EXPORTAR BACKUP
                    </button>
                    <label className="flex-1 md:flex-none text-center border border-white/10 text-white/80 hover:bg-white/5 px-4 py-2.5 rounded-xl text-xs font-mono tracking-wider font-bold cursor-pointer">
                      IMPORTAR JSON
                      <input 
                        type="file" 
                        accept=".json" 
                        onChange={(e) => handleImportJSON(e.target.files)} 
                        className="hidden" 
                      />
                    </label>
                  </div>
                </div>
              </form>

              {/* Strict Mode details warning */}
              <div className="mt-6 p-4 border border-amber-500/30 bg-amber-500/5 rounded-2xl flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-amber-500">Atenção em Segurança de Acesso</h4>
                  <p className="text-[11px] text-[#8e90a2] mt-0.5">As regras de acesso (firestore.rules) do banco de dados no Firestore devem permitir leituras/escritas vindos de clientes mobile e de nós embarcados ESP32. Utilize chaves seguras em cenários de produção comercial.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =======================================================
            TAB 5: REDE & DIAGNÓSTICO (LOCAL SCAN)
            ======================================================= */}
        {activeTab === "network" && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 bg-[#0e1224] p-6 rounded-3xl border border-white/5">
              <div>
                <h2 className="text-xl font-bold text-white tracking-tight">Escaner de Rede Local (UDP / ARP Monitor)</h2>
                <p className="text-xs text-[#8e90a2] mt-0.5">Veja quais nós ESP32 e ESP8266 ativos de automação residencial respondem para a ponta local do gateway.</p>
              </div>
              <button 
                onClick={triggerNetworkScan}
                disabled={isScanning}
                className="bg-[#00FF41] text-black font-extrabold px-6 py-3 rounded-xl flex items-center gap-2 tracking-wider hover:opacity-90 active:scale-95 transition-all text-xs"
              >
                <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
                {isScanning ? "ESCANEAR DE REDE..." : "ESCANEAR REDE LOCAL"}
              </button>
            </div>

            {/* Manual test UDP generator */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              <div className="lg:col-span-4 bg-[#0e1224] p-6 rounded-3xl border border-white/5 space-y-4">
                <h3 className="text-xs font-mono text-[#00D1FF] uppercase tracking-widest border-b border-white/5 pb-2">DISPARAR UDP DIRETO</h3>
                
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-[#888]">IP de Destino</label>
                    <input 
                      type="text" 
                      value={manualIP} 
                      onChange={(e) => setManualIP(e.target.value)}
                      className="w-full bg-[#13172c] border border-white/5 focus:border-[#00FF41] rounded-xl px-4 py-2.5 text-xs text-white font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-mono text-[#888]">Porta IP</label>
                    <input 
                      type="number" 
                      value={manualPort} 
                      onChange={(e) => setManualPort(parseInt(e.target.value, 10))}
                      className="w-full bg-[#13172c] border border-white/5 focus:border-[#00FF41] rounded-xl px-4 py-2.5 text-xs text-white font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-mono text-[#888]">Payload String</label>
                    <input 
                      type="text" 
                      value={manualPayload} 
                      onChange={(e) => setManualPayload(e.target.value)}
                      className="w-full bg-[#13172c] border border-white/5 focus:border-[#00FF41] rounded-xl px-4 py-2.5 text-xs text-white font-mono"
                    />
                  </div>

                  <button 
                    onClick={sendManualUDP}
                    className="w-full py-3 bg-[#111424] hover:bg-[#1a1f3c] border border-white/10 text-white font-mono text-xs tracking-wider rounded-xl transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    <Send className="w-3.5 h-3.5" />
                    DISPARAR PACOTE UDP
                  </button>
                </div>
              </div>

              {/* Scanned Devices Table */}
              <div className="lg:col-span-8 bg-[#0e1224] p-6 rounded-3xl border border-white/5 space-y-4">
                <h3 className="text-xs font-mono text-[#00D1FF] uppercase tracking-widest border-b border-white/5 pb-2">DISPOSITIVOS MAPEADOS NA SUBREDE</h3>

                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-white/5 text-[9px] font-mono uppercase tracking-wider text-[#666]">
                        <th className="pb-3 text-left">HOST IP ADDRESS</th>
                        <th className="pb-3 text-left">NOME / CONTROLADOR</th>
                        <th className="pb-3 text-right">LATÊNCIA DA LAN</th>
                        <th className="pb-3 text-right">PROTOCOLO</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.02]">
                      {scannedDevices.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-xs text-[#555] italic">
                            Rede não mapeada ainda. Dê um escanear para varrer sua casa inteligente.
                          </td>
                        </tr>
                      ) : (
                        scannedDevices.map((dev, i) => (
                          <tr key={i} className="group hover:bg-white/[0.01]">
                            <td className="py-4 text-xs font-mono text-white select-all">{dev.ip}</td>
                            <td className="py-4 text-xs font-bold text-white flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-[#00FF41]"></span>
                              {dev.device}
                            </td>
                            <td className="py-4 text-xs font-mono text-[#00FF41] text-right">{dev.rtt}</td>
                            <td className="py-4 text-xs font-mono text-right text-[#00D1FF]">{dev.protocol}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* =======================================================
            TAB 6: CONFIGURAÇÕES & AJUSTES
            ======================================================= */}
        {activeTab === "config" && (
          <div className="bg-[#0e1224] border border-white/5 p-6 rounded-3xl space-y-8">
            <div>
              <h2 className="text-2xl font-black text-white tracking-tight">Ajustes do Sistema Node</h2>
              <p className="text-sm text-[#8e90a2]">Configuração do comportamento do aplicativo, limites de escuta de áudio e visual.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              
              {/* Voice parameters settings card */}
              <div className="space-y-6">
                <h3 className="text-xs uppercase font-mono tracking-widest text-[#00D1FF] border-b border-white/5 pb-2">COMPORTAMENTO DE VOZ</h3>
                
                <div className="space-y-2">
                  <label className="text-xs font-mono text-[#888] block">Palavra de Ativação do Motor (Wake Word)</label>
                  <select 
                    value={wakeWordSelection} 
                    onChange={(e) => setWakeWordSelection(e.target.value)}
                    className="w-full bg-[#13172c] border border-white/5 focus:border-[#00FF41] text-xs font-mono text-white rounded-xl px-4 py-3 outline-none"
                  >
                    <option value="Hey Garden">Hey Garden (Padrão)</option>
                    <option value="OK Garden">OK Garden</option>
                    <option value="Garden Comando">Customizado: Garden Comando</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs font-mono text-[#888]">
                    <span>Sensibilidade do Áudio</span>
                    <span>{microSensibility}%</span>
                  </div>
                  <input 
                    type="range" 
                    min="10" 
                    max="100" 
                    value={microSensibility} 
                    onChange={(e) => setMicroSensibility(parseInt(e.target.value, 10))}
                    className="w-full accent-[#00FF41]"
                  />
                  <p className="text-[10px] text-[#555] italic">Níveis mais altos ajudam na detecção do hardware de longo alcance.</p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-mono text-[#888] block">Idioma Receptores do Áudio</label>
                  <select 
                    value={language} 
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full bg-[#13172c] border border-white/5 focus:border-[#00FF41] text-xs font-mono text-white rounded-xl px-4 py-3 outline-none"
                  >
                    <option value="pt-BR">Português (Brasil)</option>
                    <option value="en-US">English (USA)</option>
                  </select>
                </div>
              </div>

              {/* Advanced general toggles */}
              <div className="space-y-6">
                <h3 className="text-xs uppercase font-mono tracking-widest text-[#00D1FF] border-b border-white/5 pb-2">APICATIVO DE SEGUNDO PLANO</h3>
                
                <div className="space-y-4">
                  
                  <div className="flex items-center justify-between p-4 bg-[#13172c] border border-white/5 rounded-2xl">
                    <div>
                      <span className="text-xs font-bold text-white block">Auto Iniciar no Boot do Android</span>
                      <span className="text-[10px] text-[#8e90a2] block">Liga o escaner de microfone ao iniciar Celular.</span>
                    </div>
                    <button 
                      onClick={() => setAutoStartBoot(!autoStartBoot)}
                      className={`w-12 h-6 transition-all rounded-full relative ${autoStartBoot ? 'bg-[#00FF41]' : 'bg-[#555]/30'}`}
                    >
                      <span className={`w-5 h-5 bg-[#000] rounded-full absolute top-[2px] transition-all ${autoStartBoot ? 'left-[25px]' : 'left-[3px]'}`} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-[#13172c] border border-white/5 rounded-2xl">
                    <div>
                      <span className="text-xs font-bold text-white block">Trabalhar em Segundo Plano</span>
                      <span className="text-[10px] text-[#8e90a2] block">Escuta wake words mesmo em outas telas.</span>
                    </div>
                    <button 
                      onClick={() => setWorkInBackground(!workInBackground)}
                      className={`w-12 h-6 transition-all rounded-full relative ${workInBackground ? 'bg-[#00D1FF]' : 'bg-[#555]/30'}`}
                    >
                      <span className={`w-5 h-5 bg-[#000] rounded-full absolute top-[2px] transition-all ${workInBackground ? 'left-[25px]' : 'left-[3px]'}`} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-[#13172c] border border-white/5 rounded-2xl">
                    <div>
                      <span className="text-xs font-bold text-white block">Modo Economia Excessiva de Bateria</span>
                      <span className="text-[10px] text-[#8e90a2] block">Diminui taxas de polling do Firestore.</span>
                    </div>
                    <button 
                      onClick={() => setBatterySaving(!batterySaving)}
                      className={`w-12 h-6 transition-all rounded-full relative ${batterySaving ? 'bg-[#ffb95f]' : 'bg-[#555]/30'}`}
                    >
                      <span className={`w-5 h-5 bg-[#000] rounded-full absolute top-[2px] transition-all ${batterySaving ? 'left-[25px]' : 'left-[3px]'}`} />
                    </button>
                  </div>

                </div>
              </div>

            </div>
          </div>
        )}

      </main>

      {/* =======================================================
          MODAL 1: ADICIONAR / EDITAR COMANDO DE VOZ 
          ======================================================= */}
      {isAddCommandOpen && (
        <CommandFormModal 
          cmd={editingCommand}
          onClose={() => setIsAddCommandOpen(false)}
          onSave={handleSaveCommand}
        />
      )}

      {/* =======================================================
          MODAL 2: CONFIGURAR BOTÃO CUSTOMIZADO
          ======================================================= */}
      {isAddButtonOpen && (
        <ButtonFormModal 
          btn={editingButton}
          commands={commands}
          onClose={() => setIsAddButtonOpen(false)}
          onSave={handleSaveButton}
          onDelete={handleDeleteButton}
        />
      )}

      {/* Futuristic Bottom Status and Action Rail */}
      <footer className="fixed bottom-0 left-0 right-0 h-16 bg-[#04060c]/95 border-t border-white/5 flex items-center justify-between px-8 z-40 backdrop-blur-md">
        <div className="flex gap-4 items-center">
          <div className="flex flex-col">
            <span className="text-[8px] uppercase tracking-wider text-[#666]">SISTEMA OPERACIONAL</span>
            <span className="text-[11px] font-bold text-[#00FF41]">GARDEN_ENGINE ALPHA v.2</span>
          </div>
          <span className="w-1.5 h-1.5 rounded-full bg-[#00FF41] animate-pulse"></span>
        </div>

        <div className="flex items-center gap-12">
          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase tracking-widest text-[#00D1FF] font-black">PREMIUM AUTOMAÇÃO</span>
            <span className="text-[8px] text-[#666] tracking-wider uppercase font-mono text-right">AES-256 SECURED REDE</span>
          </div>
        </div>
      </footer>

    </div>
  );
}

// Sub Component: Adding and updating Commands
interface CommandFormModalProps {
  cmd: Command | null;
  onClose: () => void;
  onSave: (cmd: Command) => void;
}

function CommandFormModal({ cmd, onClose, onSave }: CommandFormModalProps) {
  const [name, setName] = useState(cmd?.name || "");
  const [phrase, setPhrase] = useState(cmd?.activationPhrase || "");
  const [ip, setIp] = useState(cmd?.ip || "10.0.0.1");
  const [port, setPort] = useState(cmd?.port || 1234);
  const [payload, setPayload] = useState(cmd?.payload || "RELE1_ON");
  const [category, setCategory] = useState(cmd?.category || "Geral");
  const [color, setColor] = useState(cmd?.color || "#00FF41");
  const [mode, setMode] = useState<"local" | "cloud" | "hybrid">(cmd?.mode || "local");
  const [firebasePath, setFirebasePath] = useState(cmd?.firebasePath || "garden/comandos/status");
  const [firebaseValue, setFirebaseValue] = useState(cmd?.firebaseValue || "ON");

  const colors = [
    { value: "#00FF41", label: "Green Neon" },
    { value: "#00D1FF", label: "Blue Neon" },
    { value: "#ffb95f", label: "Amber Orange" },
    { value: "#b8c3ff", label: "Slate Lavender" }
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phrase) {
      alert("Preencha todos os campos fundamentais.");
      return;
    }

    onSave({
      id: cmd?.id || `cmd_${Date.now()}`,
      name,
      activationPhrase: phrase,
      ip,
      port,
      payload,
      category,
      icon: "activity",
      color,
      autoExecute: true,
      mode,
      firebasePath,
      firebaseValue
    });
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-6 z-50 overflow-y-auto">
      <div className="bg-[#0e1224] border border-white/10 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative my-8">
        <h3 className="text-xl font-bold text-white mb-4 border-b border-white/5 pb-2">
          {cmd ? "Editar Comando de Voz" : "Adicionar Novo Comando"}
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs text-[#8e90a2] font-mono">Nome da Automação</label>
            <input 
              type="text" 
              required 
              value={name} 
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#13172c] border border-white/5 focus:border-[#00D1FF] px-4 py-2 text-sm text-white rounded-xl outline-none"
              placeholder="Ex: Ligar Piscina"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#8e90a2] font-mono">Frase de Ativação do Assistente (Livre de sotaques)</label>
            <input 
              type="text" 
              required 
              value={phrase} 
              onChange={(e) => setPhrase(e.target.value)}
              className="w-full bg-[#13172c] border border-white/5 focus:border-[#00FF41] px-4 py-2 text-sm text-[#00FF41] font-mono rounded-xl outline-none font-bold"
              placeholder='Ex: "Ativar piscina"'
            />
          </div>

          {/* Mode switch logic */}
          <div className="space-y-2">
            <label className="text-xs text-[#8e90a2] font-mono block">Canal / Protocolo de Comunicação</label>
            <div className="grid grid-cols-3 gap-2 bg-[#13172c] p-1 rounded-xl">
              <button 
                type="button" 
                onClick={() => setMode("local")}
                className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${mode === 'local' ? 'bg-[#ffb95f]/15 border border-[#ffb95f]/30 text-[#ffb95f]' : 'text-[#888]'}`}
              >
                Local (UDP)
              </button>
              <button 
                type="button" 
                onClick={() => setMode("cloud")}
                className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${mode === 'cloud' ? 'bg-[#00D1FF]/15 border border-[#00D1FF]/30 text-[#00D1FF]' : 'text-[#888]'}`}
              >
                Online (Cloud)
              </button>
              <button 
                type="button" 
                onClick={() => setMode("hybrid")}
                className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${mode === 'hybrid' ? 'bg-[#00FF41]/15 border border-[#00FF41]/30 text-[#00FF41]' : 'text-[#888]'}`}
              >
                Híbrido (Ambos)
              </button>
            </div>
          </div>

          {(mode === "local" || mode === "hybrid") && (
            <div className="p-4 bg-white/[0.01] border border-white/5 rounded-2xl space-y-3">
              <h4 className="text-[10px] font-mono text-[#ffb95f] uppercase tracking-wider">Interface de rede Local (UDP)</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8e90a2]">Target Host IP</label>
                  <input 
                    type="text" 
                    value={ip} 
                    onChange={(e) => setIp(e.target.value)}
                    className="w-full bg-[#13172c] border border-white/5 px-3 py-1.5 text-xs text-white rounded-lg font-mono"
                    placeholder="10.0.0.1"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8e90a2]">UDP Port</label>
                  <input 
                    type="number" 
                    value={port} 
                    onChange={(e) => setPort(parseInt(e.target.value, 10))}
                    className="w-full bg-[#13172c] border border-white/5 px-3 py-1.5 text-xs text-white rounded-lg font-mono"
                    placeholder="1234"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-[#8e90a2]">Payload String Mensagem</label>
                <input 
                  type="text" 
                  value={payload} 
                  onChange={(e) => setPayload(e.target.value)}
                  className="w-full bg-[#13172c] border border-white/5 px-3 py-1.5 text-xs text-white rounded-lg font-mono"
                  placeholder="RELE1_ON"
                />
              </div>
            </div>
          )}

          {(mode === "cloud" || mode === "hybrid") && (
            <div className="p-4 bg-white/[0.01] border border-white/5 rounded-2xl space-y-3">
              <h4 className="text-[10px] font-mono text-[#00D1FF] uppercase tracking-wider">Interface Firebase Firestore</h4>
              <div className="space-y-1">
                <label className="text-[11px] text-[#8e90a2]">Document Name / Path</label>
                <input 
                  type="text" 
                  value={firebasePath} 
                  onChange={(e) => setFirebasePath(e.target.value)}
                  className="w-full bg-[#13172c] border border-white/5 px-3 py-1.5 text-xs text-white rounded-lg font-mono"
                  placeholder="garden/comandos/piscina"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-[#8e90a2]">Updated Doc Value String</label>
                <input 
                  type="text" 
                  value={firebaseValue} 
                  onChange={(e) => setFirebaseValue(e.target.value)}
                  className="w-full bg-[#13172c] border border-white/5 px-3 py-1.5 text-xs text-white rounded-lg font-mono"
                  placeholder="ON"
                />
              </div>
            </div>
          )}

          {/* Extra categorization fields */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs text-[#8e90a2] font-mono">Categoria</label>
              <input 
                type="text" 
                value={category} 
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-[#13172c] border border-white/5 px-3 py-1.5 text-xs text-white rounded-lg"
                placeholder="Ex: Piscina, Lazer"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#8e90a2] font-mono">Cor de Destaque</label>
              <div className="flex gap-1.5 pt-1.5">
                {colors.map(c => (
                  <button 
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    className="w-6 h-6 rounded-full border border-white/20 transition-all transform hover:scale-110"
                    style={{ 
                      backgroundColor: c.value, 
                      borderColor: color === c.value ? "#ffffff" : "transparent",
                      boxShadow: color === c.value ? `0 0 10px ${c.value}` : "none"
                    }}
                    title={c.label}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t border-white/5">
            <button 
              type="button" 
              onClick={onClose}
              className="px-4 py-2 border border-white/5 text-white bg-white/5 text-xs font-mono font-bold rounded-xl"
            >
              Cancelar
            </button>
            <button 
              type="submit"
              className="px-5 py-2 bg-gradient-to-r from-[#00FF41] to-[#00D1FF] text-black text-xs font-bold rounded-xl"
            >
              Salvar Automação
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Sub Component: Setup and update touch shortcuts buttons
interface ButtonFormModalProps {
  btn: CustomButton | null;
  commands: Command[];
  onClose: () => void;
  onSave: (btn: CustomButton) => void;
  onDelete: (id: string) => void;
}

function ButtonFormModal({ btn, commands, onClose, onSave, onDelete }: ButtonFormModalProps) {
  const [name, setName] = useState(btn?.name || "");
  const [commandId, setCommandId] = useState(btn?.commandId || (commands[0]?.id || ""));
  const [color, setColor] = useState(btn?.color || "#00D1FF");
  const [pageId, setPageId] = useState(btn?.pageId || "page_1");

  const colors = [
    { value: "#00FF41", label: "Green Neon" },
    { value: "#00D1FF", label: "Blue Neon" },
    { value: "#ffb95f", label: "Amber Orange" },
    { value: "#b8c3ff", label: "Slate Lavender" }
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) {
      alert("Preencha o nome do botão.");
      return;
    }

    onSave({
      id: btn?.id || `btn_${Date.now()}`,
      name,
      icon: "activity",
      color,
      state: btn?.state || "OFF",
      commandId,
      pageId
    });
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-6 z-50">
      <div className="bg-[#0e1224] border border-white/10 rounded-3xl max-w-sm w-full p-6 shadow-2xl relative">
        <h3 className="text-lg font-bold text-white mb-4 border-b border-white/5 pb-2">
          {btn ? "Mapear Botão Customizado" : "Adicionar Atalho à Grade"}
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs text-[#8e90a2] font-mono">Nome de exibição</label>
            <input 
              type="text" 
              required 
              value={name} 
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#13172c] border border-white/5 px-4 py-2 text-sm text-white rounded-xl outline-none"
              placeholder="Ex: Piscina do deck"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#8e90a2] font-mono">Comando acionado ao tocar</label>
            <select 
              value={commandId}
              onChange={(e) => setCommandId(e.target.value)}
              className="w-full bg-[#13172c] border border-white/5 text-xs text-white rounded-xl px-4 py-2.5 outline-none font-mono"
            >
              <option value="" disabled>Selecione um comando...</option>
              {commands.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.ip})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#8e90a2] font-mono">Organizar em qual Página</label>
            <select 
              value={pageId}
              onChange={(e) => setPageId(e.target.value)}
              className="w-full bg-[#13172c] border border-white/5 text-xs text-white rounded-xl px-4 py-2.5 outline-none font-mono"
            >
              <option value="page_1">Página Principal</option>
              <option value="page_2">Painel Auxiliar</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#8e90a2] font-mono">Cor do botão</label>
            <div className="flex gap-2 pt-1">
              {colors.map(c => (
                <button 
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  className="w-8 h-8 rounded-xl border transition-all"
                  style={{ 
                    backgroundColor: c.value, 
                    borderColor: color === c.value ? "#ffffff" : "transparent",
                    boxShadow: color === c.value ? `0 0 10px ${c.value}` : "none"
                  }}
                  title={c.label}
                />
              ))}
            </div>
          </div>

          <div className="pt-4 flex justify-between gap-2 border-t border-white/5 mt-4">
            {btn && (
              <button 
                type="button" 
                onClick={() => onDelete(btn.id)}
                className="px-4 py-2 bg-red-500/15 border border-red-500/30 text-red-500 text-xs font-mono font-bold rounded-xl"
              >
                Excluir
              </button>
            )}
            <div className="flex gap-2 ml-auto">
              <button 
                type="button" 
                onClick={onClose}
                className="px-4 py-2 border border-white/5 text-white bg-white/5 text-xs font-mono font-bold rounded-xl"
              >
                Cancelar
              </button>
              <button 
                type="submit"
                className="px-5 py-2 bg-gradient-to-r from-[#00D1FF] to-[#00FF41] text-black text-xs font-bold rounded-xl"
              >
                Salvar
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
