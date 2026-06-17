const STORAGE_KEY = "task-claw-arcade-state";

const starterTasks = [
  { title: "Tidy one small surface", energy: "quick", value: "normal" },
  { title: "Send the message you've been dodging", energy: "focus", value: "important" },
  { title: "Work on the biggest task for 20 minutes", energy: "deep", value: "urgent" },
  { title: "Drink water and reset your desk", energy: "quick", value: "normal" }
];

const pointsByEnergy = {
  quick: 8,
  focus: 14,
  deep: 22
};

const weightByValue = {
  normal: 2,
  important: 4,
  urgent: 6
};

const state = loadState();

const els = {
  bin: document.querySelector("#prizeBin"),
  claw: document.querySelector("#claw"),
  grab: document.querySelector("#grabButton"),
  shuffle: document.querySelector("#shuffleButton"),
  sound: document.querySelector("#soundButton"),
  form: document.querySelector("#taskForm"),
  taskInput: document.querySelector("#taskInput"),
  energy: document.querySelector("#energyInput"),
  value: document.querySelector("#valueInput"),
  list: document.querySelector("#taskList"),
  focusTitle: document.querySelector("#focusTitle"),
  focusNote: document.querySelector("#focusNote"),
  focusMeta: document.querySelector("#focusMeta"),
  complete: document.querySelector("#completeButton"),
  returnTask: document.querySelector("#returnButton"),
  clearDone: document.querySelector("#clearDoneButton"),
  tickets: document.querySelector("#ticketCount"),
  streak: document.querySelector("#streakCount"),
  toast: document.querySelector("#toast")
};

let busy = false;
let toastTimer = 0;
let audioContext = null;

render();

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = els.taskInput.value.trim();
  if (!title) return;

  state.tasks.push(createTask({
    title,
    energy: els.energy.value,
    value: els.value.value
  }));

  els.taskInput.value = "";
  saveState();
  render();
  chirp(500, 0.05);
  showToast("Capsule loaded.");
});

els.grab.addEventListener("click", grabTask);
els.shuffle.addEventListener("click", () => {
  randomizeCapsules();
  renderCapsules();
  chirp(360, 0.04);
});
els.sound.addEventListener("click", () => {
  state.sound = !state.sound;
  saveState();
  renderSound();
  showToast(state.sound ? "Sound on." : "Sound off.");
});
els.complete.addEventListener("click", completeCurrentTask);
els.returnTask.addEventListener("click", returnCurrentTask);
els.clearDone.addEventListener("click", () => {
  state.tasks = state.tasks.filter((task) => !task.done);
  saveState();
  render();
});

function loadState() {
  const fallback = {
    tasks: starterTasks.map(createTask),
    currentTaskId: null,
    tickets: 0,
    streak: 0,
    sound: true,
    capsuleLayout: {},
    claimedPrizes: []
  };

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || !Array.isArray(saved.tasks)) return fallback;
    return {
      ...fallback,
      ...saved,
      capsuleLayout: saved.capsuleLayout || {},
      claimedPrizes: Array.isArray(saved.claimedPrizes) ? saved.claimedPrizes : [],
      tasks: saved.tasks.map((task) => ({ ...createTask(task), ...task }))
    };
  } catch {
    return fallback;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function createTask(task) {
  return {
    id: task.id || crypto.randomUUID(),
    title: task.title,
    energy: task.energy || "quick",
    value: task.value || "normal",
    done: Boolean(task.done),
    createdAt: task.createdAt || Date.now()
  };
}

function render() {
  renderStats();
  renderSound();
  renderCapsules();
  renderFocus();
  renderTaskList();
}

function renderStats() {
  els.tickets.textContent = state.tickets;
  els.streak.textContent = state.streak;
}

function renderSound() {
  els.sound.textContent = state.sound ? "SND" : "OFF";
  els.sound.setAttribute("aria-label", state.sound ? "Turn sound off" : "Turn sound on");
  els.sound.title = state.sound ? "Turn sound off" : "Turn sound on";
}

function getOpenTasks() {
  return state.tasks.filter((task) => !task.done && task.id !== state.currentTaskId);
}

function renderCapsules() {
  const openTasks = getOpenTasks();
  els.bin.innerHTML = "";

  if (openTasks.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-bin";
    empty.textContent = state.currentTaskId ? "Prize in progress" : "No capsules loaded";
    els.bin.append(empty);
    return;
  }

  const rect = els.bin.getBoundingClientRect();
  const width = Math.max(rect.width, 310);
  const height = Math.max(rect.height, 260);

  openTasks.forEach((task, index) => {
    const layout = getCapsuleLayout(task.id, index, openTasks.length, width, height);
    const capsule = document.createElement("button");
    capsule.type = "button";
    capsule.className = "capsule";
    capsule.dataset.id = task.id;
    capsule.dataset.value = task.value;
    capsule.style.left = `${layout.x}%`;
    capsule.style.top = `${layout.y}%`;
    capsule.style.transform = `rotate(${layout.r}deg)`;
    capsule.setAttribute("aria-label", task.title);
    capsule.innerHTML = `<span>${escapeHtml(shorten(task.title))}</span>`;
    capsule.addEventListener("click", () => previewTask(task.id));
    els.bin.append(capsule);
  });
}

function getCapsuleLayout(id, index, total, width) {
  if (!state.capsuleLayout[id]) {
    const columns = Math.max(2, Math.floor(width / 115));
    const row = Math.floor(index / columns);
    const col = index % columns;
    const xBase = columns === 1 ? 42 : (col / (columns - 1)) * 72 + 6;
    const yBase = 30 + row * 16;
    state.capsuleLayout[id] = {
      x: clamp(xBase + randomBetween(-3, 5), 3, 78),
      y: clamp(yBase + randomBetween(-4, 7), 18, 78),
      r: Math.round(randomBetween(-16, 16))
    };
  }

  const layout = state.capsuleLayout[id];
  const spread = Math.min(total, 12) * 0.15;
  return {
    x: clamp(layout.x, 3, 82 - spread),
    y: clamp(layout.y, 18, 80),
    r: layout.r
  };
}

function randomizeCapsules() {
  state.capsuleLayout = {};
  saveState();
}

function renderFocus() {
  const task = getCurrentTask();
  els.complete.disabled = !task;
  els.returnTask.disabled = !task;

  if (!task) {
    els.focusTitle.textContent = "Add a few tasks, then play.";
    els.focusNote.textContent = "The machine will choose one capsule at a time so you can stop negotiating with the list.";
    els.focusMeta.textContent = getOpenTasks().length ? `${getOpenTasks().length} ready` : "Empty";
    return;
  }

  els.focusTitle.textContent = task.title;
  els.focusNote.textContent = rewardCopy(task);
  els.focusMeta.textContent = `${label(task.energy)} / ${label(task.value)}`;
}

function renderTaskList() {
  els.list.innerHTML = "";
  const tasks = [...state.tasks].sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt - a.createdAt);

  if (tasks.length === 0) {
    const item = document.createElement("li");
    item.className = "task-item";
    item.innerHTML = '<span class="task-dot"></span><div class="task-copy"><strong>No capsules yet</strong><span>Add one above</span></div>';
    els.list.append(item);
    return;
  }

  tasks.forEach((task) => {
    const item = document.createElement("li");
    item.className = `task-item${task.done ? " done" : ""}`;
    item.dataset.value = task.value;
    item.innerHTML = `
      <span class="task-dot"></span>
      <div class="task-copy">
        <strong>${escapeHtml(task.title)}</strong>
        <span>${label(task.energy)} / ${label(task.value)}</span>
      </div>
      <button class="delete-button" type="button" aria-label="Delete ${escapeAttr(task.title)}">X</button>
    `;
    item.querySelector("button").addEventListener("click", () => deleteTask(task.id));
    els.list.append(item);
  });
}

function previewTask(id) {
  const task = state.tasks.find((candidate) => candidate.id === id);
  if (!task) return;
  showToast(`${label(task.energy)} capsule: ${task.title}`);
  chirp(420, 0.04);
}

async function grabTask() {
  if (busy) return;
  const openTasks = getOpenTasks();
  if (!openTasks.length) {
    showToast(state.currentTaskId ? "Finish or return the current prize first." : "Load a capsule first.");
    buzz();
    return;
  }

  busy = true;
  els.grab.disabled = true;
  const task = chooseWeightedTask(openTasks);
  const capsule = els.bin.querySelector(`[data-id="${CSS.escape(task.id)}"]`);
  const targetX = getClawX(capsule);

  els.claw.style.setProperty("--claw-x", `${targetX}%`);
  els.claw.style.setProperty("--claw-y", "72px");
  chirp(260, 0.05);
  await wait(520);

  els.claw.style.setProperty("--claw-y", "245px");
  await wait(520);
  els.claw.classList.add("grabbing");
  chirp(160, 0.06);
  if (capsule) capsule.classList.add("picked");
  await wait(300);

  els.claw.style.setProperty("--claw-y", "70px");
  await wait(520);
  els.claw.style.setProperty("--claw-x", "82%");
  await wait(470);

  state.currentTaskId = task.id;
  saveState();
  render();
  showToast("Prize opened. One thing, right now.");
  els.grab.disabled = false;
  els.claw.classList.remove("grabbing");
  busy = false;
}

function getClawX(capsule) {
  if (!capsule) return Math.round(randomBetween(20, 70));
  const glass = els.bin.getBoundingClientRect();
  const prize = capsule.getBoundingClientRect();
  return clamp(((prize.left + prize.width / 2 - glass.left) / glass.width) * 100, 14, 86);
}

function chooseWeightedTask(tasks) {
  const weighted = tasks.flatMap((task) => {
    const weight = weightByValue[task.value] + (task.energy === "quick" ? 1 : 0);
    return Array.from({ length: weight }, () => task);
  });
  return weighted[Math.floor(Math.random() * weighted.length)];
}

function completeCurrentTask() {
  const task = getCurrentTask();
  if (!task) return;
  const earned = pointsByEnergy[task.energy] + Math.min((state.streak + 1) * 2, 20);
  task.done = true;
  state.currentTaskId = null;
  state.streak += 1;
  state.tickets += earned;
  saveState();
  render();
  fanfare();
  showToast(`+${earned} tickets. Nice finish.`);
}

function returnCurrentTask() {
  if (!state.currentTaskId) return;
  state.currentTaskId = null;
  state.streak = 0;
  saveState();
  render();
  buzz();
  showToast("Capsule returned. Streak reset.");
}

function deleteTask(id) {
  state.tasks = state.tasks.filter((task) => task.id !== id);
  if (state.currentTaskId === id) state.currentTaskId = null;
  delete state.capsuleLayout[id];
  saveState();
  render();
}

function getCurrentTask() {
  return state.tasks.find((task) => task.id === state.currentTaskId && !task.done);
}

function rewardCopy(task) {
  const points = pointsByEnergy[task.energy] + Math.min((state.streak + 1) * 2, 20);
  if (task.value === "urgent") return `Jackpot capsule. Finish it for ${points} tickets.`;
  if (task.energy === "quick") return `Quick win capsule. Finish it for ${points} tickets.`;
  return `Prize capsule locked. Finish it for ${points} tickets.`;
}

function shorten(text) {
  return text.length > 24 ? `${text.slice(0, 21)}...` : text;
}

function label(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.add("show");
  toastTimer = window.setTimeout(() => els.toast.classList.remove("show"), 1900);
}

function getAudioContext() {
  if (!state.sound) return null;
  if (!audioContext) audioContext = new AudioContext();
  return audioContext;
}

function chirp(frequency, duration) {
  const context = getAudioContext();
  if (!context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = frequency;
  oscillator.type = "square";
  gain.gain.setValueAtTime(0.025, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + duration);
}

function fanfare() {
  chirp(440, 0.07);
  setTimeout(() => chirp(660, 0.07), 80);
  setTimeout(() => chirp(880, 0.09), 160);
}

function buzz() {
  chirp(110, 0.08);
  setTimeout(() => chirp(90, 0.08), 80);
}
