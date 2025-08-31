const express = require("express");
const app = express();
const http = require("http").createServer(app);
const io = require("socket.io")(http);
const path = require("path");

app.use(express.static(path.join(__dirname, "public")));

const rooms = {}; // { roomKey: { messages: [], users: {}, lastSeen: {} } }

io.on("connection", (socket) => {
  socket.roomsJoined = {}; // このソケットが参加しているルームを管理

  socket.on("joinRoom", ({ room, name }) => {
    if (!room || !name) return;
    if (!rooms[room]) rooms[room] = { messages: [], users: {}, lastSeen: {} };

    rooms[room].users[socket.id] = name;
    rooms[room].lastSeen[socket.id] = Date.now();
    socket.roomsJoined[room] = name;

    socket.join(room);

    // 最新20件だけ送る
    const last20 = rooms[room].messages.slice(-20);
    socket.emit("chatHistory", { room, messages: last20 });

    io.to(room).emit("updateUsers", { room, users: Object.values(rooms[room].users) });
  });

  socket.on("chatMessage", ({ room, text }) => {
    if (!room || !text || !rooms[room]) return;
    const senderId = socket.id;
    const name = rooms[room].users[senderId] || "名無しさん";
    const message = { name, text, senderId };
    rooms[room].messages.push(message);
    io.to(room).emit("chatMessage", { room, message });
  });

  socket.on("changeName", ({ room, newName }) => {
    if (!room || !rooms[room]) return;
    socket.roomsJoined[room] = newName;
    rooms[room].users[socket.id] = newName;
    io.to(room).emit("updateUsers", { room, users: Object.values(rooms[room].users) });
  });

  socket.on("loadMore", ({ room, loadedCount }) => {
    if (!room || !rooms[room]) return;
    const allMessages = rooms[room].messages;
    const start = Math.max(0, allMessages.length - loadedCount - 20);
    const end = allMessages.length - loadedCount;
    const more = allMessages.slice(start, end);
    socket.emit("moreHistory", { room, messages: more });
  });

  socket.on("disconnect", () => {
    for (const room in socket.roomsJoined) {
      if (!rooms[room]) continue;
      rooms[room].lastSeen[socket.id] = Date.now();
      setTimeout(() => {
        const lastSeen = rooms[room]?.lastSeen[socket.id];
        if (lastSeen && Date.now() - lastSeen >= 3600000) { // 1時間
          delete rooms[room].users[socket.id];
          delete rooms[room].lastSeen[socket.id];
          io.to(room).emit("updateUsers", { room, users: Object.values(rooms[room].users) });
        }
      }, 3600000);
    }
  });
});

http.listen(3000, () => {
  console.log("listening on *:3000");
});
