const path = require("path");
const http = require("http");
const crypto = require("crypto");
const express = require("express");
const { WebSocketServer } = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const PORT = process.env.PORT || 3000;

// Room map: roomId -> Set<WebSocket>
const rooms = new Map();

function roomTag(roomId) {
  return `${roomId.slice(0, 10)}...${roomId.slice(-6)}`;
}

function logEncryptedRelay(packet, currentRoomId) {
  const digest = crypto
    .createHash("sha256")
    .update(`${packet.iv}.${packet.encrypted}`)
    .digest("hex")
    .slice(0, 20);

  console.log(
    `[E2EE-RELAY] room=${roomTag(currentRoomId)} sender=${packet.sender} cipherLen=${packet.encrypted.length} ivLen=${packet.iv.length} digest=${digest}`
  );
}

function joinRoom(ws, roomId) {
  let room = rooms.get(roomId);
  if (!room) {
    room = new Set();
    rooms.set(roomId, room);
  }

  room.add(ws);
  ws.roomId = roomId;
  console.log(`[ROOM-JOIN] room=${roomTag(roomId)} members=${room.size}`);
}

function leaveRoom(ws) {
  const roomId = ws.roomId;
  if (!roomId) {
    return;
  }

  const room = rooms.get(roomId);
  if (!room) {
    ws.roomId = null;
    return;
  }

  room.delete(ws);
  if (room.size === 0) {
    console.log(`[ROOM-EMPTY] room=${roomTag(roomId)} removed=true`);
    rooms.delete(roomId);
  } else {
    console.log(`[ROOM-LEAVE] room=${roomTag(roomId)} members=${room.size}`);
  }

  ws.roomId = null;
}

function broadcastToRoom(roomId, sender, payload) {
  const room = rooms.get(roomId);
  if (!room) {
    return;
  }

  for (const client of room) {
    if (client !== sender && client.readyState === 1) {
      client.send(payload);
    }
  }
}

wss.on("connection", (ws) => {
  ws.roomId = null;

  ws.on("message", (rawData) => {
    let message;

    try {
      message = JSON.parse(rawData.toString());
    } catch {
      ws.send(JSON.stringify({ type: "error", message: "Invalid JSON format." }));
      return;
    }

    if (message.type === "join") {
      const roomId = (message.roomId || "").trim();

      // SHA-256 hex is 64 characters.
      const isValidRoomId = /^[a-f0-9]{64}$/i.test(roomId);
      if (!isValidRoomId) {
        ws.send(JSON.stringify({ type: "error", message: "Invalid room hash ID." }));
        return;
      }

      leaveRoom(ws);
      joinRoom(ws, roomId);
      ws.send(JSON.stringify({ type: "joined", roomId }));
      return;
    }

    if (message.type === "cipher") {
      if (!ws.roomId) {
        ws.send(JSON.stringify({ type: "error", message: "Join a room first." }));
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
        ws.send(JSON.stringify({ type: "error", message: "Missing encrypted payload." }));
        return;
      }

      logEncryptedRelay(packet, ws.roomId);
      broadcastToRoom(ws.roomId, ws, JSON.stringify(packet));
      return;
    }

    ws.send(JSON.stringify({ type: "error", message: "Unknown message type." }));
  });

  ws.on("close", () => {
    leaveRoom(ws);
  });

  ws.on("error", () => {
    leaveRoom(ws);
  });
});

app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (_, res) => {
  res.json({ status: "ok" });
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Secure chat server listening on http://localhost:${PORT}`);
});
