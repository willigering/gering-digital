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
const categoryIcons = {
  "": "✦", "Bauernhof": "🚜", "Dinosaurier": "🦕", "Fahrzeuge": "🚗",
  "Fantasie": "🪄", "Landschaft": "🏔️", "Mila & Maja": "🎨",
  "Mila, Maja und Fiona": "🧸", "Natur": "🍃", "Sonstiges": "⭐",
  "Tiere": "🐾", "Weltraum & Technik": "🚀", "Winter": "❄️"
};
const detail = get("detail");
const preview = get("detail-image");
const printButton = get("print");
const download = get("download");
const storageKey = "ausmalwelt.favorites.v1";
const basket = new Map();
const basketDialog = get("basket");
const basketOpen = get("basket-open");
const basketAdd = get("basket-add");
const basketPrint = get("basket-print");
let favorites = new Set();
let motives = [];
let category = "";
let showFavorites = false;
let activeMotif;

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
    const pages = await Promise.all(selection.map(async (motif) => {
      const page = new Image();
      page.className = "print-sheet";
      page.alt = "";
      page.src = imageUrl(motif);
      await page.decode();
      return page;
    }));
    get("print-page").replaceChildren(...pages);
    window.print();
  } catch {
    status.textContent = "Ein Druckbild konnte nicht geladen werden. Versuche es erneut.";
  } finally {
    button.disabled = false;
  }
}

function updateBasketButton() {
  basketOpen.textContent = "Druckkorb (" + basket.size + ")";
  basketAdd.disabled = basket.has(activeMotif?.id);
  basketAdd.textContent = basketAdd.disabled ? "Im Druckkorb" : "In den Druckkorb";
}

function renderBasket() {
  const list = get("basket-list");
  list.replaceChildren();
  for (const motif of basket.values()) {
    const item = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = motif.name;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "chip";
    remove.textContent = "Entfernen";
    remove.setAttribute("aria-label", motif.name + " entfernen");
    remove.addEventListener("click", () => {
      basket.delete(motif.id);
      updateBasketButton();
      renderBasket();
      (list.querySelector("button") || basketDialog.querySelector(".close")).focus();
    });
    item.append(name, remove);
    list.append(item);
  }
  basketPrint.disabled = !basket.size;
  get("basket-status").textContent = basket.size ? "" : "Der Druckkorb ist leer.";
}

printButton.addEventListener("click", () => {
  printMotifs([activeMotif], get("detail-status"), printButton);
});
basketAdd.addEventListener("click", () => {
  basket.set(activeMotif.id, activeMotif);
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
    icon.textContent = categoryIcons[name] || "✦";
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
  render();
}

start().catch(() => {
  get("status").textContent = "Die Motive konnten nicht geladen werden. Lade die Seite erneut.";
});
