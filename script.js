const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const bench = document.querySelector(".bench");
const benchSwitch = bench.querySelector(".bench-switch");
const wave = bench.querySelector(".bench-wave");
const waveContext = wave.getContext("2d");
let waveFrame = 0;

function drawWave(time) {
  const { width, height } = wave;
  const isDark = document.body.classList.contains("darkroom");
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
  if (reducedMotion.matches) return;
  const started = performance.now();
  function animate(now) {
    drawWave(now - started);
    if (now - started < 4300) waveFrame = requestAnimationFrame(animate);
  }
  waveFrame = requestAnimationFrame(animate);
}

benchSwitch.hidden = false;
benchSwitch.addEventListener("click", () => {
  const darkroom = document.body.classList.toggle("darkroom");
  benchSwitch.setAttribute("aria-pressed", String(darkroom));
  startWave();
});
bench.querySelector(".bench-art").addEventListener("click", () => benchSwitch.click());
bench.addEventListener("pointerenter", (event) => {
  if (event.pointerType === "mouse") startWave();
});
reducedMotion.addEventListener("change", startWave);
startWave();

const portrait = document.querySelector(".portrait-window");
const portraitControls = document.querySelector(".portrait-controls");
const nextLook = portraitControls.querySelector(".next-look");
const motionButton = portraitControls.querySelector(".portrait-motion");
let portraitTimer;
let portraitInView = false;
let portraitPaused = reducedMotion.matches;

function changePortrait() {
  const dark = portrait.classList.toggle("is-night");
  nextLook.setAttribute("aria-pressed", String(dark));
}

function syncPortrait() {
  clearInterval(portraitTimer);
  motionButton.textContent = portraitPaused ? "Play portrait animation" : "Pause portrait animation";
  if (!portraitPaused && portraitInView && !document.hidden) {
    portraitTimer = setInterval(changePortrait, 4200);
  }
}

portraitControls.hidden = false;
nextLook.addEventListener("click", () => {
  portraitPaused = true;
  syncPortrait();
  changePortrait();
});
motionButton.addEventListener("click", () => {
  portraitPaused = !portraitPaused;
  syncPortrait();
});
reducedMotion.addEventListener("change", (event) => {
  portraitPaused = event.matches;
  syncPortrait();
});
document.addEventListener("visibilitychange", syncPortrait);
const portraitObserver = new IntersectionObserver(([entry]) => {
  portraitInView = entry.isIntersecting;
  syncPortrait();
}, { threshold: .38 });
portraitObserver.observe(portrait);
syncPortrait();

const lab = document.querySelector(".model-lab");
const graph = lab.querySelector(".model-plot");
const plot = graph.getContext("2d");
const rate = lab.querySelector(".learning-rate");
const controls = lab.querySelector(".model-controls");
const trainButton = lab.querySelector(".train-button");
const status = lab.querySelector(".model-status");
const samples = [[-2, -3.1], [-1, -.9], [0, 1.5], [1, 2.5], [2, 5.2]];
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

controls.addEventListener("submit", (event) => {
  event.preventDefault();
  const learningRate = Number(rate.value);
  const steps = 18;
  let step = 0;
  let slope = 0;
  let intercept = 0;
  const initialLoss = loss(slope, intercept);
  const animate = !reducedMotion.matches;
  trainButton.disabled = true;
  rate.disabled = true;
  status.textContent = "Training…";

  function updateModel() {
    let slopeGradient = 0;
    let interceptGradient = 0;
    for (const [x, y] of samples) {
      const error = slope * x + intercept - y;
      slopeGradient += error * x;
      interceptGradient += error;
    }
    slope -= learningRate * (2 * slopeGradient / samples.length);
    intercept -= learningRate * (2 * interceptGradient / samples.length);
    step += 1;
  }

  function train() {
    updateModel();
    paintModel(slope, intercept);
    if (step < steps) {
      setTimeout(train, 45);
      return;
    }
    finishTraining();
  }

  function finishTraining() {
    const finalLoss = loss(slope, intercept);
    status.textContent = "Loss after " + steps + " steps: " + initialLoss.toFixed(2) + " → " + finalLoss.toFixed(2);
    graph.setAttribute("aria-label", "Fitted line with slope " + slope.toFixed(2) + " and intercept " + intercept.toFixed(2));
    trainButton.disabled = false;
    rate.disabled = false;
  }

  if (animate) {
    train();
  } else {
    while (step < steps) updateModel();
    paintModel(slope, intercept);
    finishTraining();
  }
});

lab.hidden = false;
paintModel(0, 0);
