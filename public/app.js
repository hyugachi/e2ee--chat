const landingView = document.getElementById("landingView");
const chatView = document.getElementById("chatView");
const roomNameInput = document.getElementById("roomNameInput");
const roomPasswordInput = document.getElementById("roomPasswordInput");
const generateHashBtn = document.getElementById("generateHashBtn");
const generatedHashOutput = document.getElementById("generatedHashOutput");
const haveHashToggle = document.getElementById("haveHashToggle");
const existingHashWrap = document.getElementById("existingHashWrap");
const existingHashInput = document.getElementById("existingHashInput");
const enterRoomBtn = document.getElementById("enterRoomBtn");
const leaveBtn = document.getElementById("leaveBtn");
const roomInfo = document.getElementById("roomInfo");
const identityInfo = document.getElementById("identityInfo");
const chatLog = document.getElementById("chatLog");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");

let socket = null;
let roomId = null;
let cryptoKey = null;
const senderAlias = `anon-${crypto.getRandomValues(new Uint8Array(3)).reduce((acc, byte) => acc + byte.toString(16).padStart(2, "0"), "")}`;

function bufToHex(buffer) {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function arrBufToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrBuf(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function sha256(input) {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  return crypto.subtle.digest("SHA-256", data);
}

function hexToArrayBuffer(hex) {
  if (!/^[a-f0-9]{64}$/i.test(hex)) {
    throw new Error("Format hash room tidak valid.");
  }

  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }

  return bytes.buffer;
}

async function createRoomHash(roomName, password) {
  const base = `${roomName.trim()}::${password.trim()}`;
  const hashBuffer = await sha256(base);
  return bufToHex(hashBuffer);
}

async function importAesKeyFromHash(roomHash) {
  const keyBytes = hexToArrayBuffer(roomHash.toLowerCase());

  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );

  return key;
}

function appendMessage(kind, sender, text, timestamp = Date.now()) {
  const item = document.createElement("div");
  item.className = `msg ${kind}`;

  const meta = document.createElement("span");
  meta.className = "meta";
  meta.textContent = `${sender} - ${new Date(timestamp).toLocaleTimeString()}`;

  const body = document.createElement("span");
  body.textContent = text;

  item.appendChild(meta);
  item.appendChild(body);
  chatLog.appendChild(item);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function setView(inRoom) {
  landingView.classList.toggle("hidden", inRoom);
  chatView.classList.toggle("hidden", !inRoom);
}

function connectSocket() {
  return new Promise((resolve, reject) => {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${location.host}`);

    ws.addEventListener("open", () => resolve(ws));
    ws.addEventListener("error", () => reject(new Error("WebSocket gagal terhubung.")));
  });
}

async function joinRoomWithHash(hash) {
  const normalizedHash = hash.trim().toLowerCase();
  const key = await importAesKeyFromHash(normalizedHash);
  const ws = await connectSocket();

  ws.addEventListener("message", async (event) => {
    const payload = JSON.parse(event.data);

    if (payload.type === "error") {
      appendMessage("other", "System", payload.message);
      return;
    }

    if (payload.type === "joined") {
      appendMessage("other", "System", "Berhasil masuk room.");
      return;
    }

    if (payload.type === "cipher") {
      try {
        const plain = await decryptText(payload.encrypted, payload.iv);
        appendMessage("other", payload.sender, plain, payload.ts);
      } catch {
        appendMessage("other", "System", "Gagal dekripsi pesan. Kemungkinan key room berbeda.");
      }
    }
  });

  ws.addEventListener("close", () => {
    setView(false);
    roomInfo.textContent = "Terputus dari room.";
  });

  socket = ws;
  roomId = normalizedHash;
  cryptoKey = key;

  socket.send(JSON.stringify({ type: "join", roomId: normalizedHash, name: senderAlias }));
  roomInfo.textContent = `Room hash ID: ${normalizedHash}`;
  identityInfo.textContent = `Identity: ${senderAlias}`;
  appendMessage("other", "System", "Anda terhubung. Semua pesan dikirim sebagai ciphertext.");
  appendMessage("other", "System", "Status enkripsi: End-to-End aktif (AES-GCM di browser). Server tidak memiliki plaintext.");
  setView(true);
}

function leaveRoom() {
  if (socket) {
    socket.close();
  }

  socket = null;
  roomId = null;
  cryptoKey = null;
  roomInfo.textContent = "";
  identityInfo.textContent = "";
  setView(false);
}

async function encryptText(text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoder = new TextEncoder();
  const encoded = encoder.encode(text);

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    cryptoKey,
    encoded
  );

  return {
    encrypted: arrBufToBase64(encrypted),
    iv: arrBufToBase64(iv.buffer)
  };
}

async function decryptText(encryptedB64, ivB64) {
  const encrypted = base64ToArrBuf(encryptedB64);
  const iv = new Uint8Array(base64ToArrBuf(ivB64));

  const plainBuffer = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    cryptoKey,
    encrypted
  );

  return new TextDecoder().decode(plainBuffer);
}

generateHashBtn.addEventListener("click", async () => {
  try {
    const roomName = roomNameInput.value.trim();
    const password = roomPasswordInput.value.trim();

    if (!roomName) {
      alert("Nama room wajib diisi.");
      return;
    }

    if (!password) {
      alert("Password wajib diisi.");
      return;
    }

    const hash = await createRoomHash(roomName, password);
    generatedHashOutput.value = hash;
  } catch (err) {
    alert(err.message || "Gagal membuat hash room.");
  }
});

haveHashToggle.addEventListener("change", () => {
  existingHashWrap.classList.toggle("hidden", !haveHashToggle.checked);
});

enterRoomBtn.addEventListener("click", async () => {
  try {
    let selectedHash = "";

    if (haveHashToggle.checked) {
      selectedHash = existingHashInput.value.trim();
    } else {
      if (!generatedHashOutput.value.trim()) {
        const roomName = roomNameInput.value.trim();
        const password = roomPasswordInput.value.trim();

        if (!roomName || !password) {
          alert("Isi Nama Room dan Password, lalu generate hash terlebih dulu.");
          return;
        }

        selectedHash = await createRoomHash(roomName, password);
        generatedHashOutput.value = selectedHash;
      } else {
        selectedHash = generatedHashOutput.value.trim();
      }
    }

    await joinRoomWithHash(selectedHash);
  } catch (err) {
    alert(err.message || "Gagal masuk room.");
  }
});

leaveBtn.addEventListener("click", () => {
  leaveRoom();
});

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!socket || socket.readyState !== WebSocket.OPEN || !cryptoKey || !roomId) {
    return;
  }

  const text = messageInput.value.trim();
  if (!text) {
    return;
  }

  try {
    const { encrypted, iv } = await encryptText(text);
    const sender = senderAlias;

    socket.send(
      JSON.stringify({
        type: "cipher",
        roomId,
        sender,
        encrypted,
        iv
      })
    );

    appendMessage("me", sender, text);
    messageInput.value = "";
  } catch {
    appendMessage("other", "System", "Gagal mengenkripsi pesan.");
  }
});

setView(false);
