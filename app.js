const CATEGORIES = {
  filters: {
    tileTitle: "FILTERS",
    screenTitle: "FILTERS LOOKUP",
    file: "data/plu.csv",
    enabled: true,
    exclude999: true,
    prefixHint: "Prefix (503)",
    suffixHint: "Ending (200)",
    partHint: "Example: FS20139 or fuel filter"
  },
  parts: {
    tileTitle: "PARTS",
    screenTitle: "PARTS LOOKUP",
    file: "data/parts.csv",
    enabled: true,
    exclude999: false,
    prefixHint: "Prefix (058)",
    suffixHint: "Ending (15)",
    partHint: "Example: TRAVEL KIT, ABS, VALVE"
  },
  tires: {
    tileTitle: "TIRES",
    screenTitle: "TIRES LOOKUP",
    file: "data/tires.csv",
    enabled: false
  },
  oil: {
    tileTitle: "OIL",
    screenTitle: "OIL LOOKUP",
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

let activeCategory = "filters";
let toastTimer = null;

const totalsPill = document.getElementById("totals-pill");
const syncState = document.getElementById("sync-state");
const searchTitle = document.getElementById("search-title");
const searchSubtitle = document.getElementById("search-subtitle");
const prefixInput = document.getElementById("prefix-input");
const suffixInput = document.getElementById("suffix-input");
const partInput = document.getElementById("part-input");
const clearBtn = document.getElementById("clear-btn");
const resultsCount = document.getElementById("results-count");
const resultsBody = document.getElementById("results-body");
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
      ? catalogs[key].length.toLocaleString() + " items loaded"
      : "No data loaded";
  }
}

function selectCategory(key) {
  const cfg = CATEGORIES[key];
  if (!cfg || !cfg.enabled) {
    showToast((cfg ? cfg.tileTitle : "Category") + " catalog coming soon");
    return;
  }
  activeCategory = key;

  document.querySelectorAll(".cat-tile").forEach(btn => {
    btn.classList.toggle("selected", btn.dataset.category === key);
  });

  searchTitle.textContent = cfg.screenTitle;
  searchSubtitle.textContent = "Searching " + catalogs[key].length.toLocaleString() + " offline items";
  prefixInput.placeholder = cfg.prefixHint;
  suffixInput.placeholder = cfg.suffixHint;
  partInput.placeholder = cfg.partHint;
  renderResults();
}

function sanitizeDigits(el) {
  el.value = el.value.replace(/\D/g, "").slice(0, 3);
}

function clearSearch() {
  prefixInput.value = "";
  suffixInput.value = "";
  partInput.value = "";
  renderResults();
  prefixInput.focus();
}

function renderResults() {
  const items = catalogs[activeCategory] || [];
  const cfg = CATEGORIES[activeCategory];
  const a = prefixInput.value.trim();
  const b = suffixInput.value.trim();
  const c = partInput.value.trim().toLowerCase();

  resultsBody.innerHTML = "";

  if (!a && !b && !c) {
    resultsCount.textContent = "Ready to search";
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 4;
    td.className = "empty-cell";
    td.textContent = "Enter a PLU prefix, ending, or description above.";
    tr.appendChild(td);
    resultsBody.appendChild(tr);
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

    const tr = document.createElement("tr");

    const tdPlu = document.createElement("td");
    tdPlu.className = "cell-plu";
    tdPlu.textContent = code;

    const tdDesc = document.createElement("td");
    tdDesc.textContent = desc;

    const tdCat = document.createElement("td");
    tdCat.className = "cell-cat";
    tdCat.textContent = cfg.tileTitle;

    const tdStatus = document.createElement("td");
    tdStatus.className = "cell-status";
    tdStatus.textContent = "OFFLINE";

    tr.appendChild(tdPlu);
    tr.appendChild(tdDesc);
    tr.appendChild(tdCat);
    tr.appendChild(tdStatus);
    frag.appendChild(tr);
  }

  resultsBody.appendChild(frag);
  resultsCount.textContent =
    (total > 100 ? "100 of " : "") +
    total.toLocaleString() +
    " matching " +
    (total === 1 ? "item" : "items") +
    " found";

  if (total === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 4;
    td.className = "empty-cell";
    td.textContent = "No matches. Try fewer digits or another search term.";
    tr.appendChild(td);
    resultsBody.appendChild(tr);
  }
}

document.querySelectorAll(".cat-tile").forEach(btn => {
  btn.addEventListener("click", () => {
    selectCategory(btn.dataset.category);
  });
});

clearBtn.addEventListener("click", clearSearch);

prefixInput.addEventListener("input", () => {
  sanitizeDigits(prefixInput);
  renderResults();
});

suffixInput.addEventListener("input", () => {
  sanitizeDigits(suffixInput);
  renderResults();
});

partInput.addEventListener("input", renderResults);

document.addEventListener("keydown", e => {
  if (e.key === "F1") {
    e.preventDefault();
    clearSearch();
    showToast("Search cleared");
  }
});

Promise.all([loadCategory("filters"), loadCategory("parts")]).then(() => {
  const fCount = catalogs.filters.length;
  const pCount = catalogs.parts.length;
  totalsPill.textContent =
    pCount.toLocaleString() + " Parts • " + fCount.toLocaleString() + " Filters";
  syncState.textContent = "Verified";
  selectCategory("filters");
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
