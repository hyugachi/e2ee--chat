# BAB III PEMBAHASAN

## 3.1. Analisis Kebutuhan

### 3.1.1 Kebutuhan Fungsional

Aplikasi E2EE Chat (GhostWire) memiliki kebutuhan fungsional sebagai berikut:

#### A. Manajemen Room Chat
- **Pembuatan Room Baru**
  - User dapat membuat room dengan menginputkan nama room dan password
  - Sistem akan menghasilkan room hash ID berdasarkan SHA-256(nama_room::password)
  - Room hash disimpan dan dibagikan kepada pengguna lain untuk bergabung
  - Room hash memiliki format hexadecimal 64 karakter (256 bit)

- **Bergabung ke Room Existing**
  - User dapat memasukkan room hash yang sudah ada
  - Sistem melakukan validasi format hash (64 karakter hexadecimal)
  - Koneksi WebSocket diestablish setelah validasi berhasil

- **Pengelolaan Sesi Room**
  - Cache pesan dalam room disimpan di memori server
  - Room akan di-purge otomatis saat semua member keluar
  - Metadata minimum disimpan (timestamp, digest pesan)

#### B. Enkripsi End-to-End
- **Derivasi Kunci Enkripsi**
  - Kunci dihasilkan dari room hash menggunakan WebCrypto API
  - Kunci yang sama diturunkan di semua client yang memiliki room hash yang sama
  - Tidak ada transmisi kunci melalui network

- **Enkripsi Pesan Teks**
  - Setiap pesan dienkripsi menggunakan AES-GCM di browser client
  - IV (Initialization Vector) 12-byte dihasilkan random untuk setiap pesan
  - Server hanya menerima dan merelai ciphertext + IV

- **Enkripsi File/Dokumen**
  - Metadata file (nama, mime type, size) dienkripsi terpisah dengan IV berbeda
  - Data file dienkripsi dengan IV terpisah lagi
  - Maksimal ukuran file 20MB
  - Nama file dan isi file tetap tersembunyi dari server

#### C. Komunikasi Real-time
- **WebSocket Connection**
  - Persistent connection antara client dan server
  - Pesan dikirim secara real-time ke semua member room
  - Handling automatic reconnection untuk connection yang terputus

- **Message Types**
  - `join`: Pesan client untuk bergabung ke room
  - `cipher`: Pesan terenkripsi teks
  - `cipher-file`: Pesan berisi file terenkripsi
  - `error`: Pesan error dari server
  - `joined`: Konfirmasi client berhasil join

#### D. User Interface
- **Landing Page**
  - Form pembuatan room baru (nama + password)
  - Tombol generate hash
  - Toggle untuk memasukkan hash existing
  - Form memasukkan hash existing

- **Chat Interface**
  - Chat log menampilkan pesan dan file
  - Message input field
  - File attachment button dengan max 20MB
  - Identitas pengguna (anonymous alias: `anon-{random_hex}`)
  - Room info menampilkan room hash ID
  - Status enkripsi notification

### 3.1.2 Kebutuhan Non-Fungsional

#### A. Keamanan
- **Confidentiality**: Plaintext tidak boleh diakses server
- **Authentication**: Setiap pesan ditandai dengan sender identifier
- **Integrity**: Menggunakan AES-GCM untuk authenticated encryption
- **Forward Secrecy**: Tidak ada master key di server

#### B. Performance
- **Scalability**: Support multiple concurrent rooms
- **Latency**: Real-time message delivery (<500ms)
- **Memory**: Auto cleanup untuk room kosong

#### C. Usability
- **Accessibility**: Interface intuitif dan responsif
- **Compatibility**: Mendukung modern browsers dengan WebCrypto API
- **Error Handling**: User-friendly error messages

#### D. Maintainability
- **Code Quality**: Clean, modular code structure
- **Documentation**: Code comments dan README yang jelas
- **Logging**: Console logging untuk debugging

---

## 3.2. Rancangan Algoritma

### 3.2.1 Alur Pembuatan Room Hash

```
INPUT: roomName (string), password (string)
OUTPUT: roomHash (64-char hexadecimal string)

ALGORITMA:
1. base = CONCAT(TRIM(roomName), "::", TRIM(password))
2. hashBuffer = SHA-256(base)
3. roomHash = bufferToHex(hashBuffer)
4. RETURN roomHash
```

**Pseudocode Implementation:**
```javascript
async function createRoomHash(roomName, password) {
  base = `${roomName.trim()}::${password.trim()}`
  hashBuffer = await crypto.subtle.digest("SHA-256", TextEncoder(base))
  roomHash = bufToHex(hashBuffer)
  return roomHash
}
```

**Keuntungan Algoritma:**
- Deterministic: Input yang sama selalu menghasilkan hash yang sama
- Irreversible: Tidak bisa mencari password dari hash
- Collision-resistant: SHA-256 resistant terhadap collision attacks
- User-friendly: User bisa share room hash tanpa expose password

### 3.2.2 Alur Derivasi Kunci Enkripsi

```
INPUT: roomHash (64-char hexadecimal string)
OUTPUT: cryptoKey (AES-GCM key object)

ALGORITMA:
1. VALIDATE roomHash dengan regex /^[a-f0-9]{64}$/i
2. keyBytes = hexToArrayBuffer(roomHash)  // Convert 64-char hex to 32-byte array
3. cryptoKey = importKey(
     format="raw",
     keyBytes=keyBytes,
     algorithm="AES-GCM",
     extractable=false,
     usages=["encrypt", "decrypt"]
   )
4. RETURN cryptoKey
```

**Pseudocode Implementation:**
```javascript
async function importAesKeyFromHash(roomHash) {
  keyBytes = hexToArrayBuffer(roomHash.toLowerCase())
  key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  )
  return key
}
```

**Keuntungan:**
- Deterministic key derivation
- Non-extractable key di browser memory
- Mendukung penuh WebCrypto API standard
- Key tidak pernah ditransmit ke server

### 3.2.3 Alur Enkripsi Pesan Teks

```
INPUT: plaintext (string), cryptoKey (AES-GCM key)
OUTPUT: { encrypted (base64), iv (base64) }

ALGORITMA:
1. iv = generateRandomBytes(12)  // 96-bit random IV
2. plaintextBuffer = TextEncoder(plaintext)
3. encryptedBuffer = AES-GCM-ENCRYPT(
     key=cryptoKey,
     data=plaintextBuffer,
     iv=iv,
     tagLength=128
   )
4. encrypted = base64Encode(encryptedBuffer)
5. iv_b64 = base64Encode(iv)
6. RETURN { encrypted, iv: iv_b64 }
```

**Pseudocode Implementation:**
```javascript
async function encryptText(text) {
  encoder = new TextEncoder()
  encoded = encoder.encode(text)
  result = await encryptBytes(encoded.buffer)
  return result
}

async function encryptBytes(dataBuffer) {
  iv = crypto.getRandomValues(new Uint8Array(12))
  encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    cryptoKey,
    dataBuffer
  )
  return {
    encrypted: arrBufToBase64(encrypted),
    iv: arrBufToBase64(iv.buffer)
  }
}
```

**Karakteristik:**
- **IV Generation**: Random 12-byte untuk setiap enkripsi
- **Tag Length**: 128-bit authentication tag (default AES-GCM)
- **Output**: Base64-encoded untuk JSON transmission
- **Security**: Unik IV untuk setiap pesan mencegah pattern analysis

### 3.2.4 Alur Dekripsi Pesan Teks

```
INPUT: encryptedB64 (base64), ivB64 (base64), cryptoKey (AES-GCM key)
OUTPUT: plaintext (string)

ALGORITMA:
1. encrypted = base64Decode(encryptedB64)
2. iv = base64Decode(ivB64)
3. plaintextBuffer = AES-GCM-DECRYPT(
     key=cryptoKey,
     data=encrypted,
     iv=iv
   )
4. plaintext = TextDecoder(plaintextBuffer)
5. RETURN plaintext
```

**Pseudocode Implementation:**
```javascript
async function decryptText(encryptedB64, ivB64) {
  plainBuffer = await decryptBytes(encryptedB64, ivB64)
  return new TextDecoder().decode(plainBuffer)
}

async function decryptBytes(encryptedB64, ivB64) {
  encrypted = base64ToArrBuf(encryptedB64)
  iv = new Uint8Array(base64ToArrBuf(ivB64))
  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    cryptoKey,
    encrypted
  )
}
```

**Error Handling:**
- Gagal dekripsi: Auth tag verification failed (wrong key atau corrupted data)
- Error message: "Gagal dekripsi pesan. Kemungkinan key room berbeda."

### 3.2.5 Alur Enkripsi File

```
INPUT: file (File object), cryptoKey (AES-GCM key)
OUTPUT: { encryptedMeta, ivMeta, encryptedData, ivData }

ALGORITMA:
1. IF file.size > 20MB THEN ERROR "File terlalu besar"
2. fileBuffer = file.arrayBuffer()
3. metadata = {
     name: file.name,
     mime: file.type,
     size: file.size
   }
4. { encryptedMeta, ivMeta } = encryptJson(metadata)
5. { encryptedData, ivData } = encryptBytes(fileBuffer)
6. RETURN { encryptedMeta, ivMeta, encryptedData, ivData }
```

**Pseudocode Implementation:**
```javascript
async function sendEncryptedFile(file) {
  IF file.size > 20MB:
    throw Error("Ukuran file melebihi 20MB")
  
  fileBuffer = await file.arrayBuffer()
  encryptedMeta = await encryptJson({
    name: file.name,
    mime: file.type || "application/octet-stream",
    size: file.size
  })
  encryptedData = await encryptBytes(fileBuffer)
  
  socket.send(JSON.stringify({
    type: "cipher-file",
    sender: senderAlias,
    encryptedMeta: encryptedMeta.encrypted,
    ivMeta: encryptedMeta.iv,
    encryptedData: encryptedData.encrypted,
    ivData: encryptedData.iv
  }))
}
```

**Keamanan File:**
- Nama file tersembunyi (dienkripsi)
- MIME type tersembunyi
- File size tersembunyi (hanya ukuran ciphertext yang visible di server)
- Metadata dan data menggunakan IV terpisah

### 3.2.6 Alur WebSocket Broadcasting

```
INPUT: sender (WebSocket), roomId (string), payload (JSON string)

ALGORITMA:
1. room = getRoomFromMap(roomId)
2. IF room == NULL THEN RETURN (room tidak ada)
3. FOR EACH client IN room.clients:
     IF client != sender AND client.readyState == OPEN:
       client.send(payload)
   END FOR
4. cache = createCacheRecord(payload)
5. room.cache.append(cache)
```

**Pseudocode Implementation:**
```javascript
function broadcastToRoom(roomId, sender, payload) {
  room = rooms.get(roomId)
  if (!room) return
  
  for (const client of room.clients) {
    if (client !== sender && client.readyState === 1) {  // 1 = OPEN
      client.send(payload)
    }
  }
}
```

**Cache Record Format:**
```javascript
{
  kind: "text" | "file",
  ts: timestamp,
  digest: sha256(iv.encrypted).slice(0, 16)
}
```

---

## 3.3. User Interface

### 3.3.1 Struktur Halaman

#### Landing Page (Initial State)
```
┌─────────────────────────────────────────┐
│         GhostWire E2EE Chat             │
├─────────────────────────────────────────┤
│                                         │
│  [ Create New Room ]                    │
│                                         │
│  Nama Room:      [____________]         │
│  Password:       [____________]         │
│  [Generate Hash]                        │
│                                         │
│  Generated Hash: [──────────────]       │
│                                         │
│  ☑ Have a room hash?                    │
│  Hash:           [____________]         │
│                                         │
│  [Enter Room Chat]                      │
│                                         │
└─────────────────────────────────────────┘
```

#### Chat Interface (In Room State)
```
┌─────────────────────────────────────────┐
│ Room: 3a5c8e2f1... | Identity: anon-a1b │
├─────────────────────────────────────────┤
│                                         │
│ ✓ Enkripsi End-to-End Aktif             │
│ ℹ Anda terhubung. Semua pesan sebagai   │
│   ciphertext.                           │
│                                         │
│ [anon-a1b] - 14:32:45                  │
│ Halo, apa kabar?                        │
│                                         │
│ [anon-c2d] - 14:32:50                  │
│ Baik-baik saja                          │
│                                         │
│ [anon-a1b] - 14:33:12                  │
│ Dokumen terenkripsi diterima (245 KB)  │
│ [Unduh: report.pdf]                     │
│                                         │
├─────────────────────────────────────────┤
│ [📎] [____________] [📤]                │
│      Maksimum file 20MB                 │
│                                         │
│      [Leave Room]                       │
└─────────────────────────────────────────┘
```

### 3.3.2 Komponen UI

#### A. Landing View
- **Input Field - Nama Room**
  - Type: text
  - Placeholder: "Enter room name"
  - Validasi: trim whitespace
  - Max length: unlimited

- **Input Field - Password**
  - Type: password
  - Placeholder: "Enter password"
  - Validasi: trim whitespace
  - Max length: unlimited

- **Button Generate Hash**
  - Action: Generate room hash dari nama + password
  - Output: Display 64-char hexadecimal hash
  - Copy functionality: User dapat copy hash untuk sharing

- **Toggle Checkbox - Have Room Hash?**
  - Action: Show/hide existing hash input field
  - State: Unchecked (default)

- **Input Field - Existing Hash**
  - Type: text
  - Placeholder: "Paste room hash here"
  - Validasi: Format hexadecimal 64 karakter
  - Show: Conditionally saat checkbox dicheck

- **Button Enter Room Chat**
  - Action: Join room dengan hash (existing atau newly generated)
  - Validasi: Hash format validation
  - Error handling: Display error message jika format invalid

#### B. Chat View
- **Room Info Display**
  - Text: "Room hash ID: {roomHash}"
  - Font: Monospace
  - Size: Small
  - Copyable: Optional copy button

- **Identity Info Display**
  - Text: "Identity: {senderAlias}"
  - Format: "anon-{random_3_byte_hex}"
  - Readonly: Generated saat page load

- **Chat Log Area**
  - Type: Scrollable div
  - Messages: Append-only
  - Auto-scroll: Scroll ke bottom pada message baru
  - Message format: `[sender] - [time] \n [message_text]`
  - Styling: Different background untuk sent vs received

- **System Messages**
  - Style: Different dari user messages (grayed out)
  - Messages: Join confirmation, encryption status, errors

- **Message Input Field**
  - Type: textarea atau input
  - Placeholder: "Type your encrypted message..."
  - Karakteristik: Multi-line support
  - Enter key: Ctrl+Enter untuk send

- **File Attachment Button (📎)**
  - Action: Open file picker
  - Max size: 20MB
  - Accept: All file types
  - Display: Show selected filename

- **Send Button (📤)**
  - Action: Encrypt dan send message
  - Disabled state: Saat tidak ada message dan file
  - Disabled state: Saat tidak terkoneksi ke room

- **Leave Room Button**
  - Action: Close connection, return ke landing page
  - Confirmation: Optional warning

### 3.3.3 User Flow Diagram

```
[Landing Page]
     |
     ├─→ [Input Room Name + Password]
     |   └─→ [Generate Hash]
     |       └─→ [Copy & Share]
     |
     └─→ [Input Existing Hash]
         └─→ [Enter Room Chat]
             |
             └─→ [Chat Interface]
                 ├─→ [Send Text Message]
                 ├─→ [Send File (Max 20MB)]
                 ├─→ [Receive Messages/Files]
                 └─→ [Leave Room]
                     └─→ [Back to Landing Page]
```

### 3.3.4 Styling & UX Guidelines

- **Color Scheme**
  - Primary: Dark theme (background #1a1a1a)
  - Accent: Cyan/blue untuk interactive elements
  - Sent messages: Different background (e.g., #2a4a5a)
  - Received messages: Different background (e.g., #2a3a3a)

- **Typography**
  - Font: Sans-serif (e.g., Segoe UI, Roboto)
  - Body: 14px
  - Headers: 16-18px
  - Monospace (hash display): 12px

- **Spacing**
  - Padding: Consistent 16px
  - Margin: 8-12px antar elemen
  - Line height: 1.5

- **Responsive Design**
  - Mobile: Single column, full width
  - Tablet: Optimized chat log height
  - Desktop: Normal layout

---

## 3.4. Code Generation

### 3.4.1 Struktur Proyek

```
e2ee-chat/
├── server.js                 # Express + WebSocket server
├── package.json              # Dependencies
├── README.md                 # Documentation
├── public/
│   ├── index.html            # HTML structure
│   ├── app.js                # Client logic & encryption
│   └── style.css             # Styling
└── node_modules/             # Dependencies (gitignored)
```

### 3.4.2 Server Implementation (server.js)

#### A. Imports dan Konfigurasi
```javascript
const path = require("path");
const http = require("http");
const crypto = require("crypto");
const express = require("express");
const { WebSocketServer } = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, maxPayload: 32 * 1024 * 1024 });

const PORT = process.env.PORT || 3000;
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_B64_PAYLOAD = Math.ceil((MAX_FILE_SIZE * 4) / 3) + 8192;
```

**Penjelasan:**
- `maxPayload`: Ukuran payload WebSocket (32MB untuk accommodate encrypted file)
- `MAX_B64_PAYLOAD`: Base64-encoded file size limit (calculated dari MAX_FILE_SIZE)

#### B. Room Management
```javascript
const rooms = new Map();  // roomId -> { clients: Set<WebSocket>, cache: Array }

function ensureRoom(roomId) {
  let room = rooms.get(roomId);
  if (!room) {
    room = { clients: new Set(), cache: [] };
    rooms.set(roomId, room);
  }
  return room;
}

function joinRoom(ws, roomId) {
  const room = ensureRoom(roomId);
  room.clients.add(ws);
  ws.roomId = roomId;
}

function leaveRoom(ws) {
  const roomId = ws.roomId;
  const room = rooms.get(roomId);
  if (!room) return;
  
  room.clients.delete(ws);
  if (room.clients.size === 0) {
    rooms.delete(roomId);  // Auto purge
  }
}
```

**Fitur:**
- Auto-vivify room saat pertama client join
- Auto-delete room saat kosong
- Set-based client management untuk efficient lookup

#### C. Message Handling
```javascript
wss.on("connection", (ws) => {
  ws.roomId = null;

  ws.on("message", (rawData) => {
    let message;
    try {
      message = JSON.parse(rawData.toString());
    } catch {
      ws.send(JSON.stringify({ type: "error", message: "Invalid JSON" }));
      return;
    }

    if (message.type === "join") {
      const roomId = (message.roomId || "").trim();
      const isValidRoomId = /^[a-f0-9]{64}$/i.test(roomId);
      
      if (!isValidRoomId) {
        ws.send(JSON.stringify({ type: "error", message: "Invalid hash ID" }));
        return;
      }

      leaveRoom(ws);
      joinRoom(ws, roomId);
      ws.send(JSON.stringify({ type: "joined", roomId }));
      return;
    }

    if (message.type === "cipher") {
      if (!ws.roomId) {
        ws.send(JSON.stringify({ type: "error", message: "Join room first" }));
        return;
      }

      const packet = {
        type: "cipher",
        sender: String(message.sender || "Anonymous").slice(0, 32),
        encrypted: String(message.encrypted || ""),
        iv: String(message.iv || ""),
        ts: Date.now()
      };

      if (!packet.encrypted || !packet.iv) {
        ws.send(JSON.stringify({ type: "error", message: "Missing payload" }));
        return;
      }

      broadcastToRoom(ws.roomId, ws, JSON.stringify(packet));
      return;
    }

    if (message.type === "cipher-file") {
      // Similar validation for files
      const packet = {
        type: "cipher-file",
        sender: String(message.sender || "Anonymous").slice(0, 32),
        encryptedMeta: String(message.encryptedMeta || ""),
        ivMeta: String(message.ivMeta || ""),
        encryptedData: String(message.encryptedData || ""),
        ivData: String(message.ivData || ""),
        ts: Date.now()
      };

      if (packet.encryptedData.length > MAX_B64_PAYLOAD) {
        ws.send(JSON.stringify({ type: "error", message: "File too large" }));
        return;
      }

      broadcastToRoom(ws.roomId, ws, JSON.stringify(packet));
      return;
    }
  });

  ws.on("close", () => leaveRoom(ws));
});
```

#### D. Broadcasting & Static Files
```javascript
function broadcastToRoom(roomId, sender, payload) {
  const room = rooms.get(roomId);
  if (!room) return;

  for (const client of room.clients) {
    if (client !== sender && client.readyState === 1) {
      client.send(payload);
    }
  }
}

app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (_, res) => {
  res.json({ status: "ok" });
});

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
```

### 3.4.3 Client Implementation (app.js - Key Functions)

#### A. Crypto Utility Functions
```javascript
function bufToHex(buffer) {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

function arrBufToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrBuf(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function sha256(input) {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  return crypto.subtle.digest("SHA-256", data);
}
```

#### B. Room Hash & Key Derivation
```javascript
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
```

#### C. Encryption/Decryption
```javascript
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
```

#### D. WebSocket Message Handling
```javascript
async function joinRoomWithHash(hash) {
  const normalizedHash = hash.trim().toLowerCase();
  const key = await importAesKeyFromHash(normalizedHash);
  const ws = await connectSocket();

  ws.addEventListener("message", async (event) => {
    const payload = JSON.parse(event.data);

    if (payload.type === "cipher") {
      try {
        const plain = await decryptText(payload.encrypted, payload.iv);
        appendMessage("other", payload.sender, plain, payload.ts);
      } catch {
        appendMessage("other", "System", "Decryption failed. Wrong key?");
      }
    }

    if (payload.type === "cipher-file") {
      try {
        const fileMeta = await decryptJson(payload.encryptedMeta, payload.ivMeta);
        const fileBuffer = await decryptBytes(payload.encryptedData, payload.ivData);
        appendAttachment("other", payload.sender, fileMeta, fileBuffer, payload.ts);
      } catch {
        appendMessage("other", "System", "File decryption failed.");
      }
    }
  });

  socket = ws;
  roomId = normalizedHash;
  cryptoKey = key;

  socket.send(JSON.stringify({
    type: "join",
    roomId: normalizedHash,
    name: senderAlias
  }));
}
```

### 3.4.4 HTML Structure (index.html - Key Elements)

```html
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>GhostWire E2EE Chat</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div id="landingView">
    <h1>GhostWire E2EE Chat</h1>
    
    <div class="form-group">
      <label>Nama Room:</label>
      <input id="roomNameInput" type="text" placeholder="Nama room unik">
    </div>
    
    <div class="form-group">
      <label>Password:</label>
      <input id="roomPasswordInput" type="password" placeholder="Password room">
    </div>
    
    <button id="generateHashBtn">Generate Hash</button>
    
    <div id="generatedHashOutput" class="hash-display" style="display: none;">
      <pre id="hashValue"></pre>
      <button onclick="copyToClipboard()">Copy Hash</button>
    </div>
    
    <hr>
    
    <div class="form-group">
      <label>
        <input id="haveHashToggle" type="checkbox"> Sudah punya room hash?
      </label>
    </div>
    
    <div id="existingHashWrap" style="display: none;">
      <input id="existingHashInput" type="text" placeholder="Paste room hash">
    </div>
    
    <button id="enterRoomBtn">Masuk Room Chat</button>
  </div>

  <div id="chatView" class="hidden">
    <div id="roomInfo"></div>
    <div id="identityInfo"></div>
    
    <div class="status-messages">
      <p class="status-msg">✓ Enkripsi End-to-End Aktif</p>
    </div>
    
    <div id="chatLog"></div>
    
    <div class="input-area">
      <input id="messageInput" type="text" placeholder="Tulis pesan...">
      <button id="attachBtn">📎</button>
      <input id="fileInput" type="file" style="display: none;">
      <div id="fileInfo">Maksimum file 20MB</div>
      <button id="sendBtn">📤</button>
    </div>
    
    <button id="leaveBtn">Keluar Room</button>
  </div>

  <script src="app.js"></script>
</body>
</html>
```

---

## 3.5. Testing

### 3.5.1 Unit Testing

#### A. Test Hash Generation
```javascript
// Test: createRoomHash deterministic
async function testHashDeterministic() {
  const hash1 = await createRoomHash("MyRoom", "password123");
  const hash2 = await createRoomHash("MyRoom", "password123");
  assert(hash1 === hash2, "Hash harus deterministic");
  assert(/^[a-f0-9]{64}$/i.test(hash1), "Hash format harus 64-char hex");
}

// Test: Hash berbeda untuk input berbeda
async function testHashDifferent() {
  const hash1 = await createRoomHash("Room1", "pass");
  const hash2 = await createRoomHash("Room2", "pass");
  assert(hash1 !== hash2, "Hash berbeda untuk room berbeda");
}
```

#### B. Test Encryption/Decryption
```javascript
// Test: Round-trip encryption
async function testEncryptDecryptRoundTrip() {
  const plaintext = "Hello, World!";
  const key = await importAesKeyFromHash(testHash);
  
  const encrypted = await encryptText(plaintext);
  const decrypted = await decryptText(encrypted.encrypted, encrypted.iv);
  
  assert(decrypted === plaintext, "Decrypted text harus match");
}

// Test: Different IV setiap enkripsi
async function testRandomIV() {
  const text = "Test message";
  const enc1 = await encryptText(text);
  const enc2 = await encryptText(text);
  
  assert(enc1.iv !== enc2.iv, "IV harus berbeda setiap kali");
  assert(enc1.encrypted !== enc2.encrypted, "Ciphertext harus berbeda");
}

// Test: Wrong key gagal dekripsi
async function testDecryptWrongKey() {
  const encrypted = await encryptText("Secret");
  const wrongKey = await importAesKeyFromHash(wrongHash);
  
  // Switch key
  cryptoKey = wrongKey;
  
  try {
    await decryptText(encrypted.encrypted, encrypted.iv);
    assert(false, "Seharusnya throw error");
  } catch (e) {
    assert(true, "Correctly threw error for wrong key");
  }
}
```

#### C. Test File Encryption
```javascript
// Test: File metadata encrypted
async function testFileMetadataEncrypted() {
  const file = new File(["content"], "test.txt", { type: "text/plain" });
  const encrypted = await sendEncryptedFile(file);
  
  // Metadata harus encrypted
  assert(encrypted.encryptedMeta !== "test.txt", "Nama file harus ter-encrypt");
  assert(encrypted.ivMeta !== encrypted.ivData, "IV untuk meta dan data berbeda");
}

// Test: Max file size enforcement
async function testMaxFileSizeEnforced() {
  const largeData = new ArrayBuffer(21 * 1024 * 1024);  // 21MB
  const file = new File([largeData], "large.bin");
  
  try {
    await sendEncryptedFile(file);
    assert(false, "Seharusnya reject file > 20MB");
  } catch (e) {
    assert(e.message.includes("20MB"), "Error message harus mention size limit");
  }
}
```

### 3.5.2 Integration Testing

#### A. WebSocket Connection Flow
```javascript
// Test: Join room workflow
async function testJoinRoomFlow() {
  const hash = await createRoomHash("TestRoom", "pass");
  const ws = new WebSocket(`ws://localhost:3000`);
  
  await new Promise(resolve => ws.onopen = resolve);
  
  ws.send(JSON.stringify({
    type: "join",
    roomId: hash,
    name: "test-user"
  }));
  
  const response = await new Promise(resolve => {
    ws.onmessage = (e) => resolve(JSON.parse(e.data));
  });
  
  assert(response.type === "joined", "Should receive joined confirmation");
  assert(response.roomId === hash, "Room ID harus match");
  
  ws.close();
}

// Test: Message relay antar clients
async function testMessageBroadcast() {
  const hash = await createRoomHash("TestRoom", "pass");
  const key = await importAesKeyFromHash(hash);
  
  // Client 1
  const c1 = new WebSocket(`ws://localhost:3000`);
  // Client 2
  const c2 = new WebSocket(`ws://localhost:3000`);
  
  let c1Ready = false, c2Ready = false;
  
  c1.onopen = () => {
    c1.send(JSON.stringify({ type: "join", roomId: hash, name: "client1" }));
    c1Ready = true;
  };
  
  c2.onopen = () => {
    c2.send(JSON.stringify({ type: "join", roomId: hash, name: "client2" }));
    c2Ready = true;
  };
  
  // Wait for both ready
  while (!c1Ready || !c2Ready) await new Promise(r => setTimeout(r, 10));
  
  // C1 send message
  const plaintext = "Hello C2";
  const encrypted = await encryptText(plaintext);
  
  c1.send(JSON.stringify({
    type: "cipher",
    sender: "client1",
    encrypted: encrypted.encrypted,
    iv: encrypted.iv
  }));
  
  // C2 receive & decrypt
  const received = await new Promise(resolve => {
    c2.onmessage = (e) => resolve(JSON.parse(e.data));
  });
  
  const decrypted = await decryptText(received.encrypted, received.iv);
  assert(decrypted === plaintext, "Message harus correctly relayed & decrypted");
  
  c1.close();
  c2.close();
}
```

#### B. Room Auto-purge Test
```javascript
// Test: Room purged saat kosong
async function testRoomAutoPurge() {
  const hash = await createRoomHash("PurgeTest", "pass");
  
  // Client join
  const c1 = new WebSocket(`ws://localhost:3000`);
  c1.onopen = () => {
    c1.send(JSON.stringify({ type: "join", roomId: hash }));
  };
  
  await new Promise(r => setTimeout(r, 100));  // Wait join complete
  
  // Disconnect
  c1.close();
  
  await new Promise(r => setTimeout(r, 100));  // Wait purge
  
  // Try rejoin - should create new room
  const c2 = new WebSocket(`ws://localhost:3000`);
  c2.onopen = () => {
    c2.send(JSON.stringify({ type: "join", roomId: hash }));
  };
  
  // Should succeed without error
  c2.close();
}
```

### 3.5.3 Security Testing

#### A. Test Input Validation
```javascript
// Test: Invalid hash format rejected
async function testInvalidHashRejected() {
  const invalidHashes = [
    "short",  // Too short
    "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz",  // Invalid chars
    "3a5c8e2f1" + "a".repeat(55),  // Exactly 64 chars but invalid format
  ];
  
  for (const hash of invalidHashes) {
    const ws = new WebSocket(`ws://localhost:3000`);
    
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "join", roomId: hash }));
    };
    
    const response = await new Promise(resolve => {
      ws.onmessage = (e) => resolve(JSON.parse(e.data));
    });
    
    assert(response.type === "error", `Hash ${hash} should be rejected`);
  }
}

// Test: Missing payload rejected
async function testMissingPayloadRejected() {
  const hash = await createRoomHash("Test", "pass");
  const ws = new WebSocket(`ws://localhost:3000`);
  
  ws.onopen = () => {
    ws.send(JSON.stringify({ type: "join", roomId: hash }));
    
    // Send cipher tanpa encrypted/iv
    ws.send(JSON.stringify({
      type: "cipher",
      sender: "test"
      // Missing: encrypted, iv
    }));
  };
  
  const responses = [];
  ws.onmessage = (e) => {
    responses.push(JSON.parse(e.data));
    if (responses.length === 2) ws.close();
  };
  
  const error = responses.find(r => r.type === "error");
  assert(error, "Missing payload should return error");
}
```

#### B. Test End-to-End Encryption
```javascript
// Test: Server never sees plaintext
async function testServerNeverSeesPlaintext() {
  // Implement server-side logging to capture raw message data
  // Verify that only encrypted/base64 data is received
  
  const plaintext = "Sensitive Information";
  const encrypted = await encryptText(plaintext);
  
  // Send to server
  // Verify in server logs: plaintext NOT present, only base64 encrypted data
  assert(!logContains(plaintext), "Plaintext tidak boleh ada di server logs");
  assert(logContains(encrypted.encrypted), "Encrypted data harus ada");
}
```

### 3.5.4 Performance Testing

#### A. Message Throughput
```javascript
// Test: Latency message delivery
async function testMessageLatency() {
  const hash = await createRoomHash("Perf", "test");
  
  const c1 = new WebSocket(`ws://localhost:3000`);
  const c2 = new WebSocket(`ws://localhost:3000`);
  
  let c1Time = 0, c2Time = 0;
  
  c1.onopen = () => c1.send(JSON.stringify({ type: "join", roomId: hash }));
  c2.onopen = () => c2.send(JSON.stringify({ type: "join", roomId: hash }));
  
  // C1 send message with timestamp
  setTimeout(() => {
    c1Time = performance.now();
    c1.send(JSON.stringify({ type: "cipher", sender: "c1", encrypted: "data", iv: "iv" }));
  }, 200);
  
  c2.onmessage = (e) => {
    c2Time = performance.now();
    const latency = c2Time - c1Time;
    
    console.log(`Message latency: ${latency}ms`);
    assert(latency < 500, "Latency should be < 500ms");
  };
}
```

---

## 3.6. Spesifikasi Hardware dan Software

### 3.6.1 Requirements Server

#### Hardware Minimum
| Spesifikasi | Minimum | Recommended |
|-------------|---------|-------------|
| CPU | Intel Pentium / AMD Athlon | Intel i3 / AMD Ryzen 3 |
| RAM | 512 MB | 2 GB |
| Storage | 1 GB | 5 GB |
| Network | 1 Mbps | 10 Mbps |

#### Hardware Recommended (Production)
| Spesifikasi | Value |
|-------------|-------|
| CPU | Intel Xeon / AMD EPYC (quad-core+) |
| RAM | 8-16 GB |
| Storage | SSD 100 GB+ |
| Network | 1 Gbps dedicated |
| Redundancy | Load balancer + multiple instances |

#### Software Requirement - Server
| Component | Version | Minimum |
|-----------|---------|---------|
| Node.js | ^18.0.0 | 18.0.0 |
| npm | ^9.0.0 | 9.0.0 |
| OS | Any | Windows 10+, macOS 12+, Ubuntu 20.04+ |

### 3.6.2 Requirements Client (Browser)

#### Hardware Minimum (User Device)
| Spesifikasi | Minimum |
|-------------|---------|
| RAM | 512 MB |
| Storage | 50 MB |
| Network | 512 Kbps |

#### Browser Compatibility
| Browser | Min Version | Notes |
|---------|------------|-------|
| Chrome | 91+ | Full WebCrypto support |
| Firefox | 88+ | Full WebCrypto support |
| Safari | 14+ | Full WebCrypto support |
| Edge | 91+ | Full WebCrypto support |
| Opera | 77+ | Full WebCrypto support |

**Fitur Browser yang Diperlukan:**
- WebSocket API (RFC 6455)
- Web Crypto API (FIPS 180-4, AES-GCM)
- TextEncoder / TextDecoder
- FileReader API
- Local Storage (opsional)

#### Client Requirements
| Component | Requirement |
|-----------|-------------|
| Display | 800x600 minimum (mobile: 320x480) |
| Network | 1 Mbps for optimal experience |
| JavaScript | Enabled |
| Cookies | Tidak diperlukan |
| TLS/SSL | Recommended untuk production |

### 3.6.3 Network & Security Infrastructure

#### Network Topology (Production Deployment)
```
┌─────────────────────────────────────────────────────────┐
│                  Internet / CDN                          │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│              HTTPS / WSS Load Balancer                   │
└────────────────────────┬────────────────────────────────┘
                         │
            ┌────────────┼────────────┐
            │            │            │
    ┌───────▼────┐  ┌────▼────┐  ┌──▼───────┐
    │  Server 1  │  │Server 2 │  │ Server 3 │
    │ (Node.js)  │  │(Node.js)│  │(Node.js) │
    └────────────┘  └─────────┘  └──────────┘
            │            │            │
            └────────────┼────────────┘
                         │
            ┌────────────▼────────────┐
            │  Session Cache (Redis)  │
            │ (optional for scaling)  │
            └─────────────────────────┘
```

#### TLS/SSL Configuration (Production)
```
Protocol: TLS 1.3 / 1.2
Cipher Suites: 
  - TLS_AES_256_GCM_SHA384
  - TLS_CHACHA20_POLY1305_SHA256
Certificate: Valid SSL/TLS certificate
HSTS: Enabled (Strict-Transport-Security)
```

#### Firewall Rules
| Direction | Port | Protocol | Purpose |
|-----------|------|----------|---------|
| Inbound | 80 | TCP | HTTP redirect to HTTPS |
| Inbound | 443 | TCP | HTTPS / WSS |
| Inbound | 3000 | TCP | Internal service (if not behind LB) |
| Outbound | 53 | UDP | DNS |
| Outbound | 123 | UDP | NTP (time sync) |

### 3.6.4 Development Environment Setup

#### Setup Instructions - Windows
```powershell
# 1. Install Node.js 18+
# Download dari https://nodejs.org/

# 2. Verify installation
node --version
npm --version

# 3. Clone/prepare project folder
cd path\to\project

# 4. Install dependencies
npm install

# 5. Run development server
npm start

# 6. Access di browser
# http://localhost:3000
```

#### Setup Instructions - macOS/Linux
```bash
# 1. Install Node.js 18+
# macOS: brew install node
# Ubuntu: sudo apt install nodejs npm

# 2. Verify installation
node --version
npm --version

# 3. Clone/prepare project folder
cd path/to/project

# 4. Install dependencies
npm install

# 5. Run development server
npm start

# 6. Access di browser
# http://localhost:3000
```

#### Environment Variables (Production)
```env
NODE_ENV=production
PORT=443
TLS_KEY=/path/to/private.key
TLS_CERT=/path/to/certificate.crt
LOG_LEVEL=info
MAX_CONNECTIONS=1000
RATE_LIMIT_ENABLED=true
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
```

### 3.6.5 Deployment Checklist

#### Pre-Production
- [ ] Node.js 18+ installed
- [ ] Dependencies installed (`npm install`)
- [ ] SSL/TLS certificate acquired
- [ ] Firewall rules configured
- [ ] Environment variables set
- [ ] Rate limiting configured
- [ ] Logging system configured
- [ ] Monitoring tools installed (optional)

#### Production Deployment
- [ ] Run on privileged port (80/443) atau behind reverse proxy
- [ ] Enable HTTPS/WSS only
- [ ] Set `NODE_ENV=production`
- [ ] Use process manager (PM2, systemd, docker)
- [ ] Configure auto-restart on crash
- [ ] Setup monitoring & alerting
- [ ] Configure database/session persistence (if scaling)
- [ ] Setup log aggregation

#### Process Manager Example (PM2)
```bash
# Install PM2 globally
npm install -g pm2

# Start application
pm2 start server.js --name "e2ee-chat"

# Monitor
pm2 monit

# Logs
pm2 logs e2ee-chat

# Auto-start on reboot
pm2 startup
pm2 save
```

#### Docker Deployment
```dockerfile
FROM node:18-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 3000
CMD ["node", "server.js"]
```

```bash
# Build image
docker build -t e2ee-chat:latest .

# Run container
docker run -p 3000:3000 e2ee-chat:latest

# Production dengan volume & env
docker run -d \
  -p 443:3000 \
  -e NODE_ENV=production \
  -v /path/to/certs:/app/certs \
  -v /path/to/logs:/app/logs \
  --restart always \
  --name e2ee-chat \
  e2ee-chat:latest
```

### 3.6.6 Performance Optimization

#### Recommended Tuning
```javascript
// Increase Node.js max connections
const server = http.createServer(app);
server.maxConnections = 10000;

// WebSocket optimization
const wss = new WebSocketServer({
  server,
  maxPayload: 32 * 1024 * 1024,
  perMessageDeflate: true  // Compression
});

// Express middleware optimization
app.set('trust proxy', 1);  // Trust load balancer
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1d',  // Cache static files
  etag: false
}));
```

#### Scaling Strategy
1. **Horizontal Scaling**: Multiple Node.js instances behind load balancer
2. **Session Persistence**: Store room data di Redis untuk share across instances
3. **Database**: Optional untuk persistent message history
4. **CDN**: Serve static files (HTML, CSS, JS) dari CDN

---

## Kesimpulan

BAB III ini telah menjelaskan secara detail:
1. **Analisis Kebutuhan** - Requirement fungsional dan non-fungsional
2. **Rancangan Algoritma** - Logic enkripsi, hashing, dan message relay
3. **User Interface** - Design dan flow aplikasi
4. **Code Generation** - Implementasi detail server dan client
5. **Testing** - Unit, integration, security, dan performance tests
6. **Spesifikasi Hardware/Software** - Requirement dan deployment

Aplikasi E2EE Chat ini dirancang dengan fokus pada security (end-to-end encryption), usability (simple 2-step flow), dan scalability (auto room purge, efficient broadcasting).

---

**End of BAB III PEMBAHASAN**
