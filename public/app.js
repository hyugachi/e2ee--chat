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
const attachBtn = document.getElementById("attachBtn");
const fileInput = document.getElementById("fileInput");
const fileInfo = document.getElementById("fileInfo");
const sendBtn = document.getElementById("sendBtn");
const fileViewerModal = document.getElementById("fileViewerModal");
const closeViewerBtn = document.getElementById("closeViewerBtn");

const MAX_FILE_SIZE = 20 * 1024 * 1024;

let socket = null;
let roomId = null;
let cryptoKey = null;
let pendingFile = null;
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

function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function showFileViewer(fileMeta, fileBuffer) {
  const fileViewerModal = document.getElementById("fileViewerModal");
  const fileViewerTitle = document.getElementById("fileViewerTitle");
  const fileViewerBody = document.getElementById("fileViewerBody");

  fileViewerTitle.textContent = fileMeta.name || "Dokumen Terenkripsi";
  fileViewerBody.innerHTML = "";

  const mime = (fileMeta.mime || "application/octet-stream").toLowerCase();
  const lowerName = (fileMeta.name || "").toLowerCase();
  const ext = lowerName.includes(".") ? lowerName.slice(lowerName.lastIndexOf(".")) : "";
  const isImage = mime.startsWith("image/");
  const isText = mime.startsWith("text/") || mime === "application/json";
  const isPdf = mime === "application/pdf" || ext === ".pdf";
  const isVideo = mime.startsWith("video/");
  const isAudio = mime.startsWith("audio/");
  const isDocx =
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || ext === ".docx";

  if (isImage) {
    const blob = new Blob([fileBuffer], { type: mime });
    const url = URL.createObjectURL(blob);
    const img = document.createElement("img");
    img.className = "file-preview-image";
    img.src = url;
    img.oncontextmenu = (e) => e.preventDefault();
    fileViewerBody.appendChild(img);
  } else if (isPdf) {
    const blob = new Blob([fileBuffer], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const frame = document.createElement("iframe");
    frame.className = "file-preview-frame";
    frame.src = `${url}#toolbar=0&navpanes=0&scrollbar=1`;
    frame.setAttribute("sandbox", "allow-same-origin allow-scripts");
    frame.oncontextmenu = (e) => e.preventDefault();
    fileViewerBody.appendChild(frame);
  } else if (isVideo) {
    const blob = new Blob([fileBuffer], { type: mime || "video/mp4" });
    const url = URL.createObjectURL(blob);
    const video = document.createElement("video");
    video.className = "file-preview-media";
    video.controls = true;
    video.controlsList = "nodownload noplaybackrate";
    video.disablePictureInPicture = true;
    video.disableRemotePlayback = true;
    video.src = url;
    video.oncontextmenu = (e) => e.preventDefault();
    fileViewerBody.appendChild(video);
  } else if (isAudio) {
    const blob = new Blob([fileBuffer], { type: mime || "audio/mpeg" });
    const url = URL.createObjectURL(blob);
    const audio = document.createElement("audio");
    audio.className = "file-preview-media";
    audio.controls = true;
    audio.controlsList = "nodownload noplaybackrate";
    audio.disableRemotePlayback = true;
    audio.src = url;
    audio.oncontextmenu = (e) => e.preventDefault();
    fileViewerBody.appendChild(audio);
  } else if (isText) {
    const text = new TextDecoder().decode(fileBuffer);
    const pre = document.createElement("pre");
    pre.className = "file-preview-text";
    pre.textContent = text;
    pre.oncontextmenu = (e) => e.preventDefault();
    fileViewerBody.appendChild(pre);
  } else if (isDocx) {
    try {
      if (!window.mammoth || typeof window.mammoth.convertToHtml !== "function") {
        throw new Error("DOCX parser not available");
      }

      const docxContainer = document.createElement("div");
      docxContainer.className = "file-preview-docx";
      const result = await window.mammoth.convertToHtml({ arrayBuffer: fileBuffer });
      docxContainer.innerHTML = result.value;
      docxContainer.oncontextmenu = (e) => e.preventDefault();
      fileViewerBody.appendChild(docxContainer);
    } catch {
      const div = document.createElement("div");
      div.className = "file-preview-unsupported";
      div.innerHTML = `
        <p>DOCX tidak dapat dipreview pada browser ini.</p>
        <p><strong>${fileMeta.name}</strong></p>
      `;
      fileViewerBody.appendChild(div);
    }
  } else {
    const div = document.createElement("div");
    div.className = "file-preview-unsupported";
    div.innerHTML = `
      <p>Tipe file tidak dapat dilihat preview.</p>
      <p><strong>${fileMeta.name}</strong></p>
      <p>Ukuran: ${formatBytes(fileMeta.size)}</p>
      <p>Format yang didukung preview: image, PDF, text, audio, video, DOCX.</p>
      <p style="font-size: 0.9rem; color: var(--muted); margin-top: 1rem;">File hanya tersimpan di sisi client dan terenkripsi end-to-end.</p>
    `;
    fileViewerBody.appendChild(div);
  }

  fileViewerBody.oncontextmenu = (e) => e.preventDefault();
  fileViewerModal.classList.remove("hidden");
}

function appendAttachment(kind, sender, fileMeta, fileBuffer, timestamp = Date.now()) {
  const item = document.createElement("div");
  item.className = `msg ${kind}`;

  const meta = document.createElement("span");
  meta.className = "meta";
  meta.textContent = `${sender} - ${new Date(timestamp).toLocaleTimeString()}`;

  const body = document.createElement("span");
  body.textContent = `📎 Dokumen terenkripsi (${formatBytes(fileMeta.size)}).`;

  const viewBtn = document.createElement("button");
  viewBtn.className = "file-pill";
  viewBtn.type = "button";
  viewBtn.textContent = `Buka: ${fileMeta.name || "encrypted-file"}`;
  viewBtn.style.border = "none";
  viewBtn.style.background = "rgba(65, 230, 174, 0.2)";
  viewBtn.style.cursor = "pointer";
  viewBtn.addEventListener("click", () => showFileViewer(fileMeta, fileBuffer));

  item.appendChild(meta);
  item.appendChild(body);
  item.appendChild(document.createElement("br"));
  item.appendChild(viewBtn);
  chatLog.appendChild(item);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function setView(inRoom) {
  landingView.classList.toggle("hidden", inRoom);
  chatView.classList.toggle("hidden", !inRoom);
}

function resetPendingFileInfo() {
  pendingFile = null;
  fileInput.value = "";
  fileInfo.textContent = "Maksimum file 20MB. Nama file dan isi file akan dienkripsi end-to-end.";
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

    if (payload.type === "cipher-file") {
      try {
        const fileMeta = await decryptJson(payload.encryptedMeta, payload.ivMeta);
        const fileBuffer = await decryptBytes(payload.encryptedData, payload.ivData);
        appendAttachment("other", payload.sender, fileMeta, fileBuffer, payload.ts);
      } catch {
        appendMessage("other", "System", "Gagal dekripsi dokumen. Pastikan hash room sama.");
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
  resetPendingFileInfo();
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
  resetPendingFileInfo();
}

async function encryptBytes(dataBuffer) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    cryptoKey,
    dataBuffer
  );

  return {
    encrypted: arrBufToBase64(encrypted),
    iv: arrBufToBase64(iv.buffer)
  };
}

async function decryptBytes(encryptedB64, ivB64) {
  const encrypted = base64ToArrBuf(encryptedB64);
  const iv = new Uint8Array(base64ToArrBuf(ivB64));

  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    cryptoKey,
    encrypted
  );
}

async function encryptText(text) {
  const encoder = new TextEncoder();
  const encoded = encoder.encode(text);
  return encryptBytes(encoded.buffer);
}

async function decryptText(encryptedB64, ivB64) {
  const plainBuffer = await decryptBytes(encryptedB64, ivB64);
  return new TextDecoder().decode(plainBuffer);
}

async function encryptJson(payload) {
  const text = JSON.stringify(payload);
  const encoder = new TextEncoder();
  return encryptBytes(encoder.encode(text).buffer);
}

async function decryptJson(encryptedB64, ivB64) {
  const plainBuffer = await decryptBytes(encryptedB64, ivB64);
  return JSON.parse(new TextDecoder().decode(plainBuffer));
}

async function sendEncryptedFile(file) {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Ukuran file melebihi 20MB.");
  }

  const fileBuffer = await file.arrayBuffer();
  const encryptedMeta = await encryptJson({
    name: file.name,
    mime: file.type || "application/octet-stream",
    size: file.size
  });
  const encryptedData = await encryptBytes(fileBuffer);

  socket.send(
    JSON.stringify({
      type: "cipher-file",
      roomId,
      sender: senderAlias,
      encryptedMeta: encryptedMeta.encrypted,
      ivMeta: encryptedMeta.iv,
      encryptedData: encryptedData.encrypted,
      ivData: encryptedData.iv
    })
  );

  appendAttachment(
    "me",
    senderAlias,
    { name: file.name, mime: file.type || "application/octet-stream", size: file.size },
    fileBuffer
  );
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

attachBtn.addEventListener("click", () => {
  fileInput.click();
});

fileInput.addEventListener("change", () => {
  const [selected] = fileInput.files;
  if (!selected) {
    resetPendingFileInfo();
    return;
  }

  if (selected.size > MAX_FILE_SIZE) {
    alert("Maksimum ukuran file adalah 20MB.");
    resetPendingFileInfo();
    return;
  }

  pendingFile = selected;
  fileInfo.textContent = `File siap dikirim (terenkripsi): ${selected.name} - ${formatBytes(selected.size)}`;
});

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!socket || socket.readyState !== WebSocket.OPEN || !cryptoKey || !roomId) {
    return;
  }

  const text = messageInput.value.trim();
  if (!text && !pendingFile) {
    return;
  }

  try {
    if (text) {
      const { encrypted, iv } = await encryptText(text);

      socket.send(
        JSON.stringify({
          type: "cipher",
          roomId,
          sender: senderAlias,
          encrypted,
          iv
        })
      );

      appendMessage("me", senderAlias, text);
      messageInput.value = "";
    }

    if (pendingFile) {
      const fileToSend = pendingFile;
      await sendEncryptedFile(fileToSend);
      resetPendingFileInfo();
    }
  } catch {
    appendMessage("other", "System", "Gagal mengenkripsi pesan atau dokumen.");
  }
});

setView(false);
resetPendingFileInfo();

closeViewerBtn.addEventListener("click", () => {
  fileViewerModal.classList.add("hidden");
});

fileViewerModal.addEventListener("click", (e) => {
  if (e.target === fileViewerModal || e.target === fileViewerModal.querySelector(".modal-overlay")) {
    fileViewerModal.classList.add("hidden");
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !fileViewerModal.classList.contains("hidden")) {
    fileViewerModal.classList.add("hidden");
  }
});
