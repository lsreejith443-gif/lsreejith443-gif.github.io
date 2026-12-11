const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const bench = document.querySelector(".bench");
const benchPicture = bench.querySelector(".bench-picture");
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

benchPicture.addEventListener("click", () => {
  const darkroom = document.body.classList.toggle("darkroom");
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
  if (reducedMotion.matches) {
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

const portrait = document.querySelector(".portrait-window");
const filters = Array.from(portrait.querySelectorAll(".portrait-filter"));
let portraitFrame = -1;
let portraitTimers = [];

function showPortraitFrame(index) {
  portraitFrame = index;
  filters.forEach((image, position) => image.classList.toggle("is-current", position === index));
}

function replayPortrait() {
  portraitTimers.forEach(clearTimeout);
  if (reducedMotion.matches) {
    showPortraitFrame((portraitFrame + 2) % (filters.length + 1) - 1);
    return;
  }
  showPortraitFrame(0);
  portraitTimers = [
    setTimeout(() => showPortraitFrame(1), 1200),
    setTimeout(() => showPortraitFrame(-1), 2550),
  ];
}

portrait.addEventListener("click", replayPortrait);
reducedMotion.addEventListener("change", () => {
  portraitTimers.forEach(clearTimeout);
  showPortraitFrame(-1);
});
const portraitObserver = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting || reducedMotion.matches) return;
  portraitObserver.disconnect();
  Promise.all(filters.map((filter) => filter.decode())).then(() => {
    if (!reducedMotion.matches && portrait.getBoundingClientRect().bottom > 0 &&
        portrait.getBoundingClientRect().top < innerHeight) {
      portraitTimers.push(setTimeout(replayPortrait, 500));
    }
  }).catch(() => {});
}, { threshold: .38 });
portraitObserver.observe(portrait);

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
