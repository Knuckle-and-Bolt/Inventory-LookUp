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
  oil: {
    tileTitle: "OIL",
    screenTitle: "OIL LOOKUP",
    file: "data/oil.csv",
    enabled: true,
    exclude999: false,
    prefixHint: "Prefix (635)",
    suffixHint: "Ending (201)",
    partHint: "Example: ROTELLA, 15W-40, DELVAC"
  },
  tires: {
    tileTitle: "TIRES",
    screenTitle: "TIRES LOOKUP",
    file: "data/tires.csv",
    enabled: false
  }
};

const catalogs = {
  filters: [],
  parts: [],
  oil: [],
  tires: []
};

let activeCategory = "filters";
let oilTypeFilter = "ALL";
let oilWeightFilter = "";
let oilBrandFilter = "";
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
const oilFacets = document.getElementById("oil-facets");
const oilWeightSelect = document.getElementById("oil-weight-select");
const oilBrandSelect = document.getElementById("oil-brand-select");

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2000);
}

function splitCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseCsvText(text, exclude999, isOil) {
  const rows = [];
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = splitCsvLine(line);
    if (i === 0 && cols[0].toLowerCase() === "plu") continue;
    const code = (cols[0] || "").trim();
    const desc = (cols[1] || "").trim();
    if (!code) continue;
    if (exclude999 && code.endsWith("-999")) continue;
    if (isOil) {
      rows.push({
        code,
        desc,
        oilType: (cols[2] || "OTHER").trim(),
        weight: (cols[3] || "UNSPECIFIED").trim(),
        brand: (cols[4] || "OTHER").trim()
      });
    } else {
      rows.push({ code, desc, oilType: "", weight: "", brand: "" });
    }
  }
  return rows;
}

function populateOilFacets() {
  const weights = [...new Set(catalogs.oil.map(r => r.weight).filter(Boolean))].sort();
  const brands = [...new Set(catalogs.oil.map(r => r.brand).filter(Boolean))].sort();

  oilWeightSelect.innerHTML = '<option value="">All Weights</option>';
  weights.forEach(w => {
    const opt = document.createElement("option");
    opt.value = w;
    opt.textContent = w;
    oilWeightSelect.appendChild(opt);
  });

  oilBrandSelect.innerHTML = '<option value="">All Brands</option>';
  brands.forEach(b => {
    const opt = document.createElement("option");
    opt.value = b;
    opt.textContent = b;
    oilBrandSelect.appendChild(opt);
  });
}

async function loadCategory(key) {
  const cfg = CATEGORIES[key];
  if (!cfg || !cfg.enabled) return;
  try {
    const res = await fetch(cfg.file);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const text = await res.text();
    catalogs[key] = parseCsvText(text, cfg.exclude999, key === "oil");
    if (key === "oil") populateOilFacets();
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
  oilFacets.hidden = key !== "oil";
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
  oilTypeFilter = "ALL";
  oilWeightFilter = "";
  oilBrandFilter = "";
  oilWeightSelect.value = "";
  oilBrandSelect.value = "";
  document.querySelectorAll("#oil-type-chips .filter-chip").forEach(c => {
    c.classList.toggle("active", c.dataset.type === "ALL");
  });
  renderResults();
  prefixInput.focus();
}

function renderResults() {
  const items = catalogs[activeCategory] || [];
  const cfg = CATEGORIES[activeCategory];
  const a = prefixInput.value.trim();
  const b = suffixInput.value.trim();
  const c = partInput.value.trim().toLowerCase();
  const isOil = activeCategory === "oil";
  const hasFacet = isOil && (oilTypeFilter !== "ALL" || oilWeightFilter || oilBrandFilter);

  resultsBody.innerHTML = "";

  if (!a && !b && !c && !hasFacet) {
    resultsCount.textContent = isOil ? "Showing all oil items (use filters above to narrow)" : "Ready to search";
    if (!isOil) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 5;
      td.className = "empty-cell";
      td.textContent = "Enter a PLU prefix, ending, or description above.";
      tr.appendChild(td);
      resultsBody.appendChild(tr);
      return;
    }
  }

  let total = 0;
  let shown = 0;
  const frag = document.createDocumentFragment();

  for (let i = 0; i < items.length; i++) {
    const row = items[i];
    const parts = row.code.split("-");
    if (a && !parts[0].startsWith(a)) continue;
    if (b && (!parts[1] || !parts[1].startsWith(b))) continue;
    if (c) {
      const hay = (row.code + " " + row.desc + " " + row.weight + " " + row.brand + " " + row.oilType).toLowerCase();
      if (!hay.includes(c)) continue;
    }
    if (isOil) {
      if (oilTypeFilter !== "ALL" && row.oilType !== oilTypeFilter) continue;
      if (oilWeightFilter && row.weight !== oilWeightFilter) continue;
      if (oilBrandFilter && row.brand !== oilBrandFilter) continue;
    }
    total++;
    if (shown >= 100) continue;
    shown++;

    const tr = document.createElement("tr");

    const tdPlu = document.createElement("td");
    tdPlu.className = "cell-plu";
    tdPlu.textContent = row.code;

    const tdDesc = document.createElement("td");
    tdDesc.textContent = row.desc;

    const tdWeight = document.createElement("td");
    tdWeight.className = "cell-weight";
    tdWeight.textContent = isOil ? row.weight : "—";

    const tdCat = document.createElement("td");
    tdCat.className = "cell-cat";
    tdCat.textContent = isOil ? row.oilType : cfg.tileTitle;

    const tdStatus = document.createElement("td");
    tdStatus.className = "cell-status";
    tdStatus.textContent = isOil && row.brand !== "OTHER" ? row.brand : "OFFLINE";

    tr.appendChild(tdPlu);
    tr.appendChild(tdDesc);
    tr.appendChild(tdWeight);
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
    td.colSpan = 5;
    td.className = "empty-cell";
    td.textContent = "No matches. Try fewer filters or another search term.";
    tr.appendChild(td);
    resultsBody.appendChild(tr);
  }
}

document.querySelectorAll(".cat-tile").forEach(btn => {
  btn.addEventListener("click", () => selectCategory(btn.dataset.category));
});
document.querySelectorAll("#oil-type-chips .filter-chip").forEach(chip => {
  chip.addEventListener("click", () => {
    oilTypeFilter = chip.dataset.type;
    document.querySelectorAll("#oil-type-chips .filter-chip").forEach(c => c.classList.remove("active"));
    chip.classList.add("active");
    renderResults();
  });
});
oilWeightSelect.addEventListener("change", () => { oilWeightFilter = oilWeightSelect.value; renderResults(); });
oilBrandSelect.addEventListener("change", () => { oilBrandFilter = oilBrandSelect.value; renderResults(); });
clearBtn.addEventListener("click", clearSearch);
prefixInput.addEventListener("input", () => { sanitizeDigits(prefixInput); renderResults(); });
suffixInput.addEventListener("input", () => { sanitizeDigits(suffixInput); renderResults(); });
partInput.addEventListener("input", renderResults);

document.addEventListener("keydown", e => {
  if (e.key === "F1") {
    e.preventDefault();
    clearSearch();
    showToast("Search cleared");
  }
});

Promise.all([loadCategory("filters"), loadCategory("parts"), loadCategory("oil")]).then(() => {
  totalsPill.textContent =
    catalogs.parts.length.toLocaleString() + " Parts • " +
    catalogs.filters.length.toLocaleString() + " Filters • " +
    catalogs.oil.length.toLocaleString() + " Oil";
  syncState.textContent = "Verified";
  selectCategory("filters");
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
