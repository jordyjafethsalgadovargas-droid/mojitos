/* =========================================
   CONTROL DE VENTANA MODAL BARTENDER IA
   ========================================= */
function mojitoAiAbrirModal() {
  const modal = document.getElementById("mojitoAiModal");
  const frame = document.getElementById("mojitoAiFrame");
  if (!modal || !frame) return;

  if (!frame.getAttribute("src")) {
    frame.setAttribute("src", "bartender_IA.html");
  }
  modal.classList.add("is-open");
}

function mojitoAiCerrarModal() {
  const modal = document.getElementById("mojitoAiModal");
  if (!modal) return;
  modal.classList.remove("is-open");
}

function mojitoAiCerrarFuera(event) {
  if (event.target && event.target.id === "mojitoAiModal") {
    mojitoAiCerrarModal();
  }
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    mojitoAiCerrarModal();
  }
});