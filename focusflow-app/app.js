// ======================
// STATE
// ======================
let tasks = JSON.parse(localStorage.getItem("tasks")) || [];
let sessions = JSON.parse(localStorage.getItem("sessions")) || [];

let activeTask = null;

let timer = 1500; // 25 min
let running = false;
let interval = null;
let mode = "focus";

// ======================
// UI HELPERS
// ======================
function updateUI() {
  document.getElementById("time").innerText = formatTime(timer);

  const taskText = tasks.find(t => t.id === activeTask)?.text;
  document.getElementById("activeTaskText").innerText =
    taskText || "No task selected";

  renderTasks();
  updateAnalytics();
}

// ======================
// TIMER
// ======================
function startPause() {
  running = !running;

  if (running) {
    interval = setInterval(() => {
      timer--;

      if (timer <= 0) {
        completeSession();
      }

      updateUI();
    }, 1000);
  } else {
    clearInterval(interval);
  }
}

function resetTimer() {
  clearInterval(interval);
  running = false;
  timer = 1500;
  updateUI();
}

function completeSession() {
  clearInterval(interval);
  running = false;

  sessions.push({
    task: tasks.find(t => t.id === activeTask)?.text || "None",
    duration: 25
  });

  localStorage.setItem("sessions", JSON.stringify(sessions));

  timer = 300; // short break
  updateUI();
}

// ======================
// TASKS
// ======================
function addTask() {
  const input = document.getElementById("taskInput");
  const text = input.value.trim();

  if (!text) return;

  tasks.push({
    id: Date.now(),
    text
  });

  input.value = "";
  saveTasks();
  updateUI();
}

function renderTasks() {
  const list = document.getElementById("taskList");
  list.innerHTML = "";

  tasks.forEach(task => {
    const li = document.createElement("li");

    li.innerHTML = `
      ${task.text}
      <div>
        <button onclick="selectTask(${task.id})">Select</button>
        <button onclick="deleteTask(${task.id})">X</button>
      </div>
    `;

    list.appendChild(li);
  });
}

function selectTask(id) {
  activeTask = id;
  updateUI();
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  if (activeTask === id) activeTask = null;

  saveTasks();
  updateUI();
}

function saveTasks() {
  localStorage.setItem("tasks", JSON.stringify(tasks));
}

// ======================
// ANALYTICS
// ======================
function updateAnalytics() {
  const totalMinutes = sessions.reduce((sum, s) => sum + s.duration, 0);

  document.getElementById("totalMinutes").innerText = totalMinutes;
  document.getElementById("totalSessions").innerText = sessions.length;
}

// ======================
// NAVIGATION
// ======================
function switchTab(tab) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  document.getElementById(tab).classList.add("active");
}

// ======================
// UTILS
// ======================
function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

// ======================
// INIT
// ======================
updateUI();