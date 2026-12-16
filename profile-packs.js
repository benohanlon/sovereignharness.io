/*
 * SPDX-FileCopyrightText: 2026 Ben O’Hanlon
 * SPDX-License-Identifier: MIT
 */
const track = document.querySelector("#pack-track");
const controls = document.querySelector(".pack-controls");
const dial = controls.querySelector(".pack-dial");
const cards = [...track.children];
const benefit = document.querySelector("#role-cards .benefit");
let featured = -1;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const wideWheel = matchMedia("(min-width: 1100px)");
const canvas = dial.querySelector("canvas");
const ink = canvas.getContext("2d");
const statusText = controls.querySelector(".pack-status");
const anglePerMark = Math.PI / cards.length;
let dialRadius;
let anglePerCard;
let position = 0;
let target = 0;
let radius;
let animation;
let cardDrag;
let suppressCardClick = false;
let dialDrag;
let wheelTimer;
let lastWheelAt = -Infinity;
let suppressDialClick = false;

const indexOfMark = mark => ((mark % cards.length) + cards.length) % cards.length;

// Project the scale and grip onto the same cylinder. The light and index stay still.
function drawDial() {
  const r = 256; // Fixed 512 × 72 drawing coordinates at every screen density.
  const x = mark => r + r * Math.sin((mark - position) * anglePerMark);
  const metal = ink.createLinearGradient(0, 0, 0, 72);
  for (const [stop, colour] of [
    [0, "#8192b5"], [.03, "#1b2542"], [.12, "#070c1c"], [.48, "#26334e"],
    [.49, "#7685a1"], [.51, "#040817"], [.54, "#10182b"], [.57, "#526484"],
    [.94, "#141e34"], [.96, "#070c19"], [1, "#64769b"]
  ]) metal.addColorStop(stop, colour);
  ink.fillStyle = metal;
  ink.fillRect(0, 0, 2*r, 72);

  const start = Math.ceil((position - 3) * 10);
  ink.font = "bold 23px Plex, monospace";
  ink.textAlign = "center";
  for (let i = start; i < start + 60; i++) {
    const mark = i / 10;
    const major = i % 10 === 0;
    const height = major ? 5 : i % 5 === 0 ? 4 : 2;
    ink.fillStyle = major ? "#ecf6ff" : "#9eacc4";
    ink.fillRect(Math.round(x(mark)), 35 - height, major ? 2 : 1, height);
    if (!major) continue;
    ink.save();
    ink.translate(x(mark), 28);
    ink.scale(Math.cos((mark - position) * anglePerMark), 1.15);
    if (mark === Math.round(position)) ink.fillStyle = "#ffab5d";
    ink.fillText(String(indexOfMark(mark) + 1).padStart(2, "0"), 0, 0);
    ink.restore();
  }

  const ribs = Math.max(6, Math.round(r * anglePerMark / 8));
  for (let i = Math.ceil((position - 3) * ribs); i < (position + 3) * ribs; i++) {
    const left = x(i / ribs);
    const width = x((i + 1) / ribs) - left;
    ink.fillStyle = "#040715";
    ink.fillRect(left, 39, width * .42, 29);
    ink.fillStyle = "#a0b6d5";
    ink.fillRect(left + width * .42, 40, width * .13, 27);
    ink.fillStyle = "#10172d96";
    ink.fillRect(left + width * .8, 40, width * .2, 28);
  }
  const shade = ink.createLinearGradient(0, 0, r*2, 0);
  for (const [stop, colour] of [[0,"#02040afc"],[.12,"#03061877"],[.35,"#a5d9ff12"],
    [.65,"#03102600"],[.88,"#03061877"],[1,"#02040afc"]]) shade.addColorStop(stop, colour);
  ink.fillStyle = shade;
  ink.fillRect(0, 0, r*2, 72);
  ink.fillStyle = "#ff9847";
  ink.beginPath();
  ink.moveTo(r - 6, 0);
  ink.lineTo(r + 6, 0);
  ink.lineTo(r, 6);
  ink.fill();
}

// Recycle faces at the far edges of the visible arc.
function drawWheel() {
  drawDial();
  // The title follows the closest card, including during a drag.
  const nearest = indexOfMark(Math.round(position));
  if (benefit && nearest !== featured) {
    if (featured >= 0) benefit.children[featured].hidden = true;
    benefit.children[nearest].hidden = false;
    featured = nearest;
  }
  if (Number.isInteger(position)) {
    const index = indexOfMark(position);
    const label = `Profile ${index + 1} of ${cards.length}. ${cards[index].querySelector("h3").textContent}`;
    if (statusText.textContent !== label) statusText.textContent = label;
  }
  // The common grid row keeps the dial stationary when descriptions wrap.
  const half = cards.length / 2;
  cards.forEach((card, index) => {
    const offset = ((index - position + half) % cards.length + cards.length) % cards.length - half;
    const angle = offset * anglePerCard;
    card.style.setProperty("--card-angle", `${angle}deg`);
    card.style.setProperty("--card-light", 1 - Math.abs(angle) / 240);
    card.classList.toggle("is-current", index === nearest);
    card.style.zIndex = String(Math.round(90 - Math.abs(angle)));
  });
}

function resizeWheel() {
  const scale = window.devicePixelRatio || 1;
  dialRadius = canvas.clientWidth / 2;
  canvas.width = Math.round(2 * dialRadius * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  ink.setTransform(canvas.width / 512, 0, 0, canvas.height / 72, 0, 0);
  const visibleArc = wideWheel.matches ? 135 : 180;
  anglePerCard = visibleArc / cards.length;
  const pitch = cards[0].offsetWidth + 20;
  radius = pitch / (2 * Math.tan(anglePerCard * Math.PI / 360));
  track.style.setProperty("--wheel-radius", `${radius}px`);
  drawWheel();
}

function turnTo(destination) {
  clearTimeout(wheelTimer);
  cancelAnimationFrame(animation);
  target = destination;
  if (reduceMotion.matches || position === target) {
    position = target;
    drawWheel();
    return;
  }

  const start = position;
  const startedAt = performance.now();
  function frame(now) {
    const progress = Math.max(0, Math.min(1, (now - startedAt) / 320));
    position = start + (destination - start) * (1 - (1 - progress) ** 3);
    drawWheel();
    if (progress < 1) animation = requestAnimationFrame(frame);
  }
  animation = requestAnimationFrame(frame);
}

function step(direction) {
  turnTo(Math.round(target) + direction);
}

for (const button of controls.querySelectorAll("[data-pack-direction]")) {
  button.addEventListener("click", () => step(Number(button.dataset.packDirection)));
}

function handleArrowKey(event) {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  step(event.key === "ArrowLeft" ? -1 : 1);
}

dial.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  clearTimeout(wheelTimer);
  cancelAnimationFrame(animation);
  suppressDialClick = false;
  dialDrag = { startX: event.clientX, startPosition: position };
  dial.setPointerCapture(event.pointerId);
});

dial.addEventListener("pointermove", event => {
  if (!dialDrag || !dial.hasPointerCapture(event.pointerId)) return;
  const distance = event.clientX - dialDrag.startX;
  if (Math.abs(distance) < 4 && !suppressDialClick) return;
  suppressDialClick = true;
  position = dialDrag.startPosition - distance / (dialRadius * anglePerMark);
  drawWheel();
});

dial.addEventListener("lostpointercapture", () => {
  dialDrag = undefined;
  turnTo(Math.round(position));
});

dial.addEventListener("click", event => {
  if (event.detail === 0) return step(1);
  if (suppressDialClick) return;
  const fraction = (event.clientX - canvas.getBoundingClientRect().left) / dialRadius - 1;
  const offset = Math.asin(Math.max(-1, Math.min(1, fraction))) / anglePerMark;
  step(Math.max(-2, Math.min(2, Math.round(offset))) || 1);
});
dial.addEventListener("keydown", handleArrowKey);

// Only intercept scrolling on the ring. Keep page scroll and browser zoom available.
dial.addEventListener("wheel", event => {
  if (event.ctrlKey || event.metaKey || dialDrag || track.classList.contains("is-dragging")) return;
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (!delta) return;
  event.preventDefault();
  const now = performance.now();
  const newGesture = now - lastWheelAt > 140;
  lastWheelAt = now;
  if (event.deltaMode !== 0 || Math.abs(delta) >= 80) {
    step(Math.sign(delta));
    return;
  }
  if (reduceMotion.matches) {
    if (newGesture) step(Math.sign(delta));
    return;
  }
  cancelAnimationFrame(animation);
  clearTimeout(wheelTimer);
  position += Math.max(-1, Math.min(1, delta / 100));
  target = Math.round(position);
  drawWheel();
  wheelTimer = setTimeout(() => turnTo(target), 120);
}, { passive: false });

track.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || event.target.closest("button, input")) return;
  clearTimeout(wheelTimer);
  cancelAnimationFrame(animation);
  suppressCardClick = false;
  cardDrag = { startX: event.clientX, startPosition: position, pointerId: event.pointerId };
});

track.addEventListener("dragstart", event => event.preventDefault());

track.addEventListener("pointermove", event => {
  if (!cardDrag || cardDrag.pointerId !== event.pointerId) return;
  const distance = cardDrag.startX - event.clientX;
  if (Math.abs(distance) < 5 && !track.classList.contains("is-dragging")) return;
  if (!track.hasPointerCapture(event.pointerId)) track.setPointerCapture(event.pointerId);
  cancelAnimationFrame(animation);
  suppressCardClick = true;
  track.classList.add("is-dragging");
  const pixelsPerCard = radius * anglePerCard * Math.PI / 180;
  position = cardDrag.startPosition + distance / pixelsPerCard;
  drawWheel();
});

function finishCardDrag() {
  if (!cardDrag) return;
  cardDrag = undefined;
  track.classList.remove("is-dragging");
  turnTo(Math.round(position));
}

track.addEventListener("lostpointercapture", finishCardDrag);
track.addEventListener("pointerup", finishCardDrag);
track.addEventListener("pointercancel", finishCardDrag);
track.addEventListener("click", event => {
  if (!suppressCardClick || event.detail === 0) return;
  suppressCardClick = false;
  event.preventDefault();
  event.stopPropagation();
}, true);

// A keyboard user must be able to see the card whose link has focus.
track.addEventListener("focusin", event => {
  const index = cards.indexOf(event.target.closest(".pack-card"));
  if (index < 0) return;
  const nearest = index + Math.round((position - index) / cards.length) * cards.length;
  turnTo(nearest);
});

track.addEventListener("keydown", event => {
  // A focused role link must continue to describe the role that Enter opens.
  if (event.target === track) handleArrowKey(event);
});

track.classList.add("is-wheel");
if (benefit) benefit.hidden = false;
controls.hidden = false;
resizeWheel();
const wheelObserver = new ResizeObserver(resizeWheel);
wheelObserver.observe(dial);
wheelObserver.observe(track);
if (document.fonts) document.fonts.ready.then(drawWheel);
cards.forEach(card => wheelObserver.observe(card));
