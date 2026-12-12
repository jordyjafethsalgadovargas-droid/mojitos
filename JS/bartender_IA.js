/* =========================================
   BARTENDER VIRTUAL IA (ALGORITMO KNN)
   ========================================= */
const MOJITOS_CATALOGO = [
  {
    id: "fresa",
    nombre: "Mojito de Fresa",
    vector: [4, 2, 3],
    ingredientes: "Limón, hierbabuena, azúcar, Sprite o Seven Up, jalea de fresa y hielo.",
    perfilTexto: "el toque dulce y frutal de la jalea de fresa combinado con la frescura artesanal del limón y la hierbabuena"
  },
  {
    id: "maracuya",
    nombre: "Mojito de Maracuyá",
    vector: [2, 5, 4],
    ingredientes: "Limón, hierbabuena, azúcar, Sprite o Seven Up, pulpa de maracuyá y hielo.",
    perfilTexto: "el contraste cítrico, ácido y tropical de la pulpa de maracuyá con limón, hierbabuena y base gaseosa bien fría"
  }
];

const MOJITOS_PREGUNTAS = [
  {
    pregunta: "1. ¿Qué tipo de sabor te antoja hoy?",
    opciones: [
      {
        titulo: "Dulce y frutal",
        desc: "Buscas un toque dulce y goloso en tu bebida.",
        peso: [5, 1, 2],
        etiqueta: "tu preferencia por sabores dulces y frutales"
      },
      {
        titulo: "Ácido, cítrico y tropical",
        desc: "Prefieres un contraste intenso, exótico y refrescante.",
        peso: [1, 5, 4],
        etiqueta: "tu gusto por notas ácidas, cítricas y tropicales"
      },
      {
        titulo: "Balanceado y clásico",
        desc: "Un punto medio equilibrado entre lo dulce y lo cítrico.",
        peso: [3, 3, 3],
        etiqueta: "el equilibrio que buscas entre dulzor y frescura"
      }
    ]
  },
  {
    pregunta: "2. ¿Cómo prefieres sentir la frescura en cada sorbo?",
    opciones: [
      {
        titulo: "Suave y burbujeante",
        desc: "Ligero, con la chispa dulce de la base gaseosa con hielo.",
        peso: [4, 2, 2],
        etiqueta: "una sensación suave y burbujeante"
      },
      {
        titulo: "Extra cítrico y refrescante",
        desc: "Con golpe marcado de limón y hierbabuena para quitar el calor.",
        peso: [2, 4, 5],
        etiqueta: "una frescura intensa de limón y hierbabuena"
      }
    ]
  },
  {
    pregunta: "3. ¿Para qué momento estás eligiendo tu mojito?",
    opciones: [
      {
        titulo: "Entre clases en la universidad",
        desc: "Práctico en envase de 250 ml para recargar energía en la jornada.",
        peso: [3, 3, 4],
        etiqueta: "recargar energía entre clases en la universidad"
      },
      {
        titulo: "Tarde calurosa en Juticalpa",
        desc: "Bien frío con hielo para combatir el calor sin pesadez.",
        peso: [2, 4, 5],
        etiqueta: "refrescarte en una tarde calurosa en Juticalpa"
      },
      {
        titulo: "Compartir o darte un gustito",
        desc: "Un antojo artesanal, juvenil y sin alcohol.",
        peso: [4, 2, 3],
        etiqueta: "darte un antojo artesanal y sin alcohol"
      }
    ]
  }
];

let mojitoPasoActual = 0;
let mojitoRespuestas = [];
let mojitoRecomendadoActual = null;

function mojitoRenderPregunta() {
  const questionEl = document.getElementById("mojitoAiQuestionText");
  if (!questionEl) return;

  const q = MOJITOS_PREGUNTAS[mojitoPasoActual];
  const total = MOJITOS_PREGUNTAS.length;
  const pct = Math.round(((mojitoPasoActual + 1) / total) * 100);

  document.getElementById("mojitoAiStepText").textContent = `Pregunta ${mojitoPasoActual + 1} de ${total}`;
  document.getElementById("mojitoAiPercentText").textContent = `${pct}%`;
  document.getElementById("mojitoAiProgressFill").style.width = `${pct}%`;
  questionEl.textContent = q.pregunta;

  const optionsBox = document.getElementById("mojitoAiOptionsBox");
  optionsBox.innerHTML = "";

  q.opciones.forEach((op) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mojito-ai-option-btn";
    btn.innerHTML = `
      <span class="mojito-ai-option-title">${op.titulo}</span>
      <span class="mojito-ai-option-desc">${op.desc}</span>
    `;
    btn.onclick = () => mojitoSeleccionarOpcion(op);
    optionsBox.appendChild(btn);
  });
}

function mojitoSeleccionarOpcion(opcion) {
  mojitoRespuestas.push(opcion);
  mojitoPasoActual++;

  if (mojitoPasoActual < MOJITOS_PREGUNTAS.length) {
    mojitoRenderPregunta();
  } else {
    mojitoCalcularKNN();
  }
}

function mojitoCalcularKNN() {
  const n = mojitoRespuestas.length;
  const userVec = [0, 0, 0];

  mojitoRespuestas.forEach((r) => {
    userVec[0] += r.peso[0];
    userVec[1] += r.peso[1];
    userVec[2] += r.peso[2];
  });

  userVec[0] /= n;
  userVec[1] /= n;
  userVec[2] /= n;

  let mejorMatch = null;
  let menorDistancia = Infinity;

  MOJITOS_CATALOGO.forEach((bebida) => {
    const d = Math.sqrt(
      Math.pow(userVec[0] - bebida.vector[0], 2) +
      Math.pow(userVec[1] - bebida.vector[1], 2) +
      Math.pow(userVec[2] - bebida.vector[2], 2)
    );
    if (d < menorDistancia) {
      menorDistancia = d;
      mejorMatch = bebida;
    }
  });

  const compatibilidad = Math.max(70, Math.min(99, Math.round(100 - menorDistancia * 7)));
  mojitoRecomendadoActual = mejorMatch;

  document.getElementById("mojitoAiQuiz").style.display = "none";
  document.getElementById("mojitoAiResult").style.display = "block";
  document.getElementById("mojitoAiOrderNote").style.display = "none";

  document.getElementById("mojitoAiMatchScore").textContent = `${compatibilidad}% de compatibilidad contigo`;
  document.getElementById("mojitoAiDrinkName").textContent = mejorMatch.nombre;

  const explicacion = `Te recomendamos el <strong>${mejorMatch.nombre}</strong> porque combina ${mejorMatch.perfilTexto}, ideal según ${mojitoRespuestas[0].etiqueta}, ${mojitoRespuestas[1].etiqueta} y tu plan de ${mojitoRespuestas[2].etiqueta}.`;
  document.getElementById("mojitoAiReason").innerHTML = explicacion;
  document.getElementById("mojitoAiIngredients").innerHTML = `<strong>Ingredientes:</strong> ${mejorMatch.ingredientes}`;
}

function mojitoAiConfirmarInteres() {
  if (!mojitoRecomendadoActual) return;

  // Mapea el id del Bartender IA con el id de tu arreglo `productos` en catalogo.js
  // Fresa = id 2, Maracuyá = id 3
  const mapaIds = {
    fresa: 2,
    maracuya: 3
  };

  const idCatalogo = mapaIds[mojitoRecomendadoActual.id] || 2;
  const nombreProd = mojitoRecomendadoActual.nombre;
  const precioProd = 45; 

  let carritoActual = [];
  try {
    carritoActual = JSON.parse(localStorage.getItem("mojito_carrito")) || [];
  } catch (e) {
    carritoActual = [];
  }

  const existente = carritoActual.find((item) => item.id === idCatalogo);
  if (existente) {
    existente.cantidad += 1;
  } else {
    carritoActual.push({
      id: idCatalogo,
      nombre: nombreProd,
      precio: precioProd,
      cantidad: 1
    });
  }

  localStorage.setItem("mojito_carrito", JSON.stringify(carritoActual));

  // Redirige la página principal al catálogo y le indica que abra el carrito
  if (window.top) {
    window.top.location.href = "Catalogo.html?abrirCarrito=1";
  } else {
    window.location.href = "Catalogo.html?abrirCarrito=1";
  }
}

function mojitoAiReiniciar() {
  mojitoPasoActual = 0;
  mojitoRespuestas = [];
  mojitoRecomendadoActual = null;
  document.getElementById("mojitoAiResult").style.display = "none";
  document.getElementById("mojitoAiQuiz").style.display = "block";
  mojitoRenderPregunta();
}

document.addEventListener("DOMContentLoaded", mojitoRenderPregunta);