const NUMERO_WHATSAPP_NEGOCIO = "50400000000";
const MONEDA = "L";

const SUPABASE_URL = "https://hdttcptzmugjpbstgnjp.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_us6CglcYxk33-GGlVUNqGw_BHLB25Oa";

// 2. LISTADO DE PRODUCTOS DISPONIBLES
const productos = [
    {
        id: 2,
        nombre: "Mojito de Fresa Natural",
        precio: 45,
        categoria: "Frutal",
        imagen: "img/mojito-fresa.jpeg",
        descripcion: "Pulpa de fresas frescas trituradas al momento combinadas con hierbabuena, toque cítrico de lima y burbujas refrescantes."
    },
    {
        id: 3,
        nombre: "Mojito de Maracuyá",
        precio: 45,
        categoria: "Tropical",
        imagen: "img/mojito-maracuya.jpeg",
        descripcion: "El equilibrio perfecto entre la acidez tropical del maracuyá natural, menta fresca y un acabado suave y aromático."
    }
];

// 2B. PRÓXIMOS SABORES EN EVALUACIÓN
const proximosSabores = [
    { id: "next-1", nombre: "Mojito Clásico Cubano", imagen: "img/mojito-clasico.jpeg" },
    { id: "next-2", nombre: "Mojito de Mango Verde", imagen: "img/mojito-mango.jpeg" },
    { id: "next-3", nombre: "Mojito de Sandía y Menta", imagen: "img/mojito-sandia.jpeg" },
    { id: "next-4", nombre: "Mojito de Piña Colada", imagen: "img/mojito-pina.jpeg" }
];

// Estados en localStorage
let carrito = JSON.parse(localStorage.getItem("mojito_carrito")) || [];
let votosProximosSabores = JSON.parse(localStorage.getItem("mojito_votos_proximos")) || {};
// Cada pedido guarda su id visible y un código secreto (uuid) para consultarlo después
let misPedidos = [];
try {
    const guardados = JSON.parse(localStorage.getItem("mojito_mis_pedidos"));
    if (Array.isArray(guardados)) misPedidos = guardados.filter(p => p && p.id != null && p.codigo);
} catch (e) {
    misPedidos = [];
}
let productoSeleccionado = null;
let modoPedidoCarrito = false;

// Referencias al DOM
const productGrid = document.getElementById("productGrid");
const upcomingGrid = document.getElementById("upcomingGrid");
const cartCount = document.getElementById("cartCount");
const myOrdersCount = document.getElementById("myOrdersCount");
const orderProductSelect = document.getElementById("orderProduct");

// Convierte caracteres especiales para que el texto no se interprete como HTML
function escaparHtml(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
}

function getHeadersSupabase(extra = {}) {
    return {
        "apikey": SUPABASE_ANON_KEY.trim(),
        "Authorization": `Bearer ${SUPABASE_ANON_KEY.trim()}`,
        ...extra
    };
}

function getBaseUrlSupabase() {
    return SUPABASE_URL.trim().replace(/\/+$/, "");
}

// --- FUNCIONES DE SUPABASE ---

async function guardarVotoEnSupabase(sabor, valor) {
    try {
        await fetch(`${getBaseUrlSupabase()}/rest/v1/votos_proximos_sabores`, {
            method: "POST",
            headers: getHeadersSupabase({
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            }),
            body: JSON.stringify({
                sabor_id: sabor.id,
                sabor_nombre: sabor.nombre,
                calificacion: valor
            })
        });
    } catch (error) {
        console.error("Error al guardar voto:", error);
    }
}

async function registrarPedidoEnSupabase(nombre, telefono, detalle, total) {
    try {
        const respuesta = await fetch(`${getBaseUrlSupabase()}/rest/v1/rpc/crear_pedido`, {
            method: "POST",
            headers: getHeadersSupabase({ "Content-Type": "application/json" }),
            body: JSON.stringify({
                p_nombre: nombre,
                p_telefono: telefono,
                p_detalle: detalle,
                p_total: Number(total)
            })
        });

        const data = await respuesta.json().catch(() => null);

        if (!respuesta.ok || !data || data.id == null || !data.codigo) {
            console.error("Error al registrar pedido:", respuesta.status, data);
            const motivo = data && data.message ? data.message : `error ${respuesta.status}`;
            alert(`No se pudo guardar el pedido: ${motivo}`);
            return null;
        }

        misPedidos.unshift({ id: data.id, codigo: data.codigo });
        localStorage.setItem("mojito_mis_pedidos", JSON.stringify(misPedidos));
        actualizarBadgeMisPedidos();
        return data.id;
    } catch (error) {
        console.error("Error de red al registrar pedido:", error);
        alert("Error de conexión al guardar el pedido. Revisa tu internet e intenta de nuevo.");
        return null;
    }
}

async function renderMisPedidos() {
    const list = document.getElementById("myOrdersList");

    if (misPedidos.length === 0) {
        list.innerHTML = `<p style="text-align:center; color:#6c757d; padding:1.5rem 0;">Aún no has realizado ningún pedido desde este dispositivo.</p>`;
        return;
    }

    list.innerHTML = `<p style="text-align:center; color:#6c757d; padding:1rem 0;">Cargando estado de tus pedidos...</p>`;

    try {
        const respuesta = await fetch(`${getBaseUrlSupabase()}/rest/v1/rpc/mis_pedidos`, {
            method: "POST",
            headers: getHeadersSupabase({ "Content-Type": "application/json" }),
            body: JSON.stringify({ p_codigos: misPedidos.map(p => p.codigo) })
        });

        if (!respuesta.ok) {
            const errTxt = await respuesta.text();
            throw new Error(`${respuesta.status}: ${errTxt}`);
        }

        const pedidos = await respuesta.json();

        list.innerHTML = "";
        pedidos.forEach(ped => {
            const esListo = String(ped.estado).toLowerCase() === "listo";
            const badgeHtml = esListo
                ? `<span class="badge-listo"><i class="fas fa-check-circle"></i> ¡Tu pedido ya está listo!</span>`
                : `<span class="badge-pendiente"><i class="fas fa-clock"></i> Preparando tu mojito...</span>`;

            const card = document.createElement("div");
            card.className = "order-card-item";
            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <strong>Pedido #${escaparHtml(ped.id)}</strong>
                    <span style="font-weight:bold; color:#2b8a3e;">${MONEDA} ${Number(ped.total).toFixed(2)}</span>
                </div>
                <p style="margin: 6px 0; font-size: 0.9rem; white-space: pre-line; color:#333;">${escaparHtml(ped.detalle)}</p>
                ${badgeHtml}
            `;
            list.appendChild(card);
        });
    } catch (error) {
        console.error("Error al consultar Mis Pedidos:", error);
        list.innerHTML = `<p style="text-align:center; color:#dc3545; padding:1rem 0;">No se pudo conectar para revisar tus pedidos.</p>`;
    }
}

// --- RENDERIZADO DEL CATÁLOGO ---

function renderCatalogo() {
    productGrid.innerHTML = "";
    orderProductSelect.innerHTML = "";

    productos.forEach(prod => {
        const card = document.createElement("article");
        card.className = "product-card";
        card.innerHTML = `
            <div class="card-img-wrap">
                <img src="${prod.imagen}" alt="${prod.nombre}" onerror="this.src='https://placehold.co/400x400/e9ecef/495057?text=Mojito'" style="object-fit: contain;">
            </div>
            <div class="card-info">
                <h3 class="card-title">${prod.nombre}</h3>
                <span class="card-price">${MONEDA} ${prod.precio.toFixed(2)}</span>
            </div>
        `;
        card.addEventListener("click", () => abrirDetalleProducto(prod));
        productGrid.appendChild(card);

        const option = document.createElement("option");
        option.value = prod.id;
        option.textContent = `${prod.nombre} (${MONEDA} ${prod.precio})`;
        orderProductSelect.appendChild(option);
    });

    renderProximosSabores();
}

function renderProximosSabores() {
    if (!upcomingGrid) return;
    upcomingGrid.innerHTML = "";

    proximosSabores.forEach(sabor => {
        const puntuacionActual = votosProximosSabores[sabor.id] || 0;
        const card = document.createElement("article");
        card.className = "product-card upcoming-card";

        let estrellasHtml = "";
        for (let i = 1; i <= 5; i++) {
            const activaClass = i <= puntuacionActual ? "active" : "";
            estrellasHtml += `<button type="button" class="star-btn ${activaClass}" data-rating="${i}" aria-label="Calificar ${i} de 5 estrellas">&#9733;</button>`;
        }

        const textoEstado = puntuacionActual > 0
            ? `Tu calificación: ${puntuacionActual} de 5 estrellas`
            : "Califica del 1 al 5 qué tanto te gustaría probarlo";

        card.innerHTML = `
            <div class="card-img-wrap">
                <img src="${sabor.imagen}" alt="${sabor.nombre}" onerror="this.src='https://placehold.co/400x400/e9ecef/495057?text=Pr%C3%B3ximamente'">
            </div>
            <div class="card-info">
                <h3 class="card-title">${sabor.nombre}</h3>
                <div class="star-rating" role="group" aria-label="Calificación de 1 a 5 para ${sabor.nombre}">
                    ${estrellasHtml}
                </div>
                <span class="rating-feedback" id="feedback-${sabor.id}">${textoEstado}</span>
            </div>
        `;

        const botonesEstrella = card.querySelectorAll(".star-btn");
        botonesEstrella.forEach(btn => {
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const valor = parseInt(btn.getAttribute("data-rating"), 10);
                votosProximosSabores[sabor.id] = valor;
                localStorage.setItem("mojito_votos_proximos", JSON.stringify(votosProximosSabores));

                guardarVotoEnSupabase(sabor, valor);

                botonesEstrella.forEach(b => {
                    const v = parseInt(b.getAttribute("data-rating"), 10);
                    b.classList.toggle("active", v <= valor);
                });

                const feedbackEl = document.getElementById(`feedback-${sabor.id}`);
                if (feedbackEl) feedbackEl.textContent = `Tu calificación: ${valor} de 5 estrellas`;
                mostrarToast(`Calificaste "${sabor.nombre}" con ${valor} estrella${valor > 1 ? "s" : ""}`);
            });
        });

        upcomingGrid.appendChild(card);
    });
}

// --- MODALES Y CARRITO ---

function abrirDetalleProducto(prod) {
    productoSeleccionado = prod;
    document.getElementById("detailImg").src = prod.imagen;
    document.getElementById("detailImg").onerror = function() {
        this.src = "https://placehold.co/600x400/e9ecef/495057?text=Foto+del+Mojito";
    };
    document.getElementById("detailTag").textContent = prod.categoria;
    document.getElementById("detailName").textContent = prod.nombre;
    document.getElementById("detailPrice").textContent = `${MONEDA} ${prod.precio.toFixed(2)}`;
    document.getElementById("detailDesc").textContent = prod.descripcion;

    abrirModal("productModal");
}

document.getElementById("btnAddToCart").addEventListener("click", () => {
    if (!productoSeleccionado) return;
    const existente = carrito.find(item => item.id === productoSeleccionado.id);
    if (existente) {
        existente.cantidad += 1;
    } else {
        carrito.push({
            id: productoSeleccionado.id,
            nombre: productoSeleccionado.nombre,
            precio: productoSeleccionado.precio,
            cantidad: 1
        });
    }
    guardarCarrito();
    cerrarModal("productModal");
    mostrarToast(`"${productoSeleccionado.nombre}" añadido al carrito`);
});

document.getElementById("btnOrderDirect").addEventListener("click", () => {
    if (!productoSeleccionado) return;
    modoPedidoCarrito = false;
    document.getElementById("singleProductFields").style.display = "block";
    document.getElementById("cartSummaryField").style.display = "none";
    document.getElementById("orderProduct").value = productoSeleccionado.id;
    document.getElementById("orderQty").value = 1;
    cerrarModal("productModal");
    abrirModal("orderModal");
});

function guardarCarrito() {
    localStorage.setItem("mojito_carrito", JSON.stringify(carrito));
    actualizarBadgeCarrito();
}

function actualizarBadgeCarrito() {
    const totalItems = carrito.reduce((acc, item) => acc + item.cantidad, 0);
    cartCount.textContent = totalItems;
}

function actualizarBadgeMisPedidos() {
    if (myOrdersCount) {
        myOrdersCount.textContent = misPedidos.length;
    }
}

document.getElementById("openCartBtn").addEventListener("click", () => {
    renderCarrito();
    abrirModal("cartModal");
});

document.getElementById("openMyOrdersBtn").addEventListener("click", () => {
    renderMisPedidos();
    abrirModal("myOrdersModal");
});

function renderCarrito() {
    const list = document.getElementById("cartItemsList");
    const footer = document.getElementById("cartFooter");
    list.innerHTML = "";

    if (carrito.length === 0) {
        list.innerHTML = `<p style="text-align:center; color:#6c757d; padding:1.5rem 0;">Aún no tienes mojitos guardados en tu carrito.</p>`;
        footer.style.display = "none";
        return;
    }

    footer.style.display = "block";
    let total = 0;

    carrito.forEach((item, index) => {
        const subtotal = item.precio * item.cantidad;
        total += subtotal;
        const row = document.createElement("div");
        row.className = "cart-item";
        row.innerHTML = `
            <div class="cart-item-info">
                <h4>${item.nombre}</h4>
                <span>${MONEDA} ${item.precio} c/u &bull; Subtotal: ${MONEDA} ${subtotal}</span>
            </div>
            <div class="cart-item-controls">
                <button class="qty-btn" onclick="cambiarCantidad(${index}, -1)">-</button>
                <strong>${item.cantidad}</strong>
                <button class="qty-btn" onclick="cambiarCantidad(${index}, 1)">+</button>
            </div>
        `;
        list.appendChild(row);
    });

    document.getElementById("cartTotal").textContent = `${MONEDA} ${total.toFixed(2)}`;
}

window.cambiarCantidad = function(index, delta) {
    carrito[index].cantidad += delta;
    if (carrito[index].cantidad <= 0) carrito.splice(index, 1);
    guardarCarrito();
    renderCarrito();
};

document.getElementById("btnCheckoutCart").addEventListener("click", () => {
    modoPedidoCarrito = true;
    document.getElementById("singleProductFields").style.display = "none";
    const summaryBox = document.getElementById("cartSummaryField");
    summaryBox.style.display = "block";

    let total = 0;
    let html = "<strong>Resumen de tu pedido:</strong><ul style='margin: 0.5rem 0 0.5rem 1.2rem;'>";
    carrito.forEach(item => {
        const sub = item.precio * item.cantidad;
        total += sub;
        html += `<li>${item.cantidad}x ${item.nombre} (${MONEDA} ${sub})</li>`;
    });
    html += `</ul><strong>Total: ${MONEDA} ${total.toFixed(2)}</strong>`;
    summaryBox.innerHTML = html;

    cerrarModal("cartModal");
    abrirModal("orderModal");
});

// --- VALIDACIÓN DEL FORMULARIO DE PEDIDO ---

// Solo letras (con tildes y ñ), separadas por espacios; mínimo 2 caracteres
const REGEX_NOMBRE = /^\p{L}+(?:[ '\-]\p{L}+)*$/u;
// Teléfono de Honduras: 8 dígitos, con guion o espacio opcional en medio (9988-7766)
const REGEX_TELEFONO = /^\d{4}[- ]?\d{4}$/;

function mostrarErrorCampo(idCampo, mensaje) {
    const input = document.getElementById(idCampo);
    const error = document.getElementById(idCampo + "Error");
    input.classList.toggle("input-invalid", Boolean(mensaje));
    error.textContent = mensaje || "";
    error.classList.toggle("show", Boolean(mensaje));
}

function validarNombre() {
    const nombre = document.getElementById("customerName").value.trim().replace(/\s+/g, " ");
    let mensaje = "";
    if (!nombre) mensaje = "Escribe tu nombre.";
    else if (nombre.length < 2) mensaje = "El nombre es demasiado corto.";
    else if (!REGEX_NOMBRE.test(nombre)) mensaje = "El nombre solo puede tener letras y espacios.";
    mostrarErrorCampo("customerName", mensaje);
    return !mensaje;
}

function validarTelefono() {
    const telefono = document.getElementById("customerPhone").value.trim();
    let mensaje = "";
    if (!telefono) mensaje = "Escribe tu número de WhatsApp.";
    else if (!REGEX_TELEFONO.test(telefono)) mensaje = "Escribe 8 números, por ejemplo 9988-7766.";
    mostrarErrorCampo("customerPhone", mensaje);
    return !mensaje;
}

// No deja escribir caracteres que no sean números en el teléfono
document.getElementById("customerPhone").addEventListener("input", (e) => {
    e.target.value = e.target.value.replace(/[^\d\- ]/g, "");
});
document.getElementById("customerName").addEventListener("blur", validarNombre);
document.getElementById("customerPhone").addEventListener("blur", validarTelefono);

// Envío del pedido a Supabase y WhatsApp
document.getElementById("orderForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    const nombreValido = validarNombre();
    const telefonoValido = validarTelefono();
    if (!nombreValido || !telefonoValido) {
        document.getElementById(nombreValido ? "customerPhone" : "customerName").focus();
        return;
    }

    const btnSubmit = e.target.querySelector('button[type="submit"]');
    if (btnSubmit) btnSubmit.disabled = true;

    const nombreCliente = document.getElementById("customerName").value.trim().replace(/\s+/g, " ");
    const whatsappCliente = document.getElementById("customerPhone").value.trim();

    let detallePedido = "";
    let totalFinal = 0;

    if (modoPedidoCarrito) {
        carrito.forEach(item => {
            const sub = item.precio * item.cantidad;
            totalFinal += sub;
            detallePedido += `• ${item.cantidad}x ${item.nombre} (${MONEDA} ${sub})\n`;
        });
    } else {
        const prodId = parseInt(document.getElementById("orderProduct").value, 10);
        const cantidad = parseInt(document.getElementById("orderQty").value, 10);
        const prod = productos.find(p => p.id === prodId);
        totalFinal = prod.precio * cantidad;
        detallePedido = `• ${cantidad}x ${prod.nombre} (${MONEDA} ${totalFinal})`;
    }

    const pedidoId = await registrarPedidoEnSupabase(nombreCliente, whatsappCliente, detallePedido.trim(), totalFinal);

    if (btnSubmit) btnSubmit.disabled = false;

    if (!pedidoId) {
        return;
    }

    if (modoPedidoCarrito) {
        carrito = [];
        guardarCarrito();
    }

    const mensaje = `¡Hola! Me gustaría hacer un pedido #${pedidoId} en *Mojito Lab*:\n\n` +
                    `*Cliente:* ${nombreCliente}\n` +
                    `*WhatsApp:* ${whatsappCliente}\n\n` +
                    `*Pedido:*\n${detallePedido}\n\n` +
                    `*Total estimado:* ${MONEDA} ${totalFinal.toFixed(2)}`;

    const urlWhatsApp = `https://wa.me/${NUMERO_WHATSAPP_NEGOCIO}?text=${encodeURIComponent(mensaje)}`;

    cerrarModal("orderModal");
    mostrarToast(`Pedido #${pedidoId} guardado. Revisa su estado en Mis Pedidos.`);
    window.open(urlWhatsApp, "_blank");
});

// Utilidades
function abrirModal(id) {
    document.getElementById(id).classList.add("active");
    document.body.style.overflow = "hidden";
}

function cerrarModal(id) {
    document.getElementById(id).classList.remove("active");
    document.body.style.overflow = "";
}

document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => cerrarModal(btn.getAttribute("data-close")));
});

document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
    backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) cerrarModal(backdrop.id);
    });
});

function mostrarToast(texto) {
    const toast = document.getElementById("toast");
    toast.textContent = texto;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2600);
}

const params = new URLSearchParams(window.location.search);
if (params.get("abrirCarrito") === "1") {
    renderCarrito();
    abrirModal("cartModal");
    window.history.replaceState({}, document.title, window.location.pathname);
}

// Arrancar
renderCatalogo();
actualizarBadgeCarrito();
actualizarBadgeMisPedidos();