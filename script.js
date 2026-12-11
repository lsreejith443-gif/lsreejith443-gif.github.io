const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const desk = document.querySelector(".bench");
const deskSwitch = document.querySelector(".bench-switch");

if (deskSwitch) {
  deskSwitch.hidden = false;
  deskSwitch.addEventListener("click", () => {
    const isOn = desk.classList.toggle("desk-lit");
    deskSwitch.setAttribute("aria-pressed", String(isOn));
  });
}

const portrait = document.querySelector(".portrait-window");

if (portrait) {
  const controls = document.querySelector(".portrait-controls");
  const nextLook = controls.querySelector(".next-look");
  const motionButton = controls.querySelector(".portrait-motion");
  const label = controls.querySelector(".look-name");
  const looks = [
    { id: "terminal", name: "Terminal mode" },
    { id: "antenna", name: "Curiosity mode" },
    { id: "pixels", name: "Pixel mode" },
  ];
  let activeLook = 0;
  let timer;
  let inView = false;
  let paused = reducedMotion.matches;

  function showNextLook() {
    activeLook = (activeLook + 1) % looks.length;
    portrait.dataset.look = looks[activeLook].id;
    label.textContent = looks[activeLook].name;
  }

  function syncPortrait() {
    clearInterval(timer);
    portrait.classList.toggle("portrait-paused", paused);
    motionButton.textContent = paused ? "Play animation" : "Pause animation";
    if (!paused && inView && !document.hidden) {
      timer = setInterval(showNextLook, 3400);
    }
  }

  controls.hidden = false;
  nextLook.addEventListener("click", () => {
    paused = true;
    syncPortrait();
    label.setAttribute("aria-live", "polite");
    showNextLook();
  });
  motionButton.addEventListener("click", () => {
    paused = !paused;
    if (!paused) label.setAttribute("aria-live", "off");
    syncPortrait();
  });
  reducedMotion.addEventListener("change", (event) => {
    paused = event.matches;
    syncPortrait();
  });
  document.addEventListener("visibilitychange", syncPortrait);

  const portraitObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncPortrait();
  }, { threshold: 0.45 });
  portraitObserver.observe(portrait);
  syncPortrait();
}

const circuit = document.querySelector(".circuit");

if (circuit) {
  const powerButton = circuit.querySelector(".circuit-button");
  const circuitStatus = circuit.querySelector(".circuit-status");
  let count = 0;
  circuit.hidden = false;
  powerButton.addEventListener("click", () => {
    count = (count + 1) % 4;
    circuit.dataset.step = String(count);
    circuitStatus.textContent = count === 3 ? "Circuit complete. All three lights are on." : count + " of 3 lights on";
    powerButton.textContent = count === 3 ? "Reset circuit" : "Power the circuit";
  });
}

const candleButton = document.querySelector(".light-button");

if (candleButton) {
  const candle = document.querySelector(".candle-study");
  candleButton.hidden = false;
  candleButton.addEventListener("click", () => {
    const isLit = candle.classList.toggle("is-lit");
    candleButton.textContent = isLit ? "Put out the candle" : "Light the candle";
  });
}
