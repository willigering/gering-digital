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
// Bunte, plastische Kategoriebilder aus der Gestaltungsvorlage der Ausmalwelt
const categoryIcons = {
  "": "alle",
  "Bauernhof": "bauernhof",
  "Dinosaurier": "dino",
  "Fahrzeuge": "fahrzeuge",
  "Fantasie": "fantasie",
  "Landschaft": "landschaft",
  "Mila & Maja": "mila2",
  "Mila, Maja und Fiona": "mila3",
  "Natur": "natur",
  "Sonstiges": "sonstiges",
  "Tiere": "tiere",
  "Weltraum & Technik": "weltraum",
  "Winter": "winter",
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
    const image = document.createElement("img");
    const imageName = Object.prototype.hasOwnProperty.call(categoryIcons, name) ? categoryIcons[name] : categoryIcons[""];
    image.src = `./kategorien/${imageName}.webp?v=5`;
    image.alt = "";
    image.width = 240;
    image.height = 180;
    image.decoding = "async";
    icon.append(image);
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
