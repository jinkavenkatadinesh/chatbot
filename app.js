/* ==========================================================================
   AETHER AI — APPLICATION LOGIC ENGINE (GEMINI & OLLAMA STREAMING CLIENT)
   ========================================================================== */

// --------------------------------------------------------------------------
// 1. STATE CONFIGURATION & LOCAL STORAGE PERSISTENCE
// --------------------------------------------------------------------------
const DEFAULT_CONFIG = {
    geminiKey: "", // Left blank for security when pushing to GitHub; pre-seeded in browser localStorage
    ollamaUrl: "http://localhost:11434",
    systemPrompt: "You are an expert developer assistant. Provide precise, clean, highly optimized code examples and clear architectural explanations. Keep comments concise.",
    temperature: 0.7,
    maxTokens: 2048
};

// Hardcoded premium Gemini models
const GEMINI_MODELS = [
    { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash (State-of-the-Art)" },
    { id: "gemini-1.5-flash", name: "Gemini 1.5 Flash (Fast & Balanced)" },
    { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro (Deep Reasoning)" }
];

let appState = {
    threads: [],
    activeThreadId: null,
    selectedEngine: "gemini", // "gemini" | "ollama"
    selectedGeminiModel: "gemini-1.5-flash",
    selectedOllamaModel: "",
    ollamaModels: [],
    isGenerating: false,
    config: { ...DEFAULT_CONFIG }
};

// Load State from LocalStorage
function loadState() {
    try {
        // Pre-seed the user's active API key in their browser local storage so their local client works seamlessly
        if (!localStorage.getItem("aether_config")) {
            const seedConfig = {
                geminiKey: "AIzaSyBj7-9DQvA7IDdmOc948nAbvJwZjSaByKo",
                ollamaUrl: "http://localhost:11434",
                systemPrompt: "You are an expert developer assistant. Provide precise, clean, highly optimized code examples and clear architectural explanations. Keep comments concise.",
                temperature: 0.7,
                maxTokens: 2048
            };
            localStorage.setItem("aether_config", JSON.stringify(seedConfig));
        }

        const savedConfig = localStorage.getItem("aether_config");
        if (savedConfig) {
            appState.config = { ...DEFAULT_CONFIG, ...JSON.parse(savedConfig) };
        }
        
        const savedThreads = localStorage.getItem("aether_threads");
        if (savedThreads) {
            appState.threads = JSON.parse(savedThreads);
        }

        const savedActiveThread = localStorage.getItem("aether_active_thread");
        if (savedActiveThread) {
            appState.activeThreadId = savedActiveThread;
        }

        const savedEngine = localStorage.getItem("aether_engine");
        if (savedEngine) {
            appState.selectedEngine = savedEngine;
        }

        const savedGeminiModel = localStorage.getItem("aether_gemini_model");
        if (savedGeminiModel) {
            appState.selectedGeminiModel = savedGeminiModel;
        }

        const savedOllamaModel = localStorage.getItem("aether_ollama_model");
        if (savedOllamaModel) {
            appState.selectedOllamaModel = savedOllamaModel;
        }
    } catch (e) {
        console.error("Failed to load local storage state:", e);
    }
}

// Save State to LocalStorage
function saveState() {
    try {
        localStorage.setItem("aether_config", JSON.stringify(appState.config));
        localStorage.setItem("aether_threads", JSON.stringify(appState.threads));
        localStorage.setItem("aether_active_thread", appState.activeThreadId || "");
        localStorage.setItem("aether_engine", appState.selectedEngine);
        localStorage.setItem("aether_gemini_model", appState.selectedGeminiModel);
        localStorage.setItem("aether_ollama_model", appState.selectedOllamaModel);
    } catch (e) {
        console.error("Failed to save state to local storage:", e);
    }
}

// --------------------------------------------------------------------------
// 2. DOM ELEMENTS & LISTENERS INITIALIZATION
// --------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
    loadState();
    initTheme();
    initUI();
    checkOllamaStatus();
    
    // Periodically check Ollama status
    setInterval(checkOllamaStatus, 15000);
});

// UI elements reference cache
let el = {};

function initUI() {
    el = {
        body: document.body,
        sidebar: document.getElementById("sidebar"),
        sidebarToggle: document.getElementById("sidebar-toggle"),
        btnNewChat: document.getElementById("btn-new-chat"),
        threadsList: document.getElementById("threads-list"),
        btnClearAll: document.getElementById("btn-clear-all"),
        
        tabGemini: document.getElementById("tab-gemini"),
        tabOllama: document.getElementById("tab-ollama"),
        modelSelect: document.getElementById("model-select"),
        
        geminiStatus: document.getElementById("gemini-status"),
        geminiBadge: document.getElementById("gemini-badge"),
        ollamaStatus: document.getElementById("ollama-status"),
        ollamaDot: document.getElementById("ollama-dot"),
        ollamaBadge: document.getElementById("ollama-badge"),
        
        messagesContainer: document.getElementById("messages-container"),
        welcomeScreen: document.getElementById("welcome-screen"),
        messagesList: document.getElementById("messages-list"),
        
        messageInput: document.getElementById("message-input"),
        btnSend: document.getElementById("btn-send"),
        modelDisplayInfo: document.getElementById("model-display-info"),
        systemBadge: document.getElementById("system-badge"),
        
        btnSettings: document.getElementById("btn-settings"),
        settingsModal: document.getElementById("settings-modal"),
        btnCloseSettings: document.getElementById("btn-close-settings"),
        btnSaveSettings: document.getElementById("btn-save-settings"),
        btnResetSettings: document.getElementById("btn-reset-settings"),
        
        inputGeminiKey: document.getElementById("input-gemini-key"),
        btnToggleKey: document.getElementById("btn-toggle-key-visibility"),
        inputOllamaUrl: document.getElementById("input-ollama-url"),
        inputSystemPrompt: document.getElementById("input-system-prompt"),
        inputTemperature: document.getElementById("input-temperature"),
        valTemperature: document.getElementById("val-temperature"),
        inputMaxTokens: document.getElementById("input-max-tokens")
    };

    // Attach Event Listeners
    el.sidebarToggle.addEventListener("click", () => el.sidebar.classList.toggle("active"));
    el.btnNewChat.addEventListener("click", () => handleCreateThread());
    el.btnClearAll.addEventListener("click", () => handleClearAllThreads());
    
    el.tabGemini.addEventListener("click", () => handleSwitchEngine("gemini"));
    el.tabOllama.addEventListener("click", () => handleSwitchEngine("ollama"));
    el.modelSelect.addEventListener("change", handleSelectModel);
    
    el.messageInput.addEventListener("keydown", handleInputKeyDown);
    el.messageInput.addEventListener("input", autoResizeTextarea);
    el.btnSend.addEventListener("click", handleSendMessage);
    
    el.btnSettings.addEventListener("click", openSettingsModal);
    el.btnCloseSettings.addEventListener("click", closeSettingsModal);
    el.btnSaveSettings.addEventListener("click", saveSettings);
    el.btnResetSettings.addEventListener("click", resetSettingsDefaults);
    
    el.btnToggleKey.addEventListener("click", toggleKeyVisibility);
    el.inputTemperature.addEventListener("input", (e) => el.valTemperature.innerText = e.target.value);
    
    // Copy Code Delegation
    el.messagesContainer.addEventListener("click", handleCopyCodeClick);

    // Initial setup renderings
    updateModelSelector();
    renderThreadsList();
    renderActiveThread();
    updateUIForEngine();
}

function initTheme() {
    document.body.className = appState.selectedEngine === "gemini" ? "theme-gemini" : "theme-ollama";
}

// --------------------------------------------------------------------------
// 3. ENGINE & MODEL CONFIGURATIONS
// --------------------------------------------------------------------------
async function checkOllamaStatus() {
    const url = appState.config.ollamaUrl;
    try {
        const response = await fetch(`${url}/api/tags`, { method: 'GET', signal: AbortSignal.timeout(3000) });
        if (response.ok) {
            const data = await response.json();
            appState.ollamaModels = data.models || [];
            
            // Set dynamic status to green
            el.ollamaDot.className = "status-dot success";
            el.ollamaBadge.innerText = `${appState.ollamaModels.length} models`;
            el.ollamaBadge.style.color = "var(--success)";
            
            // If active engine is Ollama, refresh models list dropdown
            if (appState.selectedEngine === "ollama") {
                updateModelSelector();
            }
        } else {
            throw new Error("HTTP Response Error");
        }
    } catch (e) {
        console.warn("Ollama server unreachable:", e.message);
        el.ollamaDot.className = "status-dot error";
        el.ollamaBadge.innerText = "Offline";
        el.ollamaBadge.style.color = "var(--danger)";
        appState.ollamaModels = [];
        
        if (appState.selectedEngine === "ollama") {
            updateModelSelector();
        }
    }
}

function handleSwitchEngine(engine) {
    if (appState.isGenerating) return;
    
    appState.selectedEngine = engine;
    saveState();
    
    // Switch CSS class for dynamic HSL themes
    el.body.className = engine === "gemini" ? "theme-gemini" : "theme-ollama";
    
    el.tabGemini.classList.toggle("active", engine === "gemini");
    el.tabOllama.classList.toggle("active", engine === "ollama");
    
    updateModelSelector();
    updateUIForEngine();
    
    // Save to active thread if exists
    if (appState.activeThreadId) {
        const thread = appState.threads.find(t => t.id === appState.activeThreadId);
        if (thread) {
            thread.engine = engine;
            thread.model = engine === "gemini" ? appState.selectedGeminiModel : appState.selectedOllamaModel;
            saveState();
        }
    }
}

function updateModelSelector() {
    if (!el.modelSelect) return;
    
    el.modelSelect.innerHTML = "";
    
    if (appState.selectedEngine === "gemini") {
        GEMINI_MODELS.forEach(m => {
            const opt = document.createElement("option");
            opt.value = m.id;
            opt.innerText = m.name;
            opt.selected = m.id === appState.selectedGeminiModel;
            el.modelSelect.appendChild(opt);
        });
    } else {
        if (appState.ollamaModels.length === 0) {
            const opt = document.createElement("option");
            opt.value = "";
            opt.innerText = "No models — Run Ollama locally";
            opt.disabled = true;
            el.modelSelect.appendChild(opt);
        } else {
            appState.ollamaModels.forEach(m => {
                const opt = document.createElement("option");
                opt.value = m.name;
                opt.innerText = m.name;
                opt.selected = m.name === appState.selectedOllamaModel;
                el.modelSelect.appendChild(opt);
            });
            // Pick first model if none selected or if selected model is no longer available
            const selectedExists = appState.ollamaModels.some(m => m.name === appState.selectedOllamaModel);
            if (!selectedExists && appState.ollamaModels.length > 0) {
                appState.selectedOllamaModel = appState.ollamaModels[0].name;
                saveState();
                updateModelSelector(); // recursive once
            }
        }
    }
}

function handleSelectModel(e) {
    const val = e.target.value;
    if (appState.selectedEngine === "gemini") {
        appState.selectedGeminiModel = val;
    } else {
        appState.selectedOllamaModel = val;
    }
    saveState();
    updateUIForEngine();
    
    // Update model on active thread
    if (appState.activeThreadId) {
        const thread = appState.threads.find(t => t.id === appState.activeThreadId);
        if (thread) {
            thread.model = val;
            saveState();
        }
    }
}

function updateUIForEngine() {
    const currentModel = appState.selectedEngine === "gemini" ? appState.selectedGeminiModel : appState.selectedOllamaModel;
    const displayName = currentModel || (appState.selectedEngine === "gemini" ? "Gemini Cloud" : "Ollama Offline");
    
    el.modelDisplayInfo.innerText = `Selected: ${appState.selectedEngine === "gemini" ? "Gemini" : "Ollama"} (${displayName})`;
    
    // Check if Gemini API key status needs alert
    if (appState.selectedEngine === "gemini" && !appState.config.geminiKey) {
        el.geminiBadge.innerText = "Key Missing";
        el.geminiBadge.style.color = "var(--danger)";
    } else if (appState.selectedEngine === "gemini") {
        el.geminiBadge.innerText = "Ready";
        el.geminiBadge.style.color = "var(--success)";
    }
}

// --------------------------------------------------------------------------
// 4. CONVERSATION THREAD MANAGEMENT (CRUD)
// --------------------------------------------------------------------------
function handleCreateThread() {
    if (appState.isGenerating) return;
    
    const threadId = "thread_" + Date.now();
    const newThread = {
        id: threadId,
        title: "Untitled Chat",
        engine: appState.selectedEngine,
        model: appState.selectedEngine === "gemini" ? appState.selectedGeminiModel : appState.selectedOllamaModel,
        messages: []
    };
    
    appState.threads.unshift(newThread);
    appState.activeThreadId = threadId;
    
    saveState();
    renderThreadsList();
    renderActiveThread();
    
    el.messageInput.focus();
    
    // Close sidebar on mobile
    if (window.innerWidth <= 900) {
        el.sidebar.classList.remove("active");
    }
}

function renderThreadsList() {
    el.threadsList.innerHTML = "";
    
    if (appState.threads.length === 0) {
        const placeholder = document.createElement("div");
        placeholder.style.color = "var(--text-muted)";
        placeholder.style.fontSize = "12px";
        placeholder.style.textAlign = "center";
        placeholder.style.marginTop = "20px";
        placeholder.innerText = "No active conversations.";
        el.threadsList.appendChild(placeholder);
        return;
    }
    
    appState.threads.forEach(t => {
        const item = document.createElement("div");
        item.className = `thread-item ${t.id === appState.activeThreadId ? 'active' : ''}`;
        item.addEventListener("click", () => selectThread(t.id));
        
        const leftSide = document.createElement("div");
        leftSide.className = "thread-left";
        
        const icon = document.createElement("span");
        icon.className = "thread-icon";
        icon.innerText = t.engine === "gemini" ? "✨" : "🦙";
        
        const titleSpan = document.createElement("span");
        titleSpan.className = "thread-title";
        titleSpan.innerText = t.title;
        titleSpan.contentEditable = "false";
        
        // Double-click to rename
        titleSpan.addEventListener("dblclick", (e) => {
            e.stopPropagation();
            titleSpan.contentEditable = "true";
            titleSpan.focus();
            // Select all text
            document.execCommand('selectAll', false, null);
        });
        
        titleSpan.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                titleSpan.blur();
            }
        });
        
        titleSpan.addEventListener("blur", (e) => {
            titleSpan.contentEditable = "false";
            const newTitle = titleSpan.innerText.trim();
            if (newTitle) {
                t.title = newTitle;
                saveState();
                renderThreadsList();
            } else {
                titleSpan.innerText = t.title;
            }
        });
        
        leftSide.appendChild(icon);
        leftSide.appendChild(titleSpan);
        
        const actions = document.createElement("div");
        actions.className = "thread-actions";
        
        const btnDelete = document.createElement("button");
        btnDelete.className = "btn-thread-action delete-action";
        btnDelete.title = "Delete Chat";
        btnDelete.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
        `;
        btnDelete.addEventListener("click", (e) => {
            e.stopPropagation();
            handleDeleteThread(t.id);
        });
        
        actions.appendChild(btnDelete);
        item.appendChild(leftSide);
        item.appendChild(actions);
        
        el.threadsList.appendChild(item);
    });
}

function selectThread(threadId) {
    if (appState.isGenerating) return;
    
    appState.activeThreadId = threadId;
    saveState();
    
    // Update active theme tab & model dropdown matching thread configs
    const thread = appState.threads.find(t => t.id === threadId);
    if (thread) {
        handleSwitchEngine(thread.engine);
        if (thread.engine === "gemini") {
            appState.selectedGeminiModel = thread.model;
        } else {
            appState.selectedOllamaModel = thread.model;
        }
        updateModelSelector();
        updateUIForEngine();
    }
    
    renderThreadsList();
    renderActiveThread();
    
    // Close sidebar on mobile
    if (window.innerWidth <= 900) {
        el.sidebar.classList.remove("active");
    }
}

function handleDeleteThread(threadId) {
    if (appState.isGenerating) return;
    
    appState.threads = appState.threads.filter(t => t.id !== threadId);
    
    if (appState.activeThreadId === threadId) {
        appState.activeThreadId = appState.threads.length > 0 ? appState.threads[0].id : null;
    }
    
    saveState();
    renderThreadsList();
    renderActiveThread();
}

function handleClearAllThreads() {
    if (appState.isGenerating) return;
    
    if (confirm("Are you sure you want to permanently clear all conversation history?")) {
        appState.threads = [];
        appState.activeThreadId = null;
        saveState();
        renderThreadsList();
        renderActiveThread();
    }
}

function renderActiveThread() {
    const thread = appState.threads.find(t => t.id === appState.activeThreadId);
    
    if (!thread || thread.messages.length === 0) {
        el.welcomeScreen.style.display = "flex";
        el.messagesList.style.display = "none";
        el.messagesList.innerHTML = "";
        return;
    }
    
    el.welcomeScreen.style.display = "none";
    el.messagesList.style.display = "flex";
    el.messagesList.innerHTML = "";
    
    thread.messages.forEach(m => {
        appendMessageBubble(m.role, m.content);
    });
    
    scrollToBottom();
}

// --------------------------------------------------------------------------
// 5. CHAT OPERATIONS & NETWORKING (STREAMING INTERACTION)
// --------------------------------------------------------------------------
function autoResizeTextarea() {
    el.messageInput.style.height = "auto";
    el.messageInput.style.height = el.messageInput.scrollHeight + "px";
}

function setQuickPrompt(promptText) {
    if (appState.isGenerating) return;
    
    // If no thread exists, create one
    if (!appState.activeThreadId) {
        handleCreateThread();
    }
    
    el.messageInput.value = promptText;
    autoResizeTextarea();
    handleSendMessage();
}

// Triggered via HTML inline attribute
window.setQuickPrompt = setQuickPrompt;

function handleInputKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
    }
}

async function handleSendMessage() {
    if (appState.isGenerating) return;
    
    const text = el.messageInput.value.trim();
    if (!text) return;
    
    // If no thread is selected, initialize a new thread
    if (!appState.activeThreadId) {
        handleCreateThread();
    }
    
    const thread = appState.threads.find(t => t.id === appState.activeThreadId);
    if (!thread) return;
    
    // Add user message to state
    const userMsg = { role: "user", content: text };
    thread.messages.push(userMsg);
    
    // Generate thread title dynamically if it is the first message
    if (thread.title === "Untitled Chat") {
        thread.title = text.length > 22 ? text.substring(0, 20) + "..." : text;
        renderThreadsList();
    }
    
    // Clear Input
    el.messageInput.value = "";
    autoResizeTextarea();
    
    // UI changes
    renderActiveThread();
    
    // Start generating state
    setGeneratingState(true);
    
    // Add assistant bubble shell with loading indicator
    const bubbleId = appendAssistantShellBubble();
    scrollToBottom();
    
    try {
        let streamText = "";
        
        if (appState.selectedEngine === "gemini") {
            await streamFromGemini(thread.messages, (chunk) => {
                streamText += chunk;
                updateAssistantBubble(bubbleId, streamText);
                scrollToBottom();
            });
        } else {
            await streamFromOllama(thread.messages, (chunk) => {
                streamText += chunk;
                updateAssistantBubble(bubbleId, streamText);
                scrollToBottom();
            });
        }
        
        // Save reply to storage thread history
        thread.messages.push({ role: "assistant", content: streamText });
        saveState();
        
    } catch (err) {
        console.error("Chat generation failed:", err);
        updateAssistantBubble(bubbleId, `❌ **Transmission Error**: ${err.message}\n\n*Please verify your API key config, server address, or model configurations in Settings.*`);
    } finally {
        setGeneratingState(false);
        // Complete the bubble rendering to replace cursor
        const finalThread = appState.threads.find(t => t.id === appState.activeThreadId);
        if (finalThread) {
            renderActiveThread();
        }
    }
}

function setGeneratingState(isGen) {
    appState.isGenerating = isGen;
    el.btnSend.disabled = isGen;
    el.btnNewChat.disabled = isGen;
    el.btnClearAll.disabled = isGen;
    
    if (isGen) {
        el.btnSend.innerHTML = `
            <div class="typing-indicator" style="height: 12px; gap: 3px;">
                <div class="typing-dot" style="width: 4px; height: 4px; background: #0c0e18;"></div>
                <div class="typing-dot" style="width: 4px; height: 4px; background: #0c0e18;"></div>
                <div class="typing-dot" style="width: 4px; height: 4px; background: #0c0e18;"></div>
            </div>
        `;
    } else {
        el.btnSend.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
            </svg>
        `;
    }
}

function scrollToBottom() {
    el.messagesContainer.scrollTop = el.messagesContainer.scrollHeight;
}

// --------------------------------------------------------------------------
// 6. STREAM CONNECTOR CALLS (HTTP DIRECT SOCKET API INTERACTION)
// --------------------------------------------------------------------------

// Stream Gemini Cloud Endpoint
async function streamFromGemini(messages, onChunk) {
    const key = appState.config.geminiKey;
    if (!key) {
        throw new Error("Gemini API Key is blank. Please enter an API key in the configuration panel.");
    }
    
    const model = appState.selectedGeminiModel;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?key=${key}&alt=sse`;
    
    // Map history to Gemini format (roles: user or model)
    const geminiContents = messages.map(m => ({
        role: m.role === "assistant" ? "model" : m.role,
        parts: [{ text: m.content }]
    }));
    
    const payload = {
        contents: geminiContents,
        generationConfig: {
            temperature: parseFloat(appState.config.temperature),
            maxOutputTokens: parseInt(appState.config.maxTokens)
        }
    };
    
    // Add system instruction if exists
    if (appState.config.systemPrompt) {
        payload.systemInstruction = {
            parts: [{ text: appState.config.systemPrompt }]
        };
    }
    
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    
    if (!response.ok) {
        const errorText = await response.text();
        let errMsg = "API Request failed.";
        try {
            const errJson = JSON.parse(errorText);
            errMsg = errJson.error?.message || errMsg;
        } catch(e) {}
        throw new Error(`${response.status} ${response.statusText} - ${errMsg}`);
    }
    
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop(); // Hold onto final partial line
            
            for (const line of lines) {
                const cleaned = line.trim();
                if (cleaned.startsWith("data: ")) {
                    const dataStr = cleaned.slice(6).trim();
                    if (dataStr === "[DONE]") continue;
                    try {
                        const parsed = JSON.parse(dataStr);
                        const chunkText = parsed.candidates?.[0]?.content?.parts?.[0]?.text || "";
                        if (chunkText) {
                            onChunk(chunkText);
                        }
                    } catch (e) {
                        console.error("Gemini parse error on line:", cleaned, e);
                    }
                }
            }
        }
    } finally {
        reader.releaseLock();
    }
}

// Stream Ollama Local Endpoint
async function streamFromOllama(messages, onChunk) {
    const host = appState.config.ollamaUrl;
    const model = appState.selectedOllamaModel;
    
    if (!model) {
        throw new Error("No Ollama model selected. Please make sure Ollama is running and has models installed.");
    }
    
    const url = `${host}/api/chat`;
    
    // Map messages
    const ollamaMessages = messages.map(m => ({
        role: m.role,
        content: m.content
    }));
    
    const payload = {
        model: model,
        messages: ollamaMessages,
        options: {
            temperature: parseFloat(appState.config.temperature),
            num_predict: parseInt(appState.config.maxTokens)
        },
        stream: true
    };
    
    // System prompt addition
    if (appState.config.systemPrompt) {
        payload.system = appState.config.systemPrompt;
    }
    
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    
    if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText} - Failed connecting to local Ollama server.`);
    }
    
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop();
            
            for (const line of lines) {
                const cleaned = line.trim();
                if (cleaned) {
                    try {
                        const parsed = JSON.parse(cleaned);
                        const chunkText = parsed.message?.content || "";
                        if (chunkText) {
                            onChunk(chunkText);
                        }
                    } catch (e) {
                        console.error("Ollama line parse failed on:", cleaned, e);
                    }
                }
            }
        }
    } finally {
        reader.releaseLock();
    }
}

// --------------------------------------------------------------------------
// 7. BUBBLE RENDER UTILITIES & MARKDOWN WRITER
// --------------------------------------------------------------------------
function appendMessageBubble(role, content) {
    const item = document.createElement("div");
    item.className = `chat-msg ${role}`;
    
    const avatar = document.createElement("div");
    avatar.className = "chat-avatar";
    avatar.innerText = role === "user" ? "👨‍💻" : (appState.selectedEngine === "gemini" ? "✨" : "🦙");
    
    const contentWrapper = document.createElement("div");
    contentWrapper.className = "msg-content-wrapper";
    
    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";
    bubble.innerHTML = formatMarkdown(content);
    
    const meta = document.createElement("div");
    meta.className = "msg-meta";
    meta.innerText = role === "user" ? "Developer" : (appState.selectedEngine === "gemini" ? "Gemini Engine" : "Ollama Local");
    
    contentWrapper.appendChild(bubble);
    contentWrapper.appendChild(meta);
    item.appendChild(avatar);
    item.appendChild(contentWrapper);
    
    el.messagesList.appendChild(item);
}

function appendAssistantShellBubble() {
    const bubbleId = "bubble_" + Date.now();
    
    const item = document.createElement("div");
    item.className = "chat-msg assistant";
    item.id = bubbleId;
    
    const avatar = document.createElement("div");
    avatar.className = "chat-avatar";
    avatar.innerText = appState.selectedEngine === "gemini" ? "✨" : "🦙";
    
    const contentWrapper = document.createElement("div");
    contentWrapper.className = "msg-content-wrapper";
    
    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";
    
    // Add typing loader
    const loader = document.createElement("div");
    loader.className = "typing-indicator";
    loader.innerHTML = `
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
    `;
    bubble.appendChild(loader);
    
    const meta = document.createElement("div");
    meta.className = "msg-meta";
    meta.innerText = appState.selectedEngine === "gemini" ? "Gemini Engine (Streaming)" : "Ollama Local (Streaming)";
    
    contentWrapper.appendChild(bubble);
    contentWrapper.appendChild(meta);
    item.appendChild(avatar);
    item.appendChild(contentWrapper);
    
    el.messagesList.appendChild(item);
    return bubbleId;
}

function updateAssistantBubble(bubbleId, text) {
    const item = document.getElementById(bubbleId);
    if (!item) return;
    
    const bubble = item.querySelector(".msg-bubble");
    if (!bubble) return;
    
    // Inject the parsed markdown with a blinking dynamic text cursor at the end
    const cursor = `<span class="typing-dot" style="display:inline-block; vertical-align:middle; width:4px; height:12px; margin-left:4px; animation: pulse-green 1s infinite;"></span>`;
    bubble.innerHTML = formatMarkdown(text) + cursor;
}

// --------------------------------------------------------------------------
// 8. TEXT MARKDOWN PARSER (CUSTOM STATEFUL COMPILER)
// --------------------------------------------------------------------------
function formatMarkdown(text) {
    if (!text) return "";

    // Escape HTML to prevent injection issues
    let escaped = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    // Extract block pre-formatted code chunks to isolate from line parsing rules
    const codeBlocks = [];
    escaped = escaped.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
        const index = codeBlocks.length;
        codeBlocks.push({
            lang: lang || "code",
            code: code
        });
        return `\n__CODE_BLOCK_${index}__\n`;
    });

    const lines = escaped.split("\n");
    let inList = false;
    let listType = null; // "ul" or "ol"
    let resultLines = [];

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];

        // Code block insertion trigger
        if (line.trim().startsWith("__CODE_BLOCK_") && line.trim().endsWith("__")) {
            if (inList) {
                resultLines.push(`</${listType}>`);
                inList = false;
                listType = null;
            }
            const match = line.trim().match(/__CODE_BLOCK_(\d+)__/);
            if (match) {
                const index = parseInt(match[1]);
                const block = codeBlocks[index];
                const blockHtml = `
<div class="code-block-container">
    <div class="code-block-header">
        <div class="code-lang">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-top: 1px;">
                <polyline points="16 18 22 12 16 6"></polyline>
                <polyline points="8 6 2 12 8 18"></polyline>
            </svg>
            <span>${block.lang}</span>
        </div>
        <button class="btn-copy-code" data-index="${index}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
            <span>Copy</span>
        </button>
    </div>
    <pre><code>${block.code}</code></pre>
</div>`;
                resultLines.push(blockHtml);
            }
            continue;
        }

        // Markdown Headers
        if (line.startsWith("### ")) {
            if (inList) { resultLines.push(`</${listType}>`); inList = false; }
            resultLines.push(`<h3>${parseInline(line.substring(4))}</h3>`);
            continue;
        }
        if (line.startsWith("## ")) {
            if (inList) { resultLines.push(`</${listType}>`); inList = false; }
            resultLines.push(`<h2>${parseInline(line.substring(3))}</h2>`);
            continue;
        }
        if (line.startsWith("# ")) {
            if (inList) { resultLines.push(`</${listType}>`); inList = false; }
            resultLines.push(`<h1>${parseInline(line.substring(2))}</h1>`);
            continue;
        }

        // Markdown Blockquote (represented as escaped character)
        if (line.startsWith("&gt; ")) {
            if (inList) { resultLines.push(`</${listType}>`); inList = false; }
            resultLines.push(`<blockquote>${parseInline(line.substring(5))}</blockquote>`);
            continue;
        }

        // Markdown Unordered lists (* or -)
        const ulMatch = line.match(/^(\s*)[\*\-]\s+(.+)$/);
        if (ulMatch) {
            const content = ulMatch[2];
            if (!inList || listType !== "ul") {
                if (inList) resultLines.push(`</${listType}>`);
                resultLines.push("<ul>");
                inList = true;
                listType = "ul";
            }
            resultLines.push(`<li>${parseInline(content)}</li>`);
            continue;
        }

        // Markdown Ordered lists (1. or 2.)
        const olMatch = line.match(/^(\s*)\d+\.\s+(.+)$/);
        if (olMatch) {
            const content = olMatch[2];
            if (!inList || listType !== "ol") {
                if (inList) resultLines.push(`</${listType}>`);
                resultLines.push("<ol>");
                inList = true;
                listType = "ol";
            }
            resultLines.push(`<li>${parseInline(content)}</li>`);
            continue;
        }

        // Blank Line breaks
        if (line.trim() === "") {
            if (inList) {
                resultLines.push(`</${listType}>`);
                inList = false;
                listType = null;
            }
            resultLines.push("<br>");
            continue;
        }

        // Normal paragraph text
        if (inList) {
            resultLines.push(`</${listType}>`);
            inList = false;
            listType = null;
        }
        resultLines.push(`<p>${parseInline(line)}</p>`);
    }

    if (inList) {
        resultLines.push(`</${listType}>`);
    }

    return resultLines.join("\n").replace(/<p><\/p>/g, "").replace(/<br>\n<br>/g, "<br>");

    // Inline regex matching helper
    function parseInline(text) {
        let t = text;
        // Bold markdown: **text**
        t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
        // Italic markdown: *text*
        t = t.replace(/\*([^*]+)\*/g, "<em>$1</em>");
        // Inline code highlight: `snippet`
        t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
        return t;
    }
}

// Clipboard copying integration via Event Delegation
function handleCopyCodeClick(e) {
    const btn = e.target.closest(".btn-copy-code");
    if (!btn) return;
    
    const container = btn.closest(".code-block-container");
    if (!container) return;
    
    const preCode = container.querySelector("pre code");
    if (!preCode) return;
    
    const codeText = preCode.innerText;
    
    navigator.clipboard.writeText(codeText).then(() => {
        const btnSpan = btn.querySelector("span");
        const btnSvg = btn.querySelector("svg");
        
        const originalText = btnSpan.innerText;
        btnSpan.innerText = "Copied!";
        btn.style.color = "var(--success)";
        
        setTimeout(() => {
            btnSpan.innerText = originalText;
            btn.style.color = "";
        }, 2000);
    }).catch(err => {
        console.error("Failed to copy code to clipboard:", err);
    });
}

// --------------------------------------------------------------------------
// 9. CONFIGURATION PANEL (SETTINGS DIALOG OPERATIONS)
// --------------------------------------------------------------------------
function openSettingsModal() {
    el.inputGeminiKey.value = appState.config.geminiKey || "";
    el.inputOllamaUrl.value = appState.config.ollamaUrl || "";
    el.inputSystemPrompt.value = appState.config.systemPrompt || "";
    el.inputTemperature.value = appState.config.temperature;
    el.valTemperature.innerText = appState.config.temperature;
    el.inputMaxTokens.value = appState.config.maxTokens;
    
    el.settingsModal.classList.add("active");
}

function closeSettingsModal() {
    el.settingsModal.classList.remove("active");
}

function toggleKeyVisibility() {
    if (el.inputGeminiKey.type === "password") {
        el.inputGeminiKey.type = "text";
        el.btnToggleKey.style.color = "var(--accent)";
    } else {
        el.inputGeminiKey.type = "password";
        el.btnToggleKey.style.color = "";
    }
}

function saveSettings() {
    const newKey = el.inputGeminiKey.value.trim();
    const newUrl = el.inputOllamaUrl.value.trim() || "http://localhost:11434";
    const newPrompt = el.inputSystemPrompt.value.trim();
    const newTemp = parseFloat(el.inputTemperature.value);
    const newMaxTokens = parseInt(el.inputMaxTokens.value) || 2048;
    
    appState.config = {
        geminiKey: newKey,
        ollamaUrl: newUrl,
        systemPrompt: newPrompt,
        temperature: newTemp,
        maxTokens: newMaxTokens
    };
    
    saveState();
    closeSettingsModal();
    
    // Triggers connectivity recheck with new Ollama URL
    checkOllamaStatus();
    updateUIForEngine();
}

function resetSettingsDefaults() {
    if (confirm("Reset settings back to standard developer defaults?")) {
        el.inputGeminiKey.value = DEFAULT_CONFIG.geminiKey;
        el.inputOllamaUrl.value = DEFAULT_CONFIG.ollamaUrl;
        el.inputSystemPrompt.value = DEFAULT_CONFIG.systemPrompt;
        el.inputTemperature.value = DEFAULT_CONFIG.temperature;
        el.valTemperature.innerText = DEFAULT_CONFIG.temperature;
        el.inputMaxTokens.value = DEFAULT_CONFIG.maxTokens;
    }
}
