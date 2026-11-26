"use strict";
const slides = [...document.querySelectorAll(".scene")];
const phases = [];
let duration = 0;
for (const [index, slide] of slides.entries()) {
  const reveals = [...slide.querySelectorAll("[data-at]")];
  const highlights = [...slide.querySelectorAll("[data-focus-at]")]
    .sort((a,b) => Number(a.dataset.focusAt) - Number(b.dataset.focusAt));
  phases.push({start:duration,reveals,highlights});
  duration += RUN_OF_SHOW[index].seconds * 1000;
}
const milestones = [...new Set([
  ...phases.flatMap(({start,reveals,highlights}) => [
    start,
    ...reveals.map(node => start + Number(node.dataset.at) * 1000),
    ...highlights.map(node => start + Number(node.dataset.focusAt) * 1000)
  ]),
  duration
])].sort((a,b) => a - b);
const rocky = document.getElementById("rocky");
const character = document.getElementById("character");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const chart = document.getElementById("log-chart");
const numbers = [...document.querySelectorAll("[data-number]")];

let active = -1;
let animationFrame = 0;
let modelRequest;
let timer = 0;
let elapsed = 0;
let runningSince = null;
let ready = false;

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
  cancelAnimationFrame(animationFrame);
  if (index !== 1 && index !== 6) return;
  if (index === 1) fitChart();
  const begin = performance.now();
  const animate = now => {
    const progress = motion.matches ? 1 : Math.min(1,Math.max(0,(now - begin) / (index === 1 ? 1750 : 1350)));
    const eased = 1 - (1 - progress) ** 2;
    if (index === 1) drawChart(eased);
    else for (const number of numbers) number.textContent = Math.round(Number(number.dataset.number) * eased);
    if (progress < 1) animationFrame = requestAnimationFrame(animate);
  };
  animationFrame = requestAnimationFrame(animate);
}

function setScene(index) {
  if (index === active) return;
  active = index;
  document.body.dataset.scene = String(index);
  slides.forEach((slide, position) => {
    const current = position === index;
    slide.classList.toggle("is-active",current);
    slide.classList.toggle("is-before",position < index);
    slide.inert = !current;
    if (current) slide.removeAttribute("aria-hidden");
    else slide.setAttribute("aria-hidden","true");
  });
  if (index >= 2 && index <= 4) prepareRocky();
  revealGraphic(index);
  updateRocky();
}

function advance() {
  const now = performance.now();
  const playhead = Math.min(duration,elapsed + now - runningSince);
  const index = phases.findLastIndex(({start}) => start <= playhead);
  setScene(index);

  const {start,reveals,highlights} = phases[index];
  const position = (playhead - start) / 1000;
  for (const node of reveals) node.classList.toggle("is-revealed",position >= Number(node.dataset.at));
  const featured = highlights.findLast(node => position >= Number(node.dataset.focusAt));
  for (const node of highlights) node.classList.toggle("is-highlight",node === featured);

  const next = milestones.find(cue => cue > playhead);
  if (next !== undefined) {
    timer = setTimeout(advance,Math.max(16,next - playhead));
  } else {
    elapsed = duration;
    runningSince = null;
    document.body.classList.add("show-complete");
  }
}

function syncWithTab() {
  if (!ready) return;
  if (document.hidden && runningSince !== null) {
    clearTimeout(timer);
    elapsed = Math.min(duration,elapsed + performance.now() - runningSince);
    runningSince = null;
  } else if (!document.hidden && runningSince === null && elapsed < duration) {
    runningSince = performance.now();
    advance();
  }
  updateRocky();
}

addEventListener("resize",() => {
  if (active !== 1) return;
  cancelAnimationFrame(animationFrame);
  fitChart();
  drawChart(1);
});
document.addEventListener("visibilitychange",syncWithTab);
motion.addEventListener("change",() => {
  revealGraphic(active);
  updateRocky();
});

const coverImage = slides[0].querySelector("img");
Promise.race([
  coverImage.decode().catch(() => {}),
  new Promise(resolve => setTimeout(resolve,1500))
]).then(() => {
  ready = true;
  syncWithTab();
});
