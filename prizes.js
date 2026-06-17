const STORAGE_KEY = "task-claw-arcade-state";

const prizes = [
  {
    name: "10 Pack Stickers",
    cost: 100,
    art: "10x",
    note: "A tiny stack of fake vinyl stickers for your imaginary laptop."
  },
  {
    name: "Arcade Soda",
    cost: 250,
    art: "POP",
    note: "Cold, fizzy, and completely pretend."
  },
  {
    name: "Mystery Keychain",
    cost: 750,
    art: "KEY",
    note: "Probably neon. Definitely from behind the counter."
  },
  {
    name: "Desk Trophy",
    cost: 2500,
    art: "CUP",
    note: "A plastic champion cup for surviving the list."
  },
  {
    name: "Deluxe Arcade Jacket",
    cost: 12000,
    art: "JKT",
    note: "Loud collar, louder confidence."
  },
  {
    name: "A Nintendo",
    cost: 100000,
    art: "N",
    note: "The big glass-case prize. Very fake, very motivating."
  }
];

const state = loadState();
const els = {
  tickets: document.querySelector("#ticketCount"),
  grid: document.querySelector("#prizeGrid"),
  toast: document.querySelector("#toast")
};

let toastTimer = 0;

render();

function loadState() {
  const fallback = { tickets: 0, claimedPrizes: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return fallback;
    return {
      ...fallback,
      ...saved,
      claimedPrizes: Array.isArray(saved.claimedPrizes) ? saved.claimedPrizes : []
    };
  } catch {
    return fallback;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function render() {
  els.tickets.textContent = state.tickets || 0;
  els.grid.innerHTML = "";

  prizes.forEach((prize) => {
    const claimed = state.claimedPrizes.includes(prize.name);
    const affordable = (state.tickets || 0) >= prize.cost;
    const card = document.createElement("article");
    card.className = "prize-card";
    card.innerHTML = `
      <div class="prize-art" aria-hidden="true">${escapeHtml(prize.art)}</div>
      <span class="prize-cost">${prize.cost.toLocaleString()} tickets</span>
      <div>
        <h2>${escapeHtml(prize.name)}</h2>
        <p>${escapeHtml(prize.note)}</p>
      </div>
      <button class="${affordable && !claimed ? "primary" : "secondary"}" type="button" ${affordable && !claimed ? "" : "disabled"}>
        ${claimed ? "Claimed" : affordable ? "Redeem" : "Locked"}
      </button>
    `;
    card.querySelector("button").addEventListener("click", () => redeem(prize));
    els.grid.append(card);
  });
}

function redeem(prize) {
  if ((state.tickets || 0) < prize.cost || state.claimedPrizes.includes(prize.name)) return;
  state.tickets -= prize.cost;
  state.claimedPrizes.push(prize.name);
  saveState();
  render();
  showToast(`${prize.name} claimed.`);
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.add("show");
  toastTimer = window.setTimeout(() => els.toast.classList.remove("show"), 1900);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}
