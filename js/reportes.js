window.onLayoutReady = () => {
    if (!Auth.estaLogueado()) return;

    const ui = Modulos;
    const form = ui.campo("filtros");
    const navegacion = ui.campo("pestanasReportes");
    const salida = ui.campo("resultado");
    const buscar = form.querySelector('[type="submit"]');
    const limpiar = form.querySelector('[type="reset"]');
    const imprimir = ui.campo("imprimirReporte");
    const exportar = ui.campo("exportarReporte");
    const admin = ui.tieneRol("Administrador");
    ui.campo("alcanceReporte").hidden = !ui.tieneRol("Odontologo");
    const mensual = GraficosReportes.mensual;
    const grupos = [
        { id: "citas", titulo: "Citas", reportes: [
            ["Citas por período", "citas-por-periodo", "periodo", (datos) => [
                { titulo: "Citas por mes", columnas: ["Mes", "Citas"], filas: mensual(datos), grafico: true, mensual: true },
                { titulo: "Citas por estado", columnas: ["Estado", "Citas"], filas: datos.porEstado.map(({ estado, total }) => [estado, total]), grafico: true }
            ]]
        ]},
        { id: "consultas", titulo: "Consultas", reportes: [
            ["Consultas por período", "consultas-por-periodo", "periodo", (datos) => [
                { titulo: "Consultas por mes", columnas: ["Mes", "Consultas"], filas: mensual(datos), grafico: true, mensual: true }
            ]]
        ]},
        { id: "pacientes", titulo: "Pacientes", reportes: [
            ["Pacientes nuevos por mes", "pacientes-nuevos-por-mes", "anio", (datos) => [
                { titulo: "Altas por mes", columnas: ["Mes", "Pacientes nuevos"], filas: mensual(datos), grafico: true, mensual: true }
            ]]
        ]},
        { id: "odontologos", titulo: "Actividad de odontólogos", reportes: [
            ["Actividad de odontólogos", "actividad-odontologos", "periodo", (datos) => [
                {
                    titulo: "Actividad por odontólogo",
                    columnas: ["Odontólogo", "Citas atendidas", "Canceladas", "Inasistencias", "Consultas", "Tratamientos iniciados"],
                    filas: datos.odontologos.map((item) => [
                        item.nombre, item.citasAtendidas, item.citasCanceladas,
                        item.citasNoAsistio, item.consultasRealizadas, item.tratamientosIniciados
                    ])
                }
            ]]
        ]}
    ];
    if (ui.tieneRol("Administrador", "Odontologo")) {
        grupos.push({ id: "tratamientos", titulo: "Tratamientos", reportes: [
            ["Tratamientos por estado", "tratamientos-por-estado", null, (datos) => [
                {
                    titulo: "Distribución por estado",
                    columnas: ["Estado", "Tratamientos", "Porcentaje"],
                    filas: datos.estados.map(({ estado, total, porcentaje }) => [estado, total, porcentaje + " %"]),
                    grafico: true
                }
            ]],
            ["Tratamientos por tipo", "tratamientos-por-tipo", "periodo", (datos) => [
                { titulo: "Tipos de tratamiento", columnas: ["Tipo", "Tratamientos"], filas: datos.tipos.map(({ tipo, total }) => [tipo, total]), grafico: true }
            ]]
        ]});
    }

    form.elements.anio.defaultValue = new Date().getFullYear();
    let filtros = leerFiltros();
    let activo = grupos.find(({ id }) => "#" + id === location.hash) ?? grupos[0];
    let lote = 0;

    function leerFiltros() {
        const valores = new FormData(form);
        const periodo = new URLSearchParams();
        for (const campo of ["desde", "hasta"]) {
            const valor = valores.get(campo);
            if (valor) periodo.set(campo, valor);
        }
        return { periodo, anio: new URLSearchParams({ anio: valores.get("anio") }) };
    }

    function habilitarAcciones() {
        imprimir.disabled = exportar.disabled = !admin || !activo.resultados?.some((reporte) => reporte.bloques);
    }

    function render(reporte) {
        const tarjeta = document.createElement("section");
        tarjeta.className = "card border-0 shadow-sm mb-3";
        const encabezado = document.createElement("h2");
        encabezado.className = "card-header bg-white d-flex align-items-center gap-2 fs-6 fw-normal mb-0";
        encabezado.textContent = reporte.titulo;
        if (reporte.total != null) encabezado.append(ui.insignia(reporte.total, "secondary"));
        tarjeta.append(encabezado);
        if (reporte.error) {
            const mensaje = document.createElement("p");
            mensaje.className = "text-danger mb-0 p-3";
            mensaje.textContent = reporte.error;
            tarjeta.append(mensaje);
            return tarjeta;
        }
        if (reporte.rango) {
            const rango = document.createElement("p");
            rango.className = "text-muted small px-3 pt-2 mb-0";
            rango.textContent = reporte.rango;
            tarjeta.append(rango);
        }
        for (const bloque of reporte.bloques) {
            const cuerpo = document.createElement("div");
            cuerpo.className = "card-body";
            const titulo = document.createElement("h3");
            titulo.className = "h6";
            titulo.textContent = bloque.titulo;
            cuerpo.append(titulo);
            const detalle = document.createElement("div");
            detalle.className = "row g-3 align-items-start";
            if (bloque.grafico && bloque.filas.some(([, valor]) => valor > 0)) {
                const grafico = document.createElement("div");
                grafico.className = "col-lg-5";
                const recortar = bloque.mensual && bloque.filas.length > 12;
                if (recortar) {
                    const nota = document.createElement("p");
                    nota.className = "small text-muted mb-2";
                    nota.textContent = "Gráfico de los últimos 12 meses con registros.";
                    grafico.append(nota);
                }
                grafico.append(GraficosReportes.barras(recortar ? bloque.filas.slice(-12) : bloque.filas));
                detalle.append(grafico);
            }
            const columna = document.createElement("div");
            columna.className = detalle.children.length ? "col-lg-7" : "col-12";
            const tabla = document.createElement("div");
            tabla.className = "table-responsive";
            ui.tabla(tabla, bloque.columnas, bloque.filas);
            columna.append(tabla);
            detalle.append(columna);
            cuerpo.append(detalle);
            tarjeta.append(cuerpo);
        }
        return tarjeta;
    }

    async function cargar(grupo) {
        if (grupo.resultados || grupo.pendiente === lote) return;
        const solicitud = lote;
        grupo.pendiente = solicitud;
        grupo.panel.textContent = "Cargando reportes…";
        const resultados = await Promise.all(grupo.reportes.map(async ([titulo, ruta, tipo, bloques]) => {
            try {
                const parametros = tipo ? filtros[tipo].toString() : "";
                const datos = await Api.get("/reportes/" + ruta + (parametros ? "?" + parametros : ""));
                const rango = datos.desde && datos.hasta
                    ? ui.fecha(datos.desde) + " – " + ui.fecha(datos.hasta)
                    : datos.anio ? "Año " + datos.anio : "";
                return { titulo, rango, total: datos.total, bloques: bloques(datos) };
            } catch (error) {
                return { titulo, error: error.message };
            }
        }));
        if (solicitud !== lote) return;
        grupo.pendiente = null;
        grupo.resultados = resultados;
        grupo.panel.replaceChildren(...resultados.map(render));
        habilitarAcciones();
    }

    for (const grupo of grupos) {
        const tab = document.createElement("button");
        tab.type = "button";
        tab.className = "nav-link" + (grupo === activo ? " active" : "");
        tab.id = "tab-" + grupo.id;
        tab.textContent = grupo.titulo;
        tab.dataset.bsToggle = "tab";
        tab.dataset.bsTarget = "#reporte-" + grupo.id;
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-controls", "reporte-" + grupo.id);
        tab.setAttribute("aria-selected", String(grupo === activo));
        if (grupo !== activo) tab.tabIndex = -1;

        const panel = document.createElement("div");
        panel.className = "tab-pane" + (grupo === activo ? " active show" : "");
        panel.id = "reporte-" + grupo.id;
        panel.setAttribute("role", "tabpanel");
        panel.setAttribute("aria-labelledby", tab.id);
        panel.tabIndex = 0;
        grupo.panel = panel;
        tab.addEventListener("shown.bs.tab", () => {
            activo = grupo;
            history.replaceState(null, "", "#" + grupo.id);
            habilitarAcciones();
            cargar(grupo);
        });
        navegacion.append(tab);
        salida.append(panel);
        bootstrap.Tab.getOrCreateInstance(tab);
    }

    function celdaCSV(valor) {
        let texto = String(valor ?? "");
        if (typeof valor === "string" && /^(?:\s*[=+@-]|[\t\r\n])/.test(texto)) texto = "'" + texto;
        return '"' + texto.replaceAll('"', '""') + '"';
    }

    if (admin) {
        const acciones = ui.campo("accionesReportes");
        acciones.hidden = false;
        acciones.classList.add("d-flex");
        imprimir.addEventListener("click", async () => {
            if (imprimir.disabled) return;
            const logo = document.querySelector(".membrete-reporte img");
            if (!logo.complete) {
                await new Promise((resolver) => {
                    logo.addEventListener("load", resolver, { once: true });
                    logo.addEventListener("error", resolver, { once: true });
                });
            }
            ui.campo("tituloReporteImpreso").textContent = activo.titulo;
            ui.campo("fechaReporteImpreso").textContent = "Generado el " + ui.fecha(new Date());
            window.print();
        });
        exportar.addEventListener("click", () => {
            if (exportar.disabled) return;
            const filas = [];
            for (const reporte of activo.resultados) {
                if (!reporte.bloques) continue;
                for (const bloque of reporte.bloques) {
                    filas.push([reporte.titulo, reporte.rango, bloque.titulo], bloque.columnas, ...bloque.filas, []);
                }
            }
            const contenido = filas.map((fila) => fila.map(celdaCSV).join(",")).join("\r\n");
            const url = URL.createObjectURL(new Blob(["\uFEFF", contenido], { type: "text/csv;charset=utf-8" }));
            const enlace = document.createElement("a");
            enlace.href = url;
            enlace.download = "reporte-" + activo.id + ".csv";
            enlace.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        });
    }

    async function consultar() {
        const { desde, hasta } = form.elements;
        if (desde.value && hasta.value && desde.value > hasta.value) {
            throw new Error("La fecha inicial debe ser anterior o igual a la fecha final.");
        }
        filtros = leerFiltros();
        lote++;
        for (const grupo of grupos) grupo.resultados = null;
        habilitarAcciones();
        limpiar.disabled = true;
        try {
            await cargar(activo);
        } finally {
            limpiar.disabled = false;
        }
    }

    ui.formulario(form, consultar);
    form.addEventListener("reset", () => setTimeout(() => ui.ejecutar(buscar, consultar), 0));
    cargar(activo);
};
