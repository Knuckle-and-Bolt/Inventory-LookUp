const CATEGORIES = {
  filters: {
    tileTitle: "FILTERS",
    screenTitle: "Filters Lookup",
    file: "data/plu.csv",
    enabled: true,
    exclude999: true,
    prefixHint: "Prefix (503)",
    suffixHint: "Ending (200)",
    partHint: "Example: FS20139 or fuel filter"
  },
  parts: {
    tileTitle: "PARTS",
    screenTitle: "Parts Lookup",
    file: "data/parts.csv",
    enabled: true,
    exclude999: false,
    prefixHint: "Prefix (058)",
    suffixHint: "Ending (15)",
    partHint: "Example: TRAVEL KIT or ABS"
  },
  tires: {
    tileTitle: "TIRES",
    screenTitle: "Tires Lookup",
    file: "data/tires.csv",
    enabled: false
  },
  oil: {
    tileTitle: "OIL",
    screenTitle: "Oil Lookup",
    file: "data/oil.csv",
    enabled: false
  }
};

const catalogs = {
  filters: [],
  parts: [],
  tires: [],
  oil: []
};

let activeCategory = null;
let toastTimer = null;

const hubView = document.getElementById("hub-view");
const searchView = document.getElementById("search-view");
const backBtn = document.getElementById("back-btn");
const searchTitle = document.getElementById("search-title");
const searchSubtitle = document.getElementById("search-subtitle");
const prefixInput = document.getElementById("prefix-input");
const suffixInput = document.getElementById("suffix-input");
const partInput = document.getElementById("part-input");
const clearBtn = document.getElementById("clear-btn");
const resultsCount = document.getElementById("results-count");
const resultsList = document.getElementById("results-list");
const toastEl = document.getElementById("toast");

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2000);
}

function parseCsvText(text, exclude999) {
  const rows = [];
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (i === 0) {
      const lower = line.toLowerCase();
      if (lower.startsWith("plu,") || lower.startsWith('"plu"')) {
        continue;
      }
    }
    const comma = line.indexOf(",");
    if (comma < 0) continue;
    const code = line.substring(0, comma).replace(/"/g, "").trim();
    const desc = line
      .substring(comma + 1)
      .trim()
      .replace(/^"|"$/g, "")
      .replace(/""/g, '"');
    if (/^\d{2,3}-\d{1,3}$/.test(code) && (!exclude999 || !code.endsWith("-999"))) {
      rows.push([code, desc]);
    }
  }
  return rows;
}

async function loadCategory(key) {
  const cfg = CATEGORIES[key];
  if (!cfg || !cfg.enabled) return;
  try {
    const res = await fetch(cfg.file);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const text = await res.text();
    catalogs[key] = parseCsvText(text, cfg.exclude999);
  } catch (err) {
    console.error("Failed to load", cfg.file, err);
    catalogs[key] = [];
  }
  const countEl = document.getElementById("count-" + key);
  if (countEl) {
    countEl.textContent = catalogs[key].length > 0
      ? catalogs[key].length + " items"
      : "No data loaded";
  }
}

function showHub() {
  activeCategory = null;
  searchView.classList.remove("active");
  hubView.classList.add("active");
  window.scrollTo(0, 0);
}

function showSearch(key) {
  const cfg = CATEGORIES[key];
  if (!cfg || !cfg.enabled) {
    showToast((cfg ? cfg.tileTitle : "Category") + " catalog coming soon");
    return;
  }
  activeCategory = key;
  searchTitle.textContent = cfg.screenTitle;
  searchSubtitle.textContent = catalogs[key].length + " offline items ready";
  prefixInput.placeholder = cfg.prefixHint;
  suffixInput.placeholder = cfg.suffixHint;
  partInput.placeholder = cfg.partHint;
  prefixInput.value = "";
  suffixInput.value = "";
  partInput.value = "";
  hubView.classList.remove("active");
  searchView.classList.add("active");
  window.scrollTo(0, 0);
  renderResults();
}

function sanitizeDigits(el) {
  el.value = el.value.replace(/\D/g, "").slice(0, 3);
}

function renderResults() {
  if (!activeCategory) return;
  const items = catalogs[activeCategory] || [];
  const a = prefixInput.value.trim();
  const b = suffixInput.value.trim();
  const c = partInput.value.trim().toLowerCase();

  resultsList.innerHTML = "";

  if (!a && !b && !c) {
    resultsCount.textContent = "Ready to search";
    const msg = document.createElement("div");
    msg.className = "empty-msg";
    msg.textContent = "Enter a PLU prefix, ending, or description above.";
    resultsList.appendChild(msg);
    return;
  }

  let total = 0;
  let shown = 0;
  const frag = document.createDocumentFragment();

  for (let i = 0; i < items.length; i++) {
    const code = items[i][0];
    const desc = items[i][1];
    const parts = code.split("-");
    if (a && !parts[0].startsWith(a)) continue;
    if (b && (!parts[1] || !parts[1].startsWith(b))) continue;
    if (c && !desc.toLowerCase().includes(c) && !code.toLowerCase().includes(c)) continue;
    total++;
    if (shown >= 100) continue;
    shown++;

    const card = document.createElement("div");
    card.className = "result-card";

    const codeEl = document.createElement("div");
    codeEl.className = "result-code";
    codeEl.textContent = code;

    const descEl = document.createElement("div");
    descEl.className = "result-desc";
    descEl.textContent = desc;

    card.appendChild(codeEl);
    card.appendChild(descEl);
    frag.appendChild(card);
  }

  resultsList.appendChild(frag);
  resultsCount.textContent =
    total +
    " matching " +
    (total === 1 ? "item" : "items") +
    (total > 100 ? " (showing first 100)" : "");

  if (total === 0) {
    const msg = document.createElement("div");
    msg.className = "empty-msg";
    msg.textContent = "No matches. Try fewer digits or another search term.";
    resultsList.appendChild(msg);
  }
}

document.querySelectorAll(".tile").forEach(btn => {
  btn.addEventListener("click", () => {
    showSearch(btn.dataset.category);
  });
});

backBtn.addEventListener("click", showHub);

clearBtn.addEventListener("click", () => {
  prefixInput.value = "";
  suffixInput.value = "";
  partInput.value = "";
  renderResults();
});

prefixInput.addEventListener("input", () => {
  sanitizeDigits(prefixInput);
  renderResults();
});

suffixInput.addEventListener("input", () => {
  sanitizeDigits(suffixInput);
  renderResults();
});

partInput.addEventListener("input", renderResults);

Promise.all([loadCategory("filters"), loadCategory("parts")]);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
