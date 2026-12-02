const Layout = {

    // Definición del menú lateral. Centralizada aquí.
    // Si más adelante se agrega un módulo, solo se edita este array.
    _menu: [
        { seccion: "dashboard",    href: "dashboard.html",    icono: "bi-speedometer2",        texto: "Dashboard"    },
        { seccion: "pacientes",    href: "pacientes.html",    icono: "bi-people",              texto: "Pacientes"    },
        { seccion: "agenda",       href: "agenda.html",       icono: "bi-calendar-week",       texto: "Agenda"       },
        { seccion: "consultas",    href: "consultas.html",    icono: "bi-clipboard2-check",    texto: "Consultas"    },
        { seccion: "tratamientos", href: "tratamientos.html", icono: "bi-bandaid",             texto: "Tratamientos" },
        { seccion: "archivos",     href: "archivos.html",     icono: "bi-folder2-open",       texto: "Archivos" },
        { seccion: "reportes",     href: "reportes.html",     icono: "bi-bar-chart",           texto: "Reportes"     },
        { seccion: "usuarios",     href: "usuarios.html",     icono: "bi-person-badge",        texto: "Usuarios", rol: "Administrador" },
        { seccion: "configuracion",href: "configuracion.html",icono: "bi-gear",                texto: "Configuración"}
    ],

    /**
     * Renderiza el layout completo dentro de #app-layout.
     * @param {Object} opciones
     * @param {string} opciones.seccion   - Clave de la sección activa (ej. "pacientes")
     * @param {string} opciones.titulo    - Título a mostrar en la topbar
     */
    render({ seccion, titulo }) {
        const contenedor = document.getElementById("app-layout");
        if (!contenedor) {
            console.error('Layout: no existe el elemento #app-layout en el HTML.');
            return;
        }

        // Verificar sesión antes de dibujar nada
        Auth.requerirSesion();

        const usuario = Api.getUsuario() || { nombreCompleto: "—", rol: "—" };

        // Contenido del <main> ya está en el HTML, lo movemos al nuevo layout
        const contenidoOriginal = document.getElementById("app-contenido");
        const contenidoHTML = contenidoOriginal ? contenidoOriginal.innerHTML : "";
        if (contenidoOriginal) contenidoOriginal.remove();

        // Construir el menú lateral
        const menuHTML = this._menu.filter(item => !item.rol || item.rol === usuario.rol).map(item => {
            const activo = item.seccion === seccion ? "active" : "";
            return `<li><a href="${item.href}" class="${activo}"${activo ? ' aria-current="page"' : ''}>
                        <i class="bi ${item.icono}"></i> ${item.texto}
                    </a></li>`;
        }).join("");

        // Layout completo
        contenedor.innerHTML = `
            <div class="layout">

                <div class="layout-menu-backdrop" id="layoutMenuBackdrop" aria-hidden="true"></div>
                <nav class="sidebar" id="layoutMenu" aria-label="Menú principal">
                    <div class="sidebar-brand">
                        <img class="sidebar-logo" src="../img/logo-clinica-julio-salinas.jpg" width="816" height="352"
                             alt="Clínica dental Dr. Julio Salinas">
                        <button type="button" class="btn-close btn-close-white layout-menu-close ms-auto"
                                id="layoutCerrarMenu" aria-label="Cerrar menú"></button>
                    </div>
                    <ul class="sidebar-menu">
                        ${menuHTML}
                    </ul>
                    <div class="sidebar-footer">
                        <span class="badge bg-primary" id="layoutRol">${this._esc(usuario.rol)}</span>
                    </div>
                </nav>

                <div class="main">
                    <header class="topbar">
                        <button type="button" class="btn btn-outline-secondary layout-menu-toggle" id="layoutBtnMenu"
                                aria-label="Menú principal" aria-controls="layoutMenu" aria-expanded="false">
                            <i class="bi bi-list" aria-hidden="true"></i>
                        </button>
                        <h1>${this._esc(titulo || "")}</h1>
                        <div class="topbar-user">
                            <i class="bi bi-person-circle fs-4 text-secondary"></i>
                            <span>${this._esc(usuario.nombreCompleto)}</span>
                            <button class="btn btn-sm btn-outline-danger" id="layoutBtnLogout"
                                    title="Cerrar sesión" aria-label="Cerrar sesión">
                                <i class="bi bi-box-arrow-right" aria-hidden="true"></i>
                            </button>
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btnAyudaPantalla"
                                    title="Ayuda" aria-label="Ayuda" aria-haspopup="dialog" aria-controls="ayudaPantalla">
                                <i class="bi bi-question-circle" aria-hidden="true"></i>
                                <span class="d-none d-lg-inline">Ayuda</span>
                            </button>
                        </div>
                    </header>

                    <main class="content" id="layoutContenido">
                        ${contenidoHTML}
                    </main>
                </div>
            </div>
        `;

        const botonMenu = document.getElementById("layoutBtnMenu");
        const menu = document.getElementById("layoutMenu");
        const cerrarMenu = document.getElementById("layoutCerrarMenu");
        const fondoMenu = document.getElementById("layoutMenuBackdrop");
        const pantallaMovil = matchMedia("(max-width: 991.98px)");
        function mostrarMenu(abierto, devolverFoco = true) {
            botonMenu.setAttribute("aria-expanded", String(abierto));
            contenedor.classList.toggle("menu-abierto", abierto);
            contenedor.querySelector(".main").inert = abierto;
            if (abierto) cerrarMenu.focus();
            else if (devolverFoco) botonMenu.focus();
        }
        botonMenu.addEventListener("click", () => mostrarMenu(botonMenu.getAttribute("aria-expanded") === "false"));
        cerrarMenu.addEventListener("click", () => mostrarMenu(false));
        fondoMenu.addEventListener("click", () => mostrarMenu(false));
        pantallaMovil.addEventListener("change", (evento) => {
            if (!evento.matches && botonMenu.getAttribute("aria-expanded") === "true") mostrarMenu(false, false);
        });
        contenedor.addEventListener("keydown", (evento) => {
            if (botonMenu.getAttribute("aria-expanded") !== "true") return;
            if (evento.key === "Escape") {
                evento.preventDefault();
                mostrarMenu(false);
            } else if (evento.key === "Tab") {
                const enlaces = menu.querySelectorAll("a");
                const ultimo = enlaces[enlaces.length - 1];
                if (evento.shiftKey && evento.target === cerrarMenu) {
                    evento.preventDefault();
                    ultimo.focus();
                } else if (!evento.shiftKey && evento.target === ultimo) {
                    evento.preventDefault();
                    cerrarMenu.focus();
                }
            }
        });

        // Conectar logout
        document.getElementById("layoutBtnLogout").addEventListener("click", () => {
            if (confirm("¿Cerrar sesión?")) Auth.logout();
        });

        // Si la página quiere ejecutarse después de montar el layout
        if (typeof window.onLayoutReady === "function") {
            window.onLayoutReady();
        }
    },

    _esc(texto) {
        if (texto === null || texto === undefined) return "";
        const div = document.createElement("div");
        div.textContent = String(texto);
        return div.innerHTML;
    }
};

window.Layout = Layout;
