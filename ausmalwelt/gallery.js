"use strict";

const get = (id) => document.getElementById(id);
const gallery = get("gallery");
const scene = document.querySelector(".hero-scene");
if (scene) {
  const activateScene = () => {
    if (!scene.naturalWidth) return;
    scene.hidden = false;
    scene.closest(".hero").classList.add("has-scene");
  };
  scene.addEventListener("load", activateScene);
  if (scene.complete) activateScene();
}
// Selbst gezeichnete Kategorie-Icons (Inline-SVG, einheitlicher Strichstil)
const svgOpen = '<svg class="category-svg" viewBox="0 0 32 32" width="1em" height="1em" aria-hidden="true" focusable="false" fill="none" stroke="#4a215f" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">';
const svg = (body) => svgOpen + body + "</svg>";
const categoryIcons = {
  // Alle: kleiner Stapel Ausmalblätter mit Funkeln
  "": svg('<path class="f-paper" d="M8.2 6.4 22.4 5.2l1.3 17.6L9.5 24z"/><path class="f-paper" d="M6 8.6 20.6 7.6l1 18.4L7.2 27z"/><path class="s-soft" d="m10.4 20.6 3-3.4 2.3 2.2 2.4-3 2.4 3.3"/><circle class="f-sun s-soft" cx="16.6" cy="12.4" r="1.5"/><path class="f-sun" d="M26.3 3.2c.4 2.2 1.1 2.9 3.2 3.3-2.1.4-2.8 1.1-3.2 3.3-.4-2.2-1.1-2.9-3.2-3.3 2.1-.4 2.8-1.1 3.2-3.3z"/>'),
  // Bauernhof: Traktor
  "Bauernhof": svg('<path class="f-peach" d="M11.4 15.6V8.2h6.3l1.9 7.4"/><path class="s-soft" d="M14.6 8.6v6.6"/><path d="M20.8 8.2V5.6"/><path class="f-sun" d="M4.6 20.4v-4.8h16.2v-3.1h4.1l2.2 4.2v3.7"/><circle class="f-paper" cx="10" cy="21.6" r="5"/><circle class="f-ink" cx="10" cy="21.6" r="1.5" stroke="none"/><circle class="f-paper" cx="23.4" cy="23" r="3.4"/><circle class="f-ink" cx="23.4" cy="23" r="1.1" stroke="none"/>'),
  // Dinosaurier: Langhals
  "Dinosaurier": svg('<path class="f-mint" d="M3.6 15.2c2.4 2.6 4.8 3.4 7.2 2.8.6-5.4 5.2-7.6 9.6-5.4 1.2-3.6 1-7.6 3.2-9.2 1.6-1.2 4.4-.4 4.6 1.6.2 1.8-1.6 2.6-3.2 2.4-.4 3.2-.6 6.2.4 8.8 1.2 3-.6 6.6-4.2 7.2H10.4c-3.6-.4-6-3.6-6.8-8.2z"/><path d="M12.6 23.2v3.6M19.4 23.4v3.4"/><circle class="f-ink" cx="25.4" cy="5.2" r=".9" stroke="none"/><circle class="f-sun s-soft" cx="17.4" cy="16.6" r="1.4"/><circle class="f-sun s-soft" cx="13.2" cy="18.6" r="1.1"/>'),
  // Fahrzeuge: Auto
  "Fahrzeuge": svg('<path class="f-sky" d="M3.8 21.6v-4.2c0-1 .6-1.7 1.6-1.9l3-.5 2.8-4.2c.4-.6 1-.9 1.7-.9h6.6c.7 0 1.3.3 1.7.9l2.9 4.3 2.6.6c1 .2 1.6.9 1.6 1.9v3.4c0 .6-.4 1-1 1H4.8c-.6 0-1-.4-1-1z"/><path class="f-paper" d="M11.2 15 13 11.9h2.6V15z"/><path class="f-paper" d="M17.4 11.9h2.2l2.1 3.1h-4.3z"/><circle class="f-paper" cx="9.6" cy="22.4" r="3"/><circle class="f-ink" cx="9.6" cy="22.4" r=".9" stroke="none"/><circle class="f-paper" cx="22.2" cy="22.4" r="3"/><circle class="f-ink" cx="22.2" cy="22.4" r=".9" stroke="none"/>'),
  // Fantasie: Zauberstab mit Stern
  "Fantasie": svg('<path class="f-peach" d="m5.2 27.2 12.6-12.6 2.2 2.2L7.4 29.4c-.6.6-1.6.6-2.2 0s-.6-1.6 0-2.2z"/><path class="s-soft" d="m14.6 17.8 2.2 2.2"/><path class="f-sun" d="m21.6 3.4 1.7 3.6 3.9.5-2.9 2.7.8 3.9-3.5-1.9-3.5 1.9.8-3.9-2.9-2.7 3.9-.5z"/><path class="f-lilac" d="M8.6 6.2c.3 1.5.8 2 2.3 2.3-1.5.3-2 .8-2.3 2.3-.3-1.5-.8-2-2.3-2.3 1.5-.3 2-.8 2.3-2.3z"/><circle class="f-sky" cx="27.2" cy="17.4" r="1.3"/>'),
  // Landschaft: Berge mit Sonne
  "Landschaft": svg('<circle class="f-sun" cx="23.4" cy="8.4" r="3.4"/><path class="f-mint" d="M2.8 25.4 11.6 9.6l5.2 8.2 2.4-3.4 9.9 11z"/><path class="f-paper" d="m9.2 14 2.4-4.4 2.5 4-1.6-.9-1.2 1.1z" stroke="none"/><path class="s-soft" d="M3.4 25.6h25.2"/>'),
  // Mila & Maja: Farbpalette
  "Mila & Maja": svg('<path class="f-paper" d="M16 4.6c6.8 0 12.2 4.6 12.2 10.4 0 3.4-2.6 4.6-4.8 4.6h-2c-1.4 0-2.2 1.4-1.4 2.6.8 1.4 0 3.4-2.4 3.6C10 26.4 3.8 21.6 3.8 15.4 3.8 9.4 9.2 4.6 16 4.6z"/><circle class="f-peach" cx="9.6" cy="12.4" r="1.8"/><circle class="f-sun" cx="15.4" cy="9.2" r="1.8"/><circle class="f-sky" cx="21.6" cy="11" r="1.8"/><circle class="f-mint" cx="9" cy="18.8" r="1.8"/>'),
  // Mila, Maja und Fiona: Teddy
  "Mila, Maja und Fiona": svg('<circle class="f-peach" cx="8.6" cy="8.4" r="3.4"/><circle class="f-peach" cx="23.4" cy="8.4" r="3.4"/><path class="f-peach" d="M16 5.2c5.2 0 8.6 3.6 8.6 8.2 0 4.8-3.6 8-8.6 8s-8.6-3.2-8.6-8c0-4.6 3.4-8.2 8.6-8.2z"/><ellipse class="f-paper" cx="16" cy="16.4" rx="3.8" ry="2.8"/><ellipse class="f-ink" cx="16" cy="15.2" rx="1.5" ry="1.1" stroke="none"/><circle class="f-ink" cx="12.2" cy="12.2" r="1" stroke="none"/><circle class="f-ink" cx="19.8" cy="12.2" r="1" stroke="none"/><path class="f-peach" d="M9.8 22.4c1.6-1.2 3.8-1.8 6.2-1.8s4.6.6 6.2 1.8c1 2 .8 4.6-.8 5.4H10.6c-1.6-.8-1.8-3.4-.8-5.4z"/><path class="f-paper s-soft" d="M16 22.4c1.6 0 2.6 1.2 2.6 2.7s-1 2.7-2.6 2.7-2.6-1.2-2.6-2.7 1-2.7 2.6-2.7z"/>'),
  // Natur: Blatt
  "Natur": svg('<path class="f-mint" d="M6.2 25.8C4.6 15.4 11.4 6.4 26.6 5.4c1 13.6-6.4 21.6-17.4 20.8z"/><path d="M4.6 28.2c4.4-5.6 9.6-10.4 16.2-14.6"/><path class="s-soft" d="m13.2 19.4.4-4.6M16.8 16.2l4.4.2"/>'),
  // Sonstiges: Stern
  "Sonstiges": svg('<path class="f-sun" d="m16 4.2 3.5 7.3 8 .9-5.9 5.5 1.6 7.9L16 21.9l-7.2 3.9 1.6-7.9-5.9-5.5 8-.9z"/>'),
  // Tiere: Pfote
  "Tiere": svg('<ellipse class="f-peach" cx="16" cy="21" rx="7" ry="5.6"/><ellipse class="f-peach" cx="7.4" cy="14.6" rx="2.6" ry="3.2" transform="rotate(-22 7.4 14.6)"/><ellipse class="f-peach" cx="12.4" cy="9" rx="2.6" ry="3.3" transform="rotate(-8 12.4 9)"/><ellipse class="f-peach" cx="19.6" cy="9" rx="2.6" ry="3.3" transform="rotate(8 19.6 9)"/><ellipse class="f-peach" cx="24.6" cy="14.6" rx="2.6" ry="3.2" transform="rotate(22 24.6 14.6)"/>'),
  // Weltraum & Technik: Rakete
  "Weltraum & Technik": svg('<path class="f-paper" d="M16 3.2c3.6 2.8 5.4 7.2 5.4 12.2l-.6 6.4h-9.6l-.6-6.4c0-5 1.8-9.4 5.4-12.2z"/><circle class="f-sky" cx="16" cy="12.4" r="2.6"/><path class="f-peach" d="M11 15.6 6.8 21.4l4.3-1M21 15.6l4.2 5.8-4.3-1"/><path class="f-sun" d="M13.4 21.8c.2 3 1 5.2 2.6 7 1.6-1.8 2.4-4 2.6-7z"/><path class="f-lilac" d="M5.6 6.4c.25 1.3.7 1.75 2 2-1.3.25-1.75.7-2 2-.25-1.3-.7-1.75-2-2 1.3-.25 1.75-.7 2-2z"/>'),
  // Winter: Schneeflocke
  "Winter": svg('<g class="s-ink" stroke="currentColor"><path d="M16 3.8v24.4M5.4 9.9l21.2 12.2M5.4 22.1l21.2-12.2"/><path d="m12.8 6.4 3.2 2.6 3.2-2.6M12.8 25.6l3.2-2.6 3.2 2.6M5.6 14.2l3.9-.8-.9-3.9M26.4 17.8l-3.9.8.9 3.9M8.6 22.5l.9-3.9-3.9-.8M23.4 9.5l-.9 3.9 3.9.8"/></g>')
};
const detail = get("detail");
const preview = get("detail-image");
const printButton = get("print");
const download = get("download");
const storageKey = "ausmalwelt.favorites.v1";
const basketKey = "ausmalwelt.basket.v1";
const maxCopies = 20;
// id -> { motif, copies }
const basket = new Map();
let pendingBasket = [];
const basketDialog = get("basket");
const basketOpen = get("basket-open");
const basketAdd = get("basket-add");
const basketPrint = get("basket-print");
let favorites = new Set();
let motives = [];
let category = "";
let showFavorites = false;
let activeMotif;
let detailCopies = 1;

const clampCopies = (value) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(maxCopies, Math.max(1, number)) : 1;
};
const basketCount = () => [...basket.values()].reduce((sum, entry) => sum + entry.copies, 0);

try {
  // Older saved baskets may contain plain ids without a copy count; they count as 1.
  const saved = JSON.parse(localStorage.getItem(basketKey) || "[]");
  if (Array.isArray(saved)) {
    pendingBasket = saved.map((entry) => typeof entry === "string"
      ? { id: entry, copies: 1 }
      : { id: entry && entry.id, copies: clampCopies(entry && entry.copies) })
      .filter((entry) => typeof entry.id === "string");
  }
} catch {
  // An unreadable basket starts empty.
}

function saveBasket() {
  try {
    localStorage.setItem(basketKey, JSON.stringify([...basket.values()].map((entry) => ({ id: entry.motif.id, copies: entry.copies }))));
  } catch {
    // Keep the basket in memory when local storage is unavailable.
  }
}

function makeStepper(name, value, onChange) {
  const stepper = document.createElement("div");
  stepper.className = "stepper";
  stepper.setAttribute("role", "group");
  stepper.setAttribute("aria-label", "Anzahl Kopien für " + name);
  const minus = document.createElement("button");
  minus.type = "button";
  minus.className = "step step-minus";
  minus.textContent = "−";
  minus.setAttribute("aria-label", "Eine Kopie weniger");
  const field = document.createElement("input");
  field.type = "number";
  field.inputMode = "numeric";
  field.min = "1";
  field.max = String(maxCopies);
  field.className = "copies";
  field.setAttribute("aria-label", "Kopien von " + name);
  const plus = document.createElement("button");
  plus.type = "button";
  plus.className = "step step-plus";
  plus.textContent = "+";
  plus.setAttribute("aria-label", "Eine Kopie mehr");
  const unit = document.createElement("span");
  unit.className = "copies-unit";
  unit.setAttribute("aria-hidden", "true");
  function set(next, notify = true) {
    value = clampCopies(next);
    field.value = String(value);
    minus.disabled = value <= 1;
    plus.disabled = value >= maxCopies;
    unit.textContent = value === 1 ? "Kopie" : "Kopien";
    if (notify) onChange(value);
  }
  minus.addEventListener("click", () => set(value - 1));
  plus.addEventListener("click", () => set(value + 1));
  field.addEventListener("change", () => set(field.value));
  set(value, false);
  stepper.append(minus, field, plus, unit);
  stepper.setValue = (next) => set(next, false);
  return stepper;
}

try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(saved)) favorites = new Set(saved);
} catch {
  // The gallery remains usable when local storage is unavailable.
}

const normalize = (value) => value.toLocaleLowerCase("de")
  .replace(/ß/g, "ss").normalize("NFD").replace(/\p{M}/gu, "");
const imageUrl = (motif) => "./motive/" + encodeURIComponent(motif.id) + ".png";
const thumbnailUrl = (motif) => "./thumb/" + encodeURIComponent(motif.id) + ".webp";

function render() {
  const words = normalize(get("query").value).trim().split(/\s+/).filter(Boolean);
  const matches = motives.filter((motif) =>
    (!category || motif.category === category) &&
    (!showFavorites || favorites.has(motif.id)) &&
    words.every((word) => motif.search.includes(word))
  );
  get("status").textContent = matches.length
    ? matches.length + (matches.length === 1 ? " Motiv" : " Motive")
    : showFavorites && !favorites.size
      ? "Tippe auf ein Herz, um ein Bild als Favorit zu merken."
      : "Keine Treffer. Probiere einen anderen Suchbegriff oder eine andere Kategorie.";

  const fragment = document.createDocumentFragment();
  for (const motif of matches) fragment.append(makeCard(motif));
  gallery.replaceChildren(fragment);
  for (const button of get("categories").children) {
    button.setAttribute("aria-pressed", String(button.dataset.category === category));
  }
}

function makeCard(motif) {
  const card = document.createElement("article");
  card.className = "card";
  const open = document.createElement("button");
  open.type = "button";
  open.className = "open";
  const image = new Image();
  image.loading = "lazy";
  image.decoding = "async";
  image.alt = "";
  image.src = thumbnailUrl(motif);
  const name = document.createElement("strong");
  name.textContent = motif.name;
  open.append(image, name);
  open.addEventListener("click", () => openMotif(motif));

  const label = document.createElement("span");
  label.className = "category";
  label.textContent = motif.category;

  const heart = document.createElement("button");
  heart.type = "button";
  heart.className = "chip heart";
  heart.setAttribute("aria-label", motif.name + " als Favorit");
  function updateHeart() {
    const saved = favorites.has(motif.id);
    heart.textContent = saved ? "♥" : "♡";
    heart.setAttribute("aria-pressed", String(saved));
  }
  updateHeart();
  heart.addEventListener("click", () => {
    if (favorites.has(motif.id)) favorites.delete(motif.id);
    else favorites.add(motif.id);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...favorites]));
    } catch {
      // Keep session favorites in memory.
    }
    if (showFavorites) {
      render();
      get("favorites").focus();
    } else updateHeart();
  });
  card.append(open, label, heart);
  return card;
}

async function openMotif(motif) {
  activeMotif = motif;
  get("detail-title").textContent = motif.name;
  get("detail-status").textContent = "Das Original wird geladen …";
  preview.alt = "";
  preview.src = thumbnailUrl(motif);
  printButton.disabled = true;
  detailCopies = basket.get(motif.id)?.copies || 1;
  detailStepper.setValue(detailCopies);
  detailStepper.setAttribute("aria-label", "Anzahl Kopien für " + motif.name);
  updateBasketButton();
  download.hidden = true;
  download.removeAttribute("href");
  detail.showModal();
  const original = new Image();
  original.src = imageUrl(motif);
  try {
    await original.decode();
    if (activeMotif !== motif || !detail.open) return;
    preview.alt = "Ausmalbild: " + motif.name;
    preview.src = original.src;
    download.href = original.src;
    download.download = motif.id + ".png";
    download.hidden = false;
    printButton.disabled = false;
    get("detail-status").textContent = "";
  } catch {
    if (activeMotif === motif && detail.open) {
      get("detail-status").textContent = "Das Original konnte nicht geladen werden. Öffne das Motiv erneut.";
    }
  }
}

async function printMotifs(selection, status, button) {
  button.disabled = true;
  try {
    const pages = await Promise.all(selection.map(async ({ motif, copies }) => {
      const page = new Image();
      page.className = "print-sheet";
      page.alt = "";
      page.src = imageUrl(motif);
      await page.decode();
      return Array.from({ length: clampCopies(copies) }, (_, index) => index ? page.cloneNode() : page);
    }));
    get("print-page").replaceChildren(...pages.flat());
    window.print();
  } catch {
    status.textContent = "Ein Druckbild konnte nicht geladen werden. Versuche es erneut.";
  } finally {
    button.disabled = false;
  }
}

function updateBasketButton() {
  const count = basketCount();
  basketOpen.textContent = "Druckkorb (" + count + ")";
  basketOpen.setAttribute("aria-label", "Druckkorb öffnen, " + count + (count === 1 ? " Blatt" : " Blätter"));
  const entry = basket.get(activeMotif?.id);
  basketAdd.disabled = Boolean(entry && entry.copies === detailCopies);
  basketAdd.textContent = !entry ? "In den Druckkorb"
    : basketAdd.disabled ? "Im Druckkorb ✓" : "Anzahl übernehmen";
}

function renderBasket() {
  const list = get("basket-list");
  list.replaceChildren();
  for (const entry of basket.values()) {
    const motif = entry.motif;
    const item = document.createElement("li");
    const thumb = new Image();
    thumb.className = "basket-thumb";
    thumb.alt = "";
    thumb.src = thumbnailUrl(motif);
    const name = document.createElement("span");
    name.className = "basket-name";
    name.textContent = motif.name;
    const stepper = makeStepper(motif.name, entry.copies, (copies) => {
      entry.copies = copies;
      saveBasket();
      updateBasketButton();
      updateBasketSummary();
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "chip remove";
    remove.textContent = "Entfernen";
    remove.setAttribute("aria-label", motif.name + " entfernen");
    remove.addEventListener("click", () => {
      basket.delete(motif.id);
      saveBasket();
      updateBasketButton();
      renderBasket();
      (list.querySelector(".remove") || basketDialog.querySelector(".close")).focus();
    });
    item.append(thumb, name, stepper, remove);
    list.append(item);
  }
  basketPrint.disabled = !basket.size;
  updateBasketSummary();
}

function updateBasketSummary() {
  const count = basketCount();
  get("basket-status").textContent = !basket.size ? "Der Druckkorb ist leer."
    : basket.size + (basket.size === 1 ? " Motiv" : " Motive") + ", zusammen " + count + (count === 1 ? " Blatt" : " Blätter") + ".";
}

printButton.addEventListener("click", () => {
  printMotifs([{ motif: activeMotif, copies: detailCopies }], get("detail-status"), printButton);
});
const detailStepper = makeStepper("dieses Motiv", 1, (copies) => {
  detailCopies = copies;
  updateBasketButton();
});
get("detail-copies").append(detailStepper);
basketAdd.addEventListener("click", () => {
  basket.set(activeMotif.id, { motif: activeMotif, copies: detailCopies });
  saveBasket();
  updateBasketButton();
});
basketOpen.addEventListener("click", () => {
  renderBasket();
  basketDialog.showModal();
});
basketPrint.addEventListener("click", () => {
  printMotifs([...basket.values()], get("basket-status"), basketPrint);
});
get("query").addEventListener("input", render);
get("favorites").addEventListener("click", () => {
  showFavorites = !showFavorites;
  get("favorites").setAttribute("aria-pressed", String(showFavorites));
  if (showFavorites) {
    category = "";
    get("query").value = "";
  }
  render();
});

async function start() {
  const response = await fetch("./motives.json");
  if (!response.ok) throw new Error("Motivkatalog nicht erreichbar");
  motives = (await response.json()).map((motif) => ({
    ...motif,
    search: normalize([motif.name, motif.category, ...motif.tags].join(" "))
  }));
  for (const name of ["", ...[...new Set(motives.map((motif) => motif.category))].sort((a, b) => a.localeCompare(b, "de"))]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.dataset.category = name;
    const icon = document.createElement("span");
    icon.className = "category-icon";
    icon.setAttribute("aria-hidden", "true");
    // Statisches, eigenes SVG-Markup, keine Nutzereingabe
    icon.innerHTML = categoryIcons[name] || categoryIcons[""];
    const label = document.createElement("span");
    label.textContent = name || "Alle";
    button.append(icon, label);
    button.addEventListener("click", () => {
      category = name;
      render();
    });
    get("categories").append(button);
  }
  const cover = ["affe_sitzt_auf_ast", "astronaut_zwischen_planeten", "baby_dinosaurier"];
  for (const id of cover) {
    const image = new Image();
    image.alt = "";
    image.src = thumbnailUrl({ id });
    get("hero-art").append(image);
  }
  const byId = new Map(motives.map((motif) => [motif.id, motif]));
  for (const { id, copies } of pendingBasket) {
    if (byId.has(id)) basket.set(id, { motif: byId.get(id), copies });
  }
  updateBasketButton();
  render();
}

start().catch(() => {
  get("status").textContent = "Die Motive konnten nicht geladen werden. Lade die Seite erneut.";
});
