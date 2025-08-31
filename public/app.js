const socket = io();
const loginDiv = document.getElementById("login");
const chatDiv = document.getElementById("chat");
const nameInput = document.getElementById("nameInput");
const roomInput = document.getElementById("roomInput");
const joinBtn = document.getElementById("joinBtn");
const roomsContainer = document.getElementById("roomsContainer");

const rooms = {}; // { roomName: { div, messagesDiv, input, sendBtn, loadedCount, usersDiv } }

function appendMessage(room, { name, text, senderId }, toTop = false) {
  const messagesDiv = rooms[room].messagesDiv;
  const div = document.createElement("div");
  div.classList.add("message");
  div.classList.add(senderId === socket.id ? "self" : "other");
  div.textContent = `${name}: ${text}`;
  if (toTop) messagesDiv.prepend(div);
  else messagesDiv.appendChild(div);
}

function scrollToBottomIfNeeded(room) {
  const messagesDiv = rooms[room].messagesDiv;
  const threshold = 50;
  const isAtBottom =
    messagesDiv.scrollHeight - messagesDiv.scrollTop - messagesDiv.clientHeight < threshold;
  if (isAtBottom) messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

joinBtn.onclick = () => {
  const name = nameInput.value || "名無しさん";
  const room = roomInput.value || "default";

  if (rooms[room]) return; // 既に参加済み

  // UI 作成
  const roomDiv = document.createElement("div");
  roomDiv.classList.add("room");
  const roomTitle = document.createElement("h3");
  roomTitle.textContent = `ルーム: ${room}`;
  const usersDiv = document.createElement("div");
  usersDiv.classList.add("users");
  const messagesDiv = document.createElement("div");
  messagesDiv.classList.add("messages");
  const msgInput = document.createElement("input");
  msgInput.placeholder = "メッセージを入力";
  const sendBtn = document.createElement("button");
  sendBtn.textContent = "送信";

  roomDiv.appendChild(roomTitle);
  roomDiv.appendChild(usersDiv);
  roomDiv.appendChild(messagesDiv);
  roomDiv.appendChild(msgInput);
  roomDiv.appendChild(sendBtn);
  roomsContainer.appendChild(roomDiv);

  rooms[room] = { div: roomDiv, messagesDiv, input: msgInput, sendBtn, loadedCount: 0, usersDiv };

  chatDiv.style.display = "block";
  loginDiv.style.display = "none";

  socket.emit("joinRoom", { room, name });

  sendBtn.onclick = () => {
    const text = msgInput.value;
    if (!text.trim()) return;
    socket.emit("chatMessage", { room, text });
    msgInput.value = "";
  };

  // スクロールで過去ログ
  messagesDiv.addEventListener("scroll", () => {
    if (messagesDiv.scrollTop === 0) {
      socket.emit("loadMore", { room, loadedCount: rooms[room].loadedCount });
    }
  });
};

// Socket イベント
socket.on("chatHistory", ({ room, messages }) => {
  if (!rooms[room]) return;
  messages.forEach((m) => appendMessage(room, m));
  rooms[room].loadedCount = messages.length;
  rooms[room].messagesDiv.scrollTop = rooms[room].messagesDiv.scrollHeight;
});

socket.on("chatMessage", ({ room, message }) => {
  if (!rooms[room]) return;
  appendMessage(room, message);
  rooms[room].loadedCount++;
  scrollToBottomIfNeeded(room);
});

socket.on("updateUsers", ({ room, users }) => {
  if (!rooms[room]) return;
  rooms[room].usersDiv.textContent = "参加中: " + users.join(", ");
});

socket.on("moreHistory", ({ room, messages }) => {
  if (!rooms[room] || messages.length === 0) return;
  const oldHeight = rooms[room].messagesDiv.scrollHeight;
  messages.forEach((m) => appendMessage(room, m, true));
  rooms[room].loadedCount += messages.length;
  rooms[room].messagesDiv.scrollTop = rooms[room].messagesDiv.scrollHeight - oldHeight;
});
