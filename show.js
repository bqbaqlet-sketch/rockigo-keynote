"use strict";
const slides = [...document.querySelectorAll(".scene")];
const starts = RUN_OF_SHOW.map((_, index) => RUN_OF_SHOW.slice(0, index).reduce((sum, scene) => sum + scene.seconds, 0) * 1000);
const duration = starts.at(-1) + RUN_OF_SHOW.at(-1).seconds * 1000;
const deck = document.getElementById("deck");
const dots = document.getElementById("dots");
const prev = document.getElementById("prev");
const play = document.getElementById("play");
const next = document.getElementById("next");
const time = document.getElementById("time");
const timeline = document.getElementById("timeline-fill");
const notes = document.getElementById("notes");
const notesToggle = document.getElementById("notes-toggle");
const fullToggle = document.getElementById("full-toggle");
const coverStart = document.getElementById("cover-start");
const zoom = document.getElementById("zoom-dialog");
const zoomImage = document.getElementById("zoom-image");
const rocky = document.getElementById("rocky");
const character = document.getElementById("character");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const chart = document.getElementById("log-chart");
const numbers = [...document.querySelectorAll("[data-number]")];

let active = -1;
let elapsed = 0;
let runningSince = null;
let playerFrame = 0;
let detailsFollowTime = false;
let lastTimeLabel = "";
let entryFrame = 0;
let modelRequest;
let touchStart;
let zoomOrigin;

const controls = slides.map((slide, index) => {
  const dot = document.createElement("button");
  dot.className = "dot";
  dot.type = "button";
  dot.title = slide.dataset.name;
  dot.setAttribute("aria-label", (index + 1) + ". " + slide.dataset.name);
  dot.addEventListener("click", () => choose(index));
  dots.append(dot);
  return {
    dot,
    reveals: [...slide.querySelectorAll("[data-at]")],
    focus: [...slide.querySelectorAll("[data-focus-at]")].sort((a,b) => Number(a.dataset.focusAt) - Number(b.dataset.focusAt))
  };
});

function stamp(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2,"0");
}

function updatePlayer() {
  const playing = runningSince !== null;
  const label = playing ? "Пауза" : elapsed >= duration ? "Повторить автопоказ" : elapsed === 0 ? "Начать автопоказ" : "Продолжить автопоказ";
  play.textContent = playing ? "❚❚" : "▶";
  play.setAttribute("aria-label",label);
  play.title = label + " (пробел)";
  coverStart.firstChild.nodeValue = playing ? "Пауза " : elapsed > 0 && elapsed < starts[1] ? "Продолжить автопоказ " : "Начать автопоказ ";
}

function updateTime() {
  const label = stamp(elapsed) + " / " + stamp(duration);
  if (label !== lastTimeLabel) {
    time.textContent = label;
    lastTimeLabel = label;
  }
  timeline.style.transform = "scaleX(" + elapsed / duration + ")";
}

function cueScene() {
  const position = (elapsed - starts[active]) / 1000;
  const {reveals,focus} = controls[active];
  for (const node of reveals) {
    node.classList.toggle("is-revealed", !detailsFollowTime || position >= Number(node.dataset.at));
  }
  const current = detailsFollowTime ? focus.findLast(node => position >= Number(node.dataset.focusAt)) : null;
  for (const node of focus) node.classList.toggle("is-highlight", node === current);
}

function inlineAsset(id, type) {
  const block = document.getElementById(id);
  const binary = atob(block.textContent.trim());
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  block.remove();
  return URL.createObjectURL(new Blob([bytes], {type}));
}

function updateRocky() {
  if (!rocky.loaded) return;
  if (document.hidden || active !== 4 || motion.matches) {
    rocky.pause();
    return;
  }
  const animation = rocky.availableAnimations[0];
  if (animation && rocky.paused) {
    rocky.animationName = animation;
    rocky.play({repetitions:Infinity});
  }
}

function prepareRocky() {
  if (modelRequest) return;
  modelRequest = (async () => {
    const embedded = Boolean(document.getElementById("viewer-data"));
    const viewer = embedded ? inlineAsset("viewer-data","text/javascript") : new URL(rocky.dataset.viewer, location.href).href;
    try {
      await import(viewer);
    } finally {
      if (embedded) URL.revokeObjectURL(viewer);
    }
    rocky.src = embedded ? inlineAsset("model-data","model/gltf-binary") : rocky.dataset.src;
  })().catch(() => {});
}
rocky.addEventListener("load",() => {
  character.dataset.ready = "true";
  updateRocky();
});
rocky.addEventListener("error",() => delete character.dataset.ready);

function fitChart() {
  const ratio = Math.min(devicePixelRatio || 1,2);
  chart.width = Math.round(chart.clientWidth * ratio);
  chart.height = Math.round(chart.clientHeight * ratio);
}

function drawChart(progress) {
  const ctx = chart.getContext("2d");
  const width = chart.width;
  const height = chart.height;
  if (!ctx || !width || !height) return;
  const floor = Math.min(height, Math.max(1, Math.round(height * progress)));
  ctx.fillStyle = "#161324";
  ctx.fillRect(0,0,width,height);
  ctx.strokeStyle = "#d7c3f226";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let row = 1; row < 11; row++) {
    const y = Math.round(height * row / 11) + .5;
    ctx.moveTo(0,y);
    ctx.lineTo(width,y);
  }
  for (let col = 1; col < 12; col++) {
    const x = Math.round(width * col / 12) + .5;
    ctx.moveTo(x,0);
    ctx.lineTo(x,height);
  }
  ctx.stroke();
  if (progress > .37) {
    ctx.fillStyle = "#a88ddf37";
    ctx.fillRect(0,height * .37,width,Math.min(height * .24, floor - height * .37));
  }
  const curves = [
    {color:"#d6b7ff",center:.30,amplitude:.058,shift:-.09,phase:0},
    {color:"#a3f6e4",center:.71,amplitude:.073,shift:.08,phase:2}
  ];
  for (const curve of curves) {
    ctx.beginPath();
    for (let y = 0; y <= floor; y++) {
      const depth = y / height;
      const change = Math.exp(-Math.pow((depth - .49) / .13,4)) * curve.shift;
      const signal = .66 * Math.sin(depth * 28 + curve.phase) + .34 * Math.sin(depth * 71 + curve.phase);
      const x = width * (curve.center + curve.amplitude * signal + change);
      if (y === 0) ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    }
    ctx.lineWidth = width / 170;
    ctx.strokeStyle = curve.color;
    ctx.stroke();
  }
  if (progress < 1) {
    ctx.strokeStyle = "#bbfce99f";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0,floor);
    ctx.lineTo(width,floor);
    ctx.stroke();
  }
}

function revealGraphic(index) {
  cancelAnimationFrame(entryFrame);
  if (index !== 1 && index !== 6) return;
  if (index === 1) fitChart();
  const begin = performance.now();
  const animate = now => {
    const progress = motion.matches ? 1 : Math.min(1,Math.max(0,(now - begin) / (index === 1 ? 1750 : 1350)));
    const eased = 1 - (1 - progress) ** 2;
    if (index === 1) drawChart(eased);
    else for (const number of numbers) number.textContent = Math.round(Number(number.dataset.number) * eased);
    if (progress < 1) entryFrame = requestAnimationFrame(animate);
  };
  entryFrame = requestAnimationFrame(animate);
}

function setScene(index, writeHash = true) {
  if (index === active) return;
  if (slides[active]?.contains(document.activeElement)) document.activeElement.blur();
  active = index;
  document.body.dataset.scene = String(index);
  slides.forEach((slide, position) => {
    const current = position === index;
    slide.classList.toggle("is-active",current);
    slide.classList.toggle("is-before",position < index);
    slide.inert = !current;
    if (current) {
      slide.removeAttribute("aria-hidden");
      controls[position].dot.setAttribute("aria-current","step");
    } else {
      slide.setAttribute("aria-hidden","true");
      controls[position].dot.removeAttribute("aria-current");
    }
  });
  slides[index].scrollTop = 0;
  prev.disabled = index === 0;
  next.disabled = index === slides.length - 1;
  document.getElementById("scene-number").value = "Слайд " + (index + 1) + " из " + slides.length + ". " + slides[index].dataset.name;
  const script = RUN_OF_SHOW[index];
  document.getElementById("speaker-label").textContent = script.speaker + "  ·  " + stamp(starts[index]) + "–" + stamp(starts[index] + script.seconds * 1000);
  document.getElementById("notes-name").textContent = script.title;
  document.getElementById("speaker-text").textContent = script.text;
  document.getElementById("speaker-action").textContent = script.cue;
  if (writeHash) history.replaceState(null,"","#" + (index + 1));
  if (index >= 2 && index <= 4) prepareRocky();
  updateRocky();
  revealGraphic(index);
}

function choose(index, writeHash = true) {
  const target = Math.max(0, Math.min(slides.length - 1,index));
  halt();
  detailsFollowTime = false;
  elapsed = starts[target];
  setScene(target,writeHash);
  cueScene();
  updateTime();
  updatePlayer();
}

function frame(now) {
  if (runningSince === null) return;
  elapsed = Math.min(duration, Math.max(0,now - runningSince));
  const current = starts.findLastIndex(start => start <= elapsed);
  setScene(current);
  cueScene();
  updateTime();
  if (elapsed >= duration) halt();
  else playerFrame = requestAnimationFrame(frame);
}

function halt() {
  if (runningSince === null) return;
  runningSince = null;
  cancelAnimationFrame(playerFrame);
  updatePlayer();
}

function togglePlayback() {
  if (runningSince !== null) {
    halt();
    return;
  }
  if (zoom.open) return;
  if (elapsed >= duration) choose(0);
  if (elapsed === 0 && !motion.matches) {
    for (const animation of slides[0].getAnimations({subtree:true})) {
      if (animation instanceof CSSAnimation) animation.currentTime = 0;
    }
  }
  detailsFollowTime = true;
  cueScene();
  runningSince = performance.now() - elapsed;
  updatePlayer();
  playerFrame = requestAnimationFrame(frame);
}

function followHash() {
  const number = Number(location.hash.slice(1));
  choose(Number.isInteger(number) && number >= 1 && number <= slides.length ? number - 1 : 0,false);
}

function toggleNotes(open = notes.hidden) {
  notes.hidden = !open;
  notesToggle.setAttribute("aria-expanded",String(open));
}

async function toggleFull() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch (_) {}
}

prev.addEventListener("click",() => choose(active - 1));
next.addEventListener("click",() => choose(active + 1));
play.addEventListener("click",togglePlayback);
coverStart.addEventListener("click",togglePlayback);
notesToggle.addEventListener("click",() => toggleNotes());
document.getElementById("notes-close").addEventListener("click",() => {
  toggleNotes(false);
  notesToggle.focus();
});
fullToggle.hidden = !document.fullscreenEnabled;
fullToggle.addEventListener("click",toggleFull);
document.addEventListener("fullscreenchange",() => {
  const label = document.fullscreenElement ? "Выйти из полноэкранного режима" : "Во весь экран";
  fullToggle.setAttribute("aria-label",label);
  fullToggle.title = label + " (F)";
});

document.querySelector("[data-go]").addEventListener("click",event => {
  event.preventDefault();
  choose(0);
});
document.querySelectorAll("[data-zoom]").forEach(button => button.addEventListener("click",() => {
  halt();
  zoomOrigin = button;
  const image = button.querySelector("img");
  zoomImage.src = image.src;
  zoomImage.alt = image.alt;
  zoom.showModal();
}));
document.getElementById("zoom-close").addEventListener("click",() => zoom.close());
zoom.addEventListener("click",event => { if (event.target === zoom) zoom.close(); });
zoom.addEventListener("close",() => zoomOrigin?.focus({preventScroll:true}));

addEventListener("hashchange",followHash);
addEventListener("resize",() => {
  if (active !== 1) return;
  cancelAnimationFrame(entryFrame);
  fitChart();
  drawChart(1);
});
document.addEventListener("visibilitychange",() => {
  if (document.hidden) halt();
  updateRocky();
});
motion.addEventListener("change",() => {
  revealGraphic(active);
  updateRocky();
});
addEventListener("keydown",event => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing || zoom.open) return;
  if (event.key === "Escape" && !notes.hidden) {
    toggleNotes(false);
    notesToggle.focus();
    return;
  }
  if (event.target.closest("model-viewer")) return;
  if (event.code === "KeyN") { toggleNotes(); return; }
  if (event.code === "KeyF") { void toggleFull(); return; }
  if (event.code === "Space" && !event.target.closest("a,button")) {
    event.preventDefault();
    togglePlayback();
  } else if (["ArrowLeft","PageUp","ArrowRight","PageDown"].includes(event.key)) {
    event.preventDefault();
    choose(active + (event.key === "ArrowLeft" || event.key === "PageUp" ? -1 : 1));
  } else if (event.key === "Home" || event.key === "End") {
    event.preventDefault();
    choose(event.key === "Home" ? 0 : slides.length - 1);
  }
});

deck.addEventListener("touchstart",event => {
  touchStart = event.touches.length === 1 && !event.target.closest("button,a,model-viewer") ? event.touches[0] : null;
},{passive:true});
deck.addEventListener("touchcancel",() => { touchStart = null; });
deck.addEventListener("touchend",event => {
  if (!touchStart) return;
  const point = event.changedTouches[0];
  const dx = point.clientX - touchStart.clientX;
  const dy = point.clientY - touchStart.clientY;
  touchStart = null;
  if (Math.abs(dx) > 57 && Math.abs(dx) > Math.abs(dy) * 1.35) choose(active - Math.sign(dx));
},{passive:true});

document.querySelectorAll("[data-tilt]").forEach(visual => {
  visual.addEventListener("pointermove",event => {
    if (motion.matches || event.pointerType !== "mouse" || event.target.closest("model-viewer")) return;
    const box = visual.getBoundingClientRect();
    visual.style.setProperty("--lean-y", 11 * ((event.clientX - box.left) / box.width - .5) + "deg");
    visual.style.setProperty("--lean-x", -9 * ((event.clientY - box.top) / box.height - .5) + "deg");
  });
  visual.addEventListener("pointerleave",() => {
    visual.style.removeProperty("--lean-x");
    visual.style.removeProperty("--lean-y");
  });
});

followHash();
