const Modulos = {
    usuario: Api.getUsuario(),
    pacienteId: Number(new URLSearchParams(location.search).get("pacienteId")) || null,

    tieneRol(...roles) {
        return roles.includes(this.usuario?.rol);
    },

    campo(id) {
        return document.getElementById(id);
    },

    llenar(select, items, etiqueta, inicial) {
        select.replaceChildren(new Option(inicial, ""), ...items.map((item) => new Option(etiqueta(item), item.id)));
    },

    fecha(valor) {
        return valor ? new Intl.DateTimeFormat("es-SV").format(new Date(valor)) : "—";
    },

    expediente(pacientes, filtro) {
        const paciente = pacientes.find((item) => item.id === this.pacienteId);
        if (!paciente) return;
        filtro.value = paciente.id;
        filtro.selectedOptions[0].defaultSelected = true;
        this.campo("cabeceraExpediente").hidden = false;
        this.campo("contextoPaciente").textContent = `${paciente.nombres} ${paciente.apellidos}`;
        const volver = this.campo("volverExpediente");
        volver.href = "historia-medica.html?pacienteId=" + paciente.id;
        volver.hidden = false;
    },

    editor(id, guardar) {
        const dialogo = this.campo(id);
        const form = dialogo.querySelector("form");
        const cancelar = form.querySelector("[data-cerrar]");
        cancelar.addEventListener("click", () => dialogo.close());
        dialogo.addEventListener("cancel", (evento) => {
            if (cancelar.disabled) evento.preventDefault();
        });
        this.formulario(form, async () => {
            cancelar.disabled = true;
            try {
                await guardar(form.elements);
                dialogo.close();
            } finally {
                cancelar.disabled = false;
            }
        });
        return { dialogo, form, campos: form.elements };
    },

    async consultas(select, pacienteId, consultaId = "") {
        const solicitud = String(Number(select.dataset.solicitud || 0) + 1);
        select.dataset.solicitud = solicitud;
        this.llenar(select, [], () => "", "Sin consulta");
        select.disabled = true;
        try {
            const items = pacienteId ? await Api.get("/consultas/paciente/" + pacienteId) : [];
            if (select.dataset.solicitud !== solicitud) return;
            this.llenar(select, items, (item) => `${this.fecha(item.fecha)} · ${item.motivoConsulta}`, "Sin consulta");
            select.value = consultaId;
            select.disabled = false;
        } catch (error) {
            if (select.dataset.solicitud === solicitud) throw error;
        }
    },

    detalle(destino, valores) {
        destino.replaceChildren();
        for (const [etiqueta, valor] of valores) {
            const titulo = document.createElement("dt");
            const dato = document.createElement("dd");
            titulo.textContent = etiqueta;
            dato.textContent = valor ?? "—";
            destino.append(titulo, dato);
        }
    },

    boton(texto, accion, estilo = "outline-primary", icono = null) {
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "btn btn-sm btn-" + estilo;
        if (icono) {
            const simbolo = document.createElement("i");
            simbolo.className = "bi bi-" + icono;
            simbolo.setAttribute("aria-hidden", "true");
            boton.title = texto;
            boton.setAttribute("aria-label", texto);
            boton.append(simbolo);
        } else {
            boton.textContent = texto;
        }
        boton.addEventListener("click", () => Modulos.ejecutar(boton, accion));
        return boton;
    },

    tabla(destino, titulos, filas) {
        const tabla = document.createElement("table");
        tabla.className = "table table-hover align-middle mb-0";
        const cabecera = tabla.createTHead();
        cabecera.className = "table-light";
        const encabezado = cabecera.insertRow();
        for (const titulo of titulos) {
            const th = document.createElement("th");
            th.scope = "col";
            th.textContent = titulo;
            if (titulo === "Acciones") th.classList.add("text-end");
            encabezado.append(th);
        }
        const cuerpo = tabla.createTBody();
        for (const fila of filas) {
            const tr = cuerpo.insertRow();
            for (const valor of fila) {
                const td = tr.insertCell();
                if (valor instanceof Node) td.append(valor);
                else td.textContent = valor ?? "—";
            }
        }
        if (!filas.length) {
            const td = cuerpo.insertRow().insertCell();
            td.colSpan = titulos.length;
            td.className = "text-center text-muted py-4";
            td.textContent = "Sin resultados.";
        }
        destino.replaceChildren(tabla);
    },

    acciones(...botones) {
        const grupo = document.createElement("div");
        grupo.className = "d-flex justify-content-end gap-1";
        grupo.append(...botones);
        return grupo;
    },

    insignia(texto, estilo) {
        const etiqueta = document.createElement("span");
        etiqueta.className = "badge text-bg-" + estilo;
        etiqueta.textContent = texto;
        return etiqueta;
    },

    async ejecutar(control, accion) {
        control.disabled = true;
        try {
            await accion();
        } catch (error) {
            Toast.error(error.message);
        } finally {
            control.disabled = false;
        }
    },

    formulario(form, accion) {
        form.addEventListener("submit", (evento) => {
            evento.preventDefault();
            const boton = evento.submitter || form.querySelector('[type="submit"]');
            if (!boton.disabled) this.ejecutar(boton, () => accion(form));
        });
    },

    listado({ ruta, filtros, mostrar, alternativa }) {
        const salida = this.campo("resultado");
        const info = this.campo("paginacionModulo");
        const total = this.campo("totalModulo");
        let vigente = 0;
        let datosFiltro;

        async function cargar(pagina = 1) {
            const consulta = ++vigente;
            salida.textContent = "Cargando…";
            salida.classList.add("text-center", "text-muted", "py-4");
            info.hidden = total.hidden = true;
            const params = new URLSearchParams(datosFiltro);
            params.set("pagina", pagina);
            try {
                const especial = alternativa?.(params);
                const datos = await Api.get(especial || ruta + "?" + params);
                if (consulta !== vigente) return;
                const items = especial ? datos : datos.items;
                if (!items.length && pagina > 1) return cargar(pagina - 1);
                mostrar(items);
                salida.classList.remove("text-center", "text-muted", "py-4");
                const cantidad = especial ? items.length : datos.total;
                total.textContent = cantidad;
                total.hidden = false;
                const etiqueta = document.createElement("span");
                etiqueta.className = "text-muted small";
                const inicio = especial ? 1 : (datos.pagina - 1) * datos.tamano + 1;
                etiqueta.textContent = cantidad
                    ? `Mostrando ${inicio}–${inicio + items.length - 1} de ${cantidad}`
                    : "Sin resultados";
                const botones = [];
                if (!especial && datos.pagina > 1) botones.push(Modulos.boton("Anterior", () => cargar(pagina - 1), "outline-secondary"));
                if (!especial && datos.pagina < datos.totalPaginas) botones.push(Modulos.boton("Siguiente", () => cargar(pagina + 1), "outline-secondary"));
                info.replaceChildren(etiqueta, Modulos.acciones(...botones));
                info.hidden = false;
            } catch (error) {
                if (consulta === vigente) salida.textContent = error.message;
            }
        }

        function aplicar() {
            datosFiltro = [...new FormData(filtros)].filter(([, valor]) => valor !== "");
            return cargar();
        }
        filtros.addEventListener("submit", (evento) => {
            evento.preventDefault();
            aplicar();
        });
        filtros.addEventListener("reset", () => setTimeout(aplicar, 0));
        return aplicar;
    }
};
