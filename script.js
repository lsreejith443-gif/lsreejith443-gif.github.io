const candleButton = document.querySelector(".light-button");
const candle = document.querySelector(".candle-study");

candleButton.hidden = false;
candleButton.addEventListener("click", () => {
  const isLit = candleButton.getAttribute("aria-pressed") === "true";
  candle.classList.toggle("is-lit", !isLit);
  candleButton.setAttribute("aria-pressed", String(!isLit));
  candleButton.textContent = isLit ? "Light the candle" : "Put out the candle";
});
