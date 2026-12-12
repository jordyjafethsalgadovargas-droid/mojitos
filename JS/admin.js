const SUPABASE_URL = "https://hdttcptzmugjpbstgnjp.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_us6CglcYxk33-GGlVUNqGw_BHLB25Oa";
const MONEDA = "L";
const CLAVE_SESION = "mojito_admin_sesion";

const adminOrdersList = document.getElementById("adminOrdersList");
const refreshOrdersBtn = document.getElementById("refreshOrdersBtn");
const logoutBtn = document.getElementById("logoutBtn");
const adminLockBox = document.getElementById("adminLockBox");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminEmailInput = document.getElementById("adminEmailInput");
const adminPassInput = document.getElementById("adminPassInput");
const unlockAdminBtn = document.getElementById("unlockAdminBtn");
const adminPassError = document.getElementById("adminPassError");

// Convierte caracteres especiales para que el texto no se interprete como HTML
function escaparHtml(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
}

function getBaseUrlSupabase() {
    return SUPABASE_URL.trim().replace(/\/+$/, "");
}

// --- SESIÓN DEL ENCARGADO (Supabase Auth) ---

function leerSesion() {
    try {
        return JSON.parse(sessionStorage.getItem(CLAVE_SESION));
    } catch (e) {
        return null;
    }
}

function guardarSesion(datos) {
    sessionStorage.setItem(CLAVE_SESION, JSON.stringify({
        access_token: datos.access_token,
        refresh_token: datos.refresh_token,
        expira: Date.now() + Math.max((Number(datos.expires_in) || 3600) - 30, 30) * 1000
    }));
}

async function pedirToken(tipo, cuerpo) {
    const respuesta = await fetch(`${getBaseUrlSupabase()}/auth/v1/token?grant_type=${tipo}`, {
        method: "POST",
        headers: { "apikey": SUPABASE_ANON_KEY.trim(), "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo)
    });
    const datos = await respuesta.json().catch(() => null);
    return { ok: respuesta.ok && datos && datos.access_token, datos };
}

async function refrescarSesion() {
    const sesion = leerSesion();
    if (!sesion || !sesion.refresh_token) return false;
    try {
        const { ok, datos } = await pedirToken("refresh_token", { refresh_token: sesion.refresh_token });
        if (!ok) return false;
        guardarSesion(datos);
        return true;
    } catch (e) {
        return false;
    }
}

function mostrarLogin(mensaje = "") {
    sessionStorage.removeItem(CLAVE_SESION);
    adminOrdersList.style.display = "none";
    adminOrdersList.innerHTML = "";
    logoutBtn.style.display = "none";
    adminLockBox.style.display = "block";
    adminPassInput.value = "";
    adminPassError.textContent = mensaje;
    adminPassError.style.display = mensaje ? "block" : "none";
}

// Llama a Supabase con la sesión del encargado; renueva el token si hace falta
async function fetchAdmin(ruta, opciones = {}) {
    let sesion = leerSesion();
    if (!sesion) throw new Error("Sin sesión");

    if (Date.now() > sesion.expira && !(await refrescarSesion())) {
        mostrarLogin("Tu sesión expiró. Entra de nuevo.");
        throw new Error("Sesión expirada");
    }

    const enviar = () => {
        sesion = leerSesion();
        return fetch(`${getBaseUrlSupabase()}${ruta}`, {
            ...opciones,
            headers: {
                "apikey": SUPABASE_ANON_KEY.trim(),
                "Authorization": `Bearer ${sesion.access_token}`,
                ...(opciones.headers || {})
            }
        });
    };

    let respuesta = await enviar();
    if (respuesta.status === 401) {
        if (await refrescarSesion()) {
            respuesta = await enviar();
        } else {
            mostrarLogin("Tu sesión expiró. Entra de nuevo.");
            throw new Error("Sesión expirada");
        }
    }
    return respuesta;
}

async function iniciarSesion(correo, clave) {
    const { ok, datos } = await pedirToken("password", { email: correo, password: clave });
    if (!ok) return "Correo o contraseña incorrectos.";

    guardarSesion(datos);

    // Comprueba que el usuario esté registrado como encargado
    const r = await fetchAdmin("/rest/v1/rpc/es_admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}"
    });
    const esAdmin = r.ok ? await r.json().catch(() => false) : false;
    if (esAdmin !== true) {
        sessionStorage.removeItem(CLAVE_SESION);
        return "Este usuario no tiene permiso de encargado.";
    }
    return "";
}

function mostrarPanel() {
    adminLockBox.style.display = "none";
    adminPassError.style.display = "none";
    adminOrdersList.style.display = "block";
    logoutBtn.style.display = "inline-block";
    cargarPedidosAdmin();
}

adminLoginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const correo = adminEmailInput.value.trim();
    const clave = adminPassInput.value;
    if (!correo || !clave) {
        adminPassError.textContent = "Escribe tu correo y contraseña.";
        adminPassError.style.display = "block";
        return;
    }

    unlockAdminBtn.disabled = true;
    adminPassError.style.display = "none";
    try {
        const error = await iniciarSesion(correo, clave);
        if (error) {
            mostrarLogin(error);
        } else {
            adminPassInput.value = "";
            mostrarPanel();
        }
    } catch (err) {
        console.error("Error al iniciar sesión:", err);
        mostrarLogin("No se pudo conectar. Intenta de nuevo.");
    } finally {
        unlockAdminBtn.disabled = false;
    }
});

logoutBtn.addEventListener("click", () => mostrarLogin());

// --- PEDIDOS ---

async function cargarPedidosAdmin() {
    if (!leerSesion()) return;
    if (!adminOrdersList.children.length) adminOrdersList.innerHTML = `<p>Cargando pedidos...</p>`;

    try {
        const respuesta = await fetchAdmin("/rest/v1/pedidos?order=creado_en.desc");

        if (!respuesta.ok) {
            const errTxt = await respuesta.text();
            throw new Error(`${respuesta.status}: ${errTxt}`);
        }

        const pedidos = await respuesta.json();

        if (!pedidos.length) {
            adminOrdersList.innerHTML = `<p>No hay pedidos registrados todavía.</p>`;
            return;
        }

        adminOrdersList.innerHTML = "";

        pedidos.forEach(ped => {
            const esListo = String(ped.estado).toLowerCase() === "listo";
            const badgeClass = esListo ? "admin-status-listo" : "admin-status-pendiente";
            const badgeText = esListo ? "¡Tu pedido ya está listo!" : "Pendiente / Preparando";
            const idNumero = Number(ped.id);

            const card = document.createElement("article");
            card.className = "admin-order-card";
            card.innerHTML = `
                <div class="admin-order-head">
                    <div>
                        <strong>Pedido #${escaparHtml(ped.id)}</strong> · ${escaparHtml(ped.cliente_nombre)} (${escaparHtml(ped.cliente_telefono)})
                    </div>
                    <span class="${badgeClass}">${badgeText}</span>
                </div>
                <p style="margin: 0.6rem 0; white-space: pre-line;">${escaparHtml(ped.detalle)}</p>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap;">
                    <strong>Total: ${MONEDA} ${Number(ped.total).toFixed(2)}</strong>
                    <div>
                        ${!esListo
                            ? `<button type="button" class="btn-ready" onclick="cambiarEstadoPedido(${idNumero}, 'listo')">Marcar como listo</button>`
                            : `<button type="button" class="btn-pending" onclick="cambiarEstadoPedido(${idNumero}, 'pendiente')">Regresar a pendiente</button>`
                        }
                    </div>
                </div>
            `;
            adminOrdersList.appendChild(card);
        });
    } catch (error) {
        if (!leerSesion()) return; // ya se mostró el login
        console.error("Error al cargar pedidos en admin:", error);
        adminOrdersList.innerHTML = `<p style="color:#dc3545;">Error al cargar pedidos desde Supabase.</p>`;
    }
}

window.cambiarEstadoPedido = async function (idPedido, nuevoEstado) {
    if (!leerSesion()) return;

    try {
        const respuesta = await fetchAdmin(`/rest/v1/pedidos?id=eq.${encodeURIComponent(idPedido)}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify({ estado: nuevoEstado })
        });

        if (!respuesta.ok) {
            const errTxt = await respuesta.text();
            throw new Error(`${respuesta.status}: ${errTxt}`);
        }

        await cargarPedidosAdmin();
    } catch (error) {
        if (!leerSesion()) return;
        console.error("Error al actualizar estado:", error);
        alert("No se pudo actualizar el estado del pedido.");
    }
};

refreshOrdersBtn.addEventListener("click", cargarPedidosAdmin);

// Actualiza la lista de pedidos automáticamente cada 30 segundos
setInterval(cargarPedidosAdmin, 30000);

// Si ya había una sesión abierta en esta pestaña, entra directo
if (leerSesion()) {
    mostrarPanel();
}
