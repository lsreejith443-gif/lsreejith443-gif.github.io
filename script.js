const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const bench = document.querySelector(".bench");
const hero = bench.closest(".hero");
const benchPicture = bench.querySelector(".bench-picture");
const wave = bench.querySelector(".bench-wave");
const waveContext = wave.getContext("2d");
let waveFrame = 0;
let motionPaused = false;

function drawWave(time) {
  const { width, height } = wave;
  const isDark = hero.classList.contains("darkroom");
  waveContext.clearRect(0, 0, width, height);
  for (let band = 0; band < 5; band += 1) {
    waveContext.beginPath();
    waveContext.strokeStyle = isDark ? "rgba(240,244,248,.28)" : "rgba(50,74,113,.19)";
    waveContext.lineWidth = 1.7;
    for (let x = 0; x <= width; x += 5) {
      const ratio = x / width;
      const ramp = Math.sin(Math.PI * ratio);
      const phase = ratio * 11 - time / 920 + band * .19;
      const y = height * .52 + ramp * Math.sin(phase) * (37 + band * 10) + band * 6;
      if (x === 0) waveContext.moveTo(x, y);
      else waveContext.lineTo(x, y);
    }
    waveContext.stroke();
  }
}

function startWave() {
  cancelAnimationFrame(waveFrame);
  drawWave(0);
  if (reducedMotion.matches || motionPaused) return;
  const started = performance.now();
  function animate(now) {
    drawWave(now - started);
    if (now - started < 4300) waveFrame = requestAnimationFrame(animate);
  }
  waveFrame = requestAnimationFrame(animate);
}

benchPicture.addEventListener("click", (event) => {
  const bounds = benchPicture.getBoundingClientRect();
  if (event.detail && bounds.width && bounds.height) {
    const relative = (value, edge, size) => Math.max(0, Math.min(100, (value - edge) / size * 100)) + "%";
    benchPicture.style.setProperty("--reveal-x", relative(event.clientX, bounds.left, bounds.width));
    benchPicture.style.setProperty("--reveal-y", relative(event.clientY, bounds.top, bounds.height));
  } else {
    benchPicture.style.removeProperty("--reveal-x");
    benchPicture.style.removeProperty("--reveal-y");
  }
  const darkroom = hero.classList.toggle("darkroom");
  benchPicture.setAttribute("aria-pressed", String(darkroom));
  startWave();
  typeIntroduction();
});
bench.addEventListener("pointerenter", (event) => {
  if (event.pointerType === "mouse") startWave();
});
reducedMotion.addEventListener("change", startWave);
startWave();

const typedIntro = document.querySelector(".typed-intro");
const introduction = typedIntro.textContent;
let typingTimer;

function typeIntroduction() {
  clearTimeout(typingTimer);
  if (reducedMotion.matches || motionPaused) {
    typedIntro.textContent = introduction;
    typedIntro.classList.remove("is-typing");
    return;
  }

  typedIntro.classList.add("is-typing");
  typedIntro.textContent = "";
  let length = 0;
  const phases = [
    { target: introduction.length, delay: 58, hold: 720 },
    { target: 0, delay: 31, hold: 160 },
    { target: introduction.length, delay: 58, hold: 250 },
  ];
  let phaseIndex = 0;
  function step() {
    const phase = phases[phaseIndex];
    if (!phase) {
      typedIntro.classList.remove("is-typing");
      return;
    }
    if (length === phase.target) {
      phaseIndex += 1;
      typingTimer = setTimeout(step, phase.hold);
      return;
    }
    length += Math.sign(phase.target - length);
    typedIntro.textContent = introduction.slice(0, length);
    typingTimer = setTimeout(step, phase.delay);
  }
  typingTimer = setTimeout(step, 130);
}
reducedMotion.addEventListener("change", typeIntroduction);
typeIntroduction();

const motionToggle = document.querySelector(".motion-toggle");
const desktopWheel = matchMedia("(min-width: 760px) and (hover: hover) and (pointer: fine)");
const scrollSections = Array.from(document.querySelectorAll("main > section"));
const header = document.querySelector(".site-head");
let scrollFrame = 0;
let scrollGoal = 0;
let lastWheel = -Infinity;
let lastScrollFrame = 0;
let wheelDirection = 0;
let scrollGate;

function stopWeightedScroll() {
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  lastWheel = -Infinity;
  scrollGate = null;
}

function findSectionGate(y, direction, limit) {
  const headerHeight = header.offsetHeight;
  const stops = scrollSections.map((section, index) => index === 0 ? 0 :
    Math.min(limit, Math.max(0, section.getBoundingClientRect().top + y - headerHeight)));
  const index = stops.findIndex((stop) => Math.abs(stop - y) <= 14);
  const from = stops[index];
  const to = stops[index + direction];
  const distance = Math.abs(to - from);
  if (index < 0 || distance < 65 || distance > innerHeight * 1.14 || !Number.isFinite(distance)) return null;
  return { from, to, pressure: 0, released: false };
}

function easeScroll(now) {
  const idle = now - lastWheel > 180;
  if (idle && scrollGate && !scrollGate.released) {
    scrollGoal = scrollGate.from;
    scrollGate = null;
  }
  const elapsed = Math.min(33, now - lastScrollFrame);
  lastScrollFrame = now;
  const distance = scrollGoal - scrollY;
  if (Math.abs(distance) > 1) {
    const shift = Math.sign(distance) * Math.max(1, Math.abs(distance) * (1 - Math.exp(-elapsed / 96)));
    window.scrollTo({ top: scrollY + shift, behavior: "instant" });
  } else {
    window.scrollTo({ top: scrollGoal, behavior: "instant" });
  }
  scrollFrame = Math.abs(distance) > 1 || !idle ? requestAnimationFrame(easeScroll) : 0;
}

function weightedWheel(event) {
  if (event.defaultPrevented || !event.cancelable || event.ctrlKey || event.shiftKey ||
      Math.abs(event.deltaY) <= Math.abs(event.deltaX) ||
      event.target.closest?.("input, select, textarea, [contenteditable]")) return;
  const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
  const delta = event.deltaY * multiplier;
  const direction = Math.sign(delta);
  const limit = document.documentElement.scrollHeight - innerHeight;
  if ((scrollY <= 0 && direction < 0) || (scrollY >= limit - 1 && direction > 0)) return;
  event.preventDefault();
  const now = performance.now();
  if (now - lastWheel > 220 || direction !== wheelDirection) {
    scrollGoal = scrollY;
    scrollGate = findSectionGate(scrollY, direction, limit);
  }
  lastWheel = now;
  wheelDirection = direction;
  if (scrollGate) {
    scrollGate.pressure += Math.abs(delta);
    scrollGate.released = scrollGate.pressure >= 76;
    scrollGoal = scrollGate.released ? scrollGate.to : scrollGate.from + direction * scrollGate.pressure * .15;
  } else {
    scrollGoal = Math.max(0, Math.min(limit, scrollGoal + delta * .86));
  }
  if (!scrollFrame) {
    lastScrollFrame = now;
    scrollFrame = requestAnimationFrame(easeScroll);
  }
}

function syncWeightedScroll() {
  if (desktopWheel.matches && !reducedMotion.matches && !motionPaused) {
    window.addEventListener("wheel", weightedWheel, { passive: false });
  } else {
    window.removeEventListener("wheel", weightedWheel);
    stopWeightedScroll();
  }
}

desktopWheel.addEventListener("change", syncWeightedScroll);
window.addEventListener("pointerdown", stopWeightedScroll, { passive: true });
window.addEventListener("keydown", stopWeightedScroll);
window.addEventListener("hashchange", stopWeightedScroll);
syncWeightedScroll();

const motionObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) entry.target.classList.toggle("in-view", entry.isIntersecting);
}, { threshold: .12 });

for (const stage of document.querySelectorAll(".bench, .project, .portrait-window")) {
  motionObserver.observe(stage);
}

motionToggle.hidden = reducedMotion.matches;
motionToggle.addEventListener("click", () => {
  motionPaused = !motionPaused;
  document.documentElement.classList.toggle("motion-paused", motionPaused);
  motionToggle.setAttribute("aria-pressed", String(motionPaused));
  startWave();
  typeIntroduction();
  syncWeightedScroll();
});
reducedMotion.addEventListener("change", () => {
  motionToggle.hidden = reducedMotion.matches;
  syncWeightedScroll();
});

const lab = document.querySelector(".model-lab");
const graph = lab.querySelector(".model-plot");
const plot = graph.getContext("2d");
const rate = lab.querySelector(".learning-rate");
const controls = lab.querySelector(".model-controls");
const trainButton = lab.querySelector(".train-button");
const status = lab.querySelector(".model-status");
const stepSlider = lab.querySelector(".model-step");
const stepValue = lab.querySelector(".step-value");
const lossValue = lab.querySelector(".model-loss");
const samples = [[-2, -3.1], [-1, -.9], [0, 1.5], [1, 2.5], [2, 5.2]];
const steps = Number(stepSlider.max);
let history = [[0, 0]];
const xPixel = (x) => graph.width / 2 + x * 101;
const yPixel = (y) => 226 - y * 32;

function paintModel(slope, intercept) {
  plot.clearRect(0, 0, graph.width, graph.height);
  plot.strokeStyle = "#d4ddcf";
  plot.lineWidth = 1.5;
  for (let x = -2; x <= 2; x += 1) {
    plot.beginPath();
    plot.moveTo(xPixel(x), 24);
    plot.lineTo(xPixel(x), graph.height - 26);
    plot.stroke();
  }
  for (let y = -4; y <= 6; y += 2) {
    plot.beginPath();
    plot.moveTo(37, yPixel(y));
    plot.lineTo(graph.width - 35, yPixel(y));
    plot.stroke();
  }
  plot.strokeStyle = "#263f88";
  plot.lineWidth = 5;
  plot.beginPath();
  plot.moveTo(xPixel(-2.5), yPixel(-2.5 * slope + intercept));
  plot.lineTo(xPixel(2.5), yPixel(2.5 * slope + intercept));
  plot.stroke();
  plot.fillStyle = "#a0382b";
  for (const [x, y] of samples) {
    plot.beginPath();
    plot.arc(xPixel(x), yPixel(y), 7, 0, Math.PI * 2);
    plot.fill();
  }
}

function loss(slope, intercept) {
  return samples.reduce((sum, [x, y]) => sum + (slope * x + intercept - y) ** 2, 0) / samples.length;
}

function showModelStep(step) {
  const [slope, intercept] = history[step];
  paintModel(slope, intercept);
  stepSlider.value = String(step);
  stepValue.textContent = step + " / " + steps;
  lossValue.textContent = loss(slope, intercept).toFixed(2);
  graph.setAttribute("aria-label", "Sample points and fitted line at step " + step +
    ", with slope " + slope.toFixed(2) + " and intercept " + intercept.toFixed(2));
}

function fitHistory(learningRate) {
  const run = [[0, 0]];
  let slope = 0;
  let intercept = 0;
  for (let step = 1; step <= steps; step += 1) {
    let slopeGradient = 0;
    let interceptGradient = 0;
    for (const [x, y] of samples) {
      const error = slope * x + intercept - y;
      slopeGradient += error * x;
      interceptGradient += error;
    }
    slope -= learningRate * (2 * slopeGradient / samples.length);
    intercept -= learningRate * (2 * interceptGradient / samples.length);
    run.push([slope, intercept]);
  }
  return run;
}

stepSlider.addEventListener("input", () => {
  const step = Number(stepSlider.value);
  showModelStep(step);
  status.textContent = "Step " + step + ". Mean squared error " + lossValue.textContent;
});

controls.addEventListener("submit", (event) => {
  event.preventDefault();
  history = fitHistory(Number(rate.value));
  trainButton.disabled = true;
  rate.disabled = true;
  stepSlider.disabled = true;
  status.textContent = "Training…";
  let step = 0;

  function showNextStep() {
    if (reducedMotion.matches || motionPaused) step = steps;
    showModelStep(step);
    if (step < steps) {
      step += 1;
      setTimeout(showNextStep, 62);
      return;
    }
    status.textContent = "Training complete. Mean squared error fell from " +
      loss(...history[0]).toFixed(2) + " to " + lossValue.textContent + ". Use the step slider to replay the fit.";
    trainButton.disabled = false;
    rate.disabled = false;
    stepSlider.disabled = false;
  }

  showNextStep();
});

lab.hidden = false;
showModelStep(0);
