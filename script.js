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

for (const stage of document.querySelectorAll(".bench, .project")) {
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

// Keep the original articles and links. Only their page grouping changes on resize.
function paginateFace(face, index) {
  const list = face.querySelector(".projects");
  if (!list) return;
  const cards = Array.from(list.children);
  const narrow = matchMedia("(max-width: 760px)");
  if (cards.length <= 4) return;

  const key = "pinboard-page-" + index;
  const pager = document.createElement("div");
  pager.className = "project-pager";
  pager.setAttribute("role", "group");
  pager.setAttribute("aria-label", face.querySelector("h3").textContent + " pages");
  pager.innerHTML = '<button type="button">Previous</button>' +
    '<span role="status" aria-atomic="true"></span><button type="button">Next</button>';
  const [prev, label, next] = pager.children;
  const mask = document.createElement("div");
  mask.className = "page-mask";
  list.replaceWith(mask, pager);
  let pages = [], pageSize, anchor = 0;
  try {
    if (location.hash === "#work") anchor = Number(sessionStorage.getItem(key)) || 0;
  } catch { /* Private browsing can restrict storage. */ }

  function show(number) {
    pages.forEach((page, i) => {
      page.inert = i !== number;
      page.style.transform = "translate3d(" + Math.sign(i - number) * 100 + "%,0,0)";
    });
    prev.disabled = number === 0;
    next.disabled = number === pages.length - 1;
    label.textContent = "Page " + (number + 1) + " of " + pages.length;
  }

  function turn(delta) {
    const number = Math.floor(anchor / pageSize) + delta;
    if (number < 0 || number >= pages.length) return;
    const focused = pager.contains(document.activeElement);
    anchor = number * pageSize;
    try { sessionStorage.setItem(key, String(anchor)); } catch {}
    show(number);
    if (focused && (prev.disabled || next.disabled)) {
      (next.disabled ? prev : next).focus({ preventScroll: true });
    }
  }

  prev.onclick = () => turn(-1);
  next.onclick = () => turn(1);
  pager.addEventListener("keydown", e => {
    if (e.altKey || e.metaKey || e.ctrlKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    turn(e.key === "ArrowLeft" ? -1 : 1);
  });

  function group() {
    const focus = document.activeElement;
    const focusedCard = cards.findIndex(card => card.contains(focus));
    if (focusedCard >= 0) anchor = focusedCard;
    pageSize = narrow.matches ? 4 : 6;
    anchor = Math.min(cards.length - 1, Math.max(0, Math.floor(anchor)));
    pages = [];
    for (let start = 0; start < cards.length; start += pageSize) {
      const page = document.createElement("div");
      page.className = "projects";
      page.append(...cards.slice(start, start + pageSize));
      pages.push(page);
    }
    pager.hidden = pages.length < 2;
    show(Math.floor(anchor / pageSize));
    mask.replaceChildren(...pages);
    if (focusedCard >= 0) focus.focus({ preventScroll: true });
  }
  group();
  narrow.addEventListener("change", group);
}

function initPinboard(board) {
  const viewport = board.querySelector(".board-window");
  const rotor = board.querySelector(".board-rotor");
  const faces = Array.from(rotor.children);
  const picker = board.querySelector(".board-picker");
  const status = board.querySelector(".board-status");
  faces.forEach(paginateFace);
  const count = faces.length;
  const step = 360 / count;
  const wrap = n => (n % count + count) % count;
  const still = () => reducedMotion.matches || motionPaused;
  const names = faces.map(face => face.querySelector("h3")?.textContent || "Blank");
  let target = 0;
  try {
    if (location.hash === "#work") target = wrap(Number(sessionStorage.getItem("pinboard")) || 0);
  } catch { /* Storage is optional. */ }
  let position = target, radius = 0, frame = 0, drag = null, blockClick = false;

  const buttons = faces.map((face, i) => {
    const label = (i + 1) + " of " + count + ", " + names[i];
    face.setAttribute("role", "group");
    face.setAttribute("aria-label", label);
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", label);
    const number = document.createElement("span");
    number.textContent = String(i + 1).padStart(2, "0");
    button.append(number);
    if (names[i] !== "Blank") button.append(" " + names[i]);
    button.addEventListener("click", () => {
      const distance = wrap(i - target);
      go(target + (distance > count / 2 ? distance - count : distance));
    });
    picker.append(button);
    return button;
  });

  function select(automatic = false) {
    const active = wrap(target);
    faces.forEach((face, i) => {
      if (i !== active && face.contains(document.activeElement)) buttons[active].focus({preventScroll:true});
      face.inert = i !== active;
      buttons[i].setAttribute("aria-current", String(i === active));
    });
    status.setAttribute("aria-live", automatic ? "off" : "polite");
    status.textContent = buttons[active].getAttribute("aria-label");
    try { sessionStorage.setItem("pinboard", String(active)); } catch {}
  }

  function render(value) {
    position = value;
    // Keep the leading edge behind the screen plane throughout each turn.
    const angle = Math.abs(value - Math.round(value)) * 2 * Math.PI / count;
    const depth = radius * Math.cos(angle) + halfWidth * Math.sin(angle);
    rotor.style.transform = "translateZ(" + -depth + "px) rotateY(" + -value * step + "deg)";
  }
  let halfWidth;
  function layout() {
    halfWidth = viewport.getBoundingClientRect().width / 2;
    radius = halfWidth / Math.tan(Math.PI / count);
    viewport.style.perspective = halfWidth * 4.5 + "px";
    faces.forEach((face, i) => {
      face.style.transform = "rotateY(" + i * step + "deg) translateZ(" + radius + "px)";
    });
    render(position);
  }
  function go(next, automatic = false) {
    if (drag) return;
    cancelAnimationFrame(frame);
    target = next;
    select(automatic);
    scheduleRotation();
    const start = position, distance = target - start, began = performance.now();
    const duration = Math.min(860, 230 + Math.abs(distance) * 360);
    function tick(now) {
      const t = Math.max(0, Math.min(1, (now - began) / duration));
      if (still() || t >= 1) return render(target);
      const eased = 1 - Math.pow(1 - t, 3) * (1 + 2 * t);
      render(start + distance * eased);
      frame = requestAnimationFrame(tick);
    }
    if (still() || !distance) render(target);
    else frame = requestAnimationFrame(tick);
  }

  board.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    go(target + (event.key === "ArrowRight" ? 1 : -1));
    if (picker.contains(document.activeElement)) buttons[wrap(target)].focus({preventScroll:true});
  });
  viewport.addEventListener("dragstart", e => e.preventDefault());
  viewport.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    blockClick = false;
    drag = { id:e.pointerId, x:e.clientX, y:e.clientY, time:e.timeStamp, last:e.clientX, velocity:0 };
  });
  viewport.addEventListener("pointermove", e => {
    if (drag?.id !== e.pointerId) return;
    const dx = drag.x - e.clientX;
    if (!drag.active) {
      if (Math.hypot(dx, e.clientY - drag.y) < 8) return;
      if (Math.abs(dx) <= Math.abs(e.clientY - drag.y)) { drag = null; return; }
      cancelAnimationFrame(frame);
      drag.active = blockClick = true;
      drag.start = position;
      viewport.setPointerCapture(e.pointerId);
      viewport.classList.add("dragging");
    }
    const elapsed = e.timeStamp - drag.time;
    if (elapsed > 0) drag.velocity = (drag.last - e.clientX) / elapsed;
    drag.last = e.clientX;
    drag.time = e.timeStamp;
    drag.delta = Math.max(-1, Math.min(1, dx / (halfWidth * 2)));
    if (!still()) render(drag.start + drag.delta);
  });
  function release(e) {
    if (drag?.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    if (!d.active) return;
    viewport.classList.remove("dragging");
    const flick = e.timeStamp - d.time < 95 && Math.abs(d.velocity) > .42 && Math.abs(d.x - d.last) > 24;
    const advance = e.type === "pointerup" && (Math.abs(d.delta) > .19 || flick);
    go(Math.round(d.start) + (advance ? Math.sign(d.delta) : 0));
  }
  for (const name of ["pointerup","pointercancel"]) window.addEventListener(name, release);
  viewport.addEventListener("lostpointercapture", e => {
    // Touch transfers implicit capture from a card to the viewport.
    if (e.target === viewport) release(e);
  });
  viewport.addEventListener("click", e => {
    if (blockClick && e.detail) e.preventDefault();
  }, true);

  let wheel = 0, last = 0, moved = false;
  viewport.addEventListener("wheel", e => {
    if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (e.timeStamp - last > 170) { wheel = 0; moved = false; }
    last = e.timeStamp;
    wheel += e.deltaX * (e.deltaMode ? 16 : 1);
    if (!moved && Math.abs(wheel) > 38) { moved = true; go(target + Math.sign(wheel)); }
  }, {passive:false});

  // One timer per pinboard. Manual navigation starts a fresh five-second interval.
  const rotation = document.createElement("button");
  rotation.type = "button";
  rotation.className = "rotation-toggle";
  picker.after(rotation);
  let timer, visible = false, paused = false, keyboardFocus = false;
  const interval = 5000;

  function scheduleRotation() {
    clearTimeout(timer);
    if (!visible || document.hidden || still() || paused || keyboardFocus || drag) return;
    timer = setTimeout(() => {
      if (document.hidden || drag || still()) return;
      go(target + 1, true);
    }, interval);
  }

  function syncRotation() {
    rotation.hidden = still();
    rotation.textContent = paused ? "Resume rotation" : "Pause rotation";
    scheduleRotation();
  }
  rotation.addEventListener("click", () => {
    paused = !paused;
    syncRotation();
  });
  board.addEventListener("focusin", e => {
    keyboardFocus = e.target !== rotation && e.target.matches(":focus-visible");
    scheduleRotation();
  });
  board.addEventListener("focusout", () => {
    keyboardFocus = false;
    scheduleRotation();
  });
  let pressedPointer = null;
  board.addEventListener("pointerdown", event => {
    if (!event.isPrimary) return;
    pressedPointer = event.pointerId;
    keyboardFocus = false;
    clearTimeout(timer);
  });
  board.addEventListener("click", scheduleRotation);
  for (const type of ["pointerup", "pointercancel"]) {
    window.addEventListener(type, event => {
      if (pressedPointer !== event.pointerId) return;
      pressedPointer = null;
      scheduleRotation();
    });
  }
  document.addEventListener("visibilitychange", scheduleRotation);
  document.querySelector(".motion-toggle")?.addEventListener("click", syncRotation);
  reducedMotion.addEventListener("change", syncRotation);
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .25;
    scheduleRotation();
  }, { threshold: .25 }).observe(viewport);
  syncRotation();

  board.classList.add("rotating");
  picker.hidden = false;
  layout();
  select();
  new ResizeObserver(layout).observe(viewport);
}
initPinboard(document.querySelector("#work"));
