window.onLayoutReady = async () => {
    if (!Auth.estaLogueado()) return;
    const ui = Modulos;
    const filtros = ui.campo("filtros");
    const salida = ui.campo("resultado");
    const ruta = "/tratamientos";
    const puedeEditar = ui.tieneRol("Administrador", "Odontologo");
    const parametros = new URLSearchParams(location.search);
    const consultaOrigen = Number(parametros.get("consultaId"));
    let idEdicion;
    let idEstado;
    try {
        const [pacientes, tipos, estados] = await Promise.all([
            Api.listarPacientes(), Api.get(ruta + "/tipos"), Api.get(ruta + "/estados")
        ]);
        const nombre = (item) => item.nombre;
        const nombrePaciente = (item) => item.nombres + " " + item.apellidos;
        ui.llenar(filtros.elements.pacienteId, pacientes, nombrePaciente, "Todos");
        ui.llenar(filtros.elements.tipoTratamientoId, tipos, nombre, "Todos");
        ui.llenar(filtros.elements.estadoTratamientoId, estados, nombre, "Todos");
        ui.expediente(pacientes, filtros.elements.pacienteId, "tratamientos");

        const recargar = ui.listado({
            ruta, filtros,
            alternativa(params) {
                if (params.has("pendientes")) return ruta + "/pendientes";
                if (params.has("pacienteId") && params.size === 2) {
                    return ruta + "/paciente/" + params.get("pacienteId");
                }
            },
            mostrar(items) {
                ui.tabla(salida, ["Paciente", "Tipo", "Diente", "Inicio", "Estado", "Costo", "Acciones"], items.map((item) => [
                    item.pacienteNombre, item.tipoTratamientoNombre, item.numeroDiente,
                    ui.fecha(item.fechaInicio),
                    ui.insignia(item.estadoTratamientoNombre === "EnProceso" ? "En proceso" : item.estadoTratamientoNombre,
                        ({ Pendiente: "warning", EnProceso: "info", Completado: "success", Cancelado: "danger" })[item.estadoTratamientoNombre] ?? "secondary"),
                    item.costo,
                    ui.acciones(
                        ui.boton(puedeEditar ? "Editar tratamiento" : "Ver tratamiento", () => abrirEditor(item.id),
                            puedeEditar ? "outline-primary" : "outline-secondary", puedeEditar ? "pencil" : "eye"),
                        ...(puedeEditar ? [ui.boton("Cambiar estado", () => abrirEstado(item.id), "outline-secondary", "arrow-repeat")] : [])
                    )
                ]));
            }
        });
        function deshabilitarFiltros(deshabilitar) {
            for (const campo of [filtros.elements.pacienteId, filtros.elements.tipoTratamientoId,
                filtros.elements.estadoTratamientoId, filtros.elements.busqueda]) campo.disabled = deshabilitar;
        }
        filtros.elements.pendientes.addEventListener("change", ({ target }) => deshabilitarFiltros(target.checked));
        filtros.addEventListener("reset", () => deshabilitarFiltros(false));

        const editor = ui.editor("editor", async (campos) => {
            if (campos.consultaId.disabled) throw new Error("Espera a que se carguen las consultas.");
            let tipoTratamientoId = Number(campos.tipoTratamientoId.value);
            if (campos.tipoTratamientoId.value === "otros") {
                const nombreOtro = campos.otroTipo.value.trim();
                if (!nombreOtro) throw new Error("Especifica el nombre del tratamiento.");
                const tipo = await Api.post(ruta + "/tipos", { nombre: nombreOtro });
                tipoTratamientoId = tipo.id;
                if (!tipos.some((item) => item.id === tipo.id)) tipos.push(tipo);
                llenarTipos();
                campos.tipoTratamientoId.value = tipo.id;
                mostrarOtroTipo();
            }
            const body = {
                consultaId: Number(campos.consultaId.value) || null,
                tipoTratamientoId,
                numeroDiente: campos.numeroDiente.value || null,
                fechaInicio: campos.fechaInicio.value,
                fechaEstimadaFin: campos.fechaEstimadaFin.value || null,
                costo: campos.costo.value === "" ? null : Number(campos.costo.value),
                descripcion: campos.descripcion.value.trim() || null,
                observaciones: campos.observaciones.value.trim() || null
            };
            if (idEdicion) await Api.put(ruta + "/" + idEdicion, body);
            else await Api.post(ruta, { ...body, pacienteId: Number(campos.pacienteId.value) });
            Toast.exito("Tratamiento guardado.");
            await recargar();
        });
        const estado = ui.editor("editorEstado", async (campos) => {
            await Api.patch(ruta + "/" + idEstado + "/estado", {
                estadoTratamientoId: Number(campos.estadoTratamientoId.value),
                observaciones: campos.observaciones.value.trim() || null
            });
            Toast.exito("Estado actualizado.");
            await recargar();
        });
        ui.llenar(editor.campos.pacienteId, pacientes, nombrePaciente, "Seleccionar paciente");
        function llenarTipos() {
            const filtro = filtros.elements.tipoTratamientoId;
            const seleccionado = filtro.value;
            ui.llenar(filtro, tipos, nombre, "Todos");
            filtro.value = seleccionado;
            ui.llenar(editor.campos.tipoTratamientoId, tipos, nombre, "Seleccionar tipo");
            if (puedeEditar) editor.campos.tipoTratamientoId.add(new Option("Otros…", "otros"));
        }
        function mostrarOtroTipo() {
            const otro = editor.campos.tipoTratamientoId.value === "otros";
            ui.campo("campoOtroTratamiento").hidden = !otro;
            editor.campos.otroTipo.required = otro;
        }
        function actualizarEnlaces() {
            const pacienteId = editor.campos.pacienteId.value;
            const consultaId = editor.campos.consultaId.value;
            const destino = ui.campo("enlacesTratamiento");
            destino.replaceChildren();
            if (!pacienteId) return;
            destino.append(FichaClinica.enlace("odontograma", "Odontograma", { pacienteId, ...(consultaId ? { consultaId } : {}) }));
            if (consultaId) destino.append(FichaClinica.enlace("consultas", "Abrir consulta", { pacienteId, consultaId }));
        }
        llenarTipos();
        editor.campos.tipoTratamientoId.addEventListener("change", mostrarOtroTipo);
        editor.campos.consultaId.addEventListener("change", actualizarEnlaces);
        ui.llenar(estado.campos.estadoTratamientoId, estados, nombre, "Seleccionar estado");
        editor.campos.pacienteId.addEventListener("change", () => {
            ui.consultas(editor.campos.consultaId, editor.campos.pacienteId.value).then(actualizarEnlaces).catch((error) => Toast.error(error.message));
        });

        async function abrirEditor(id) {
            const registro = id ? await Api.get(ruta + "/" + id) : {};
            if (editor.dialogo.open) return;
            ui.campo("editorTitulo").textContent = id ? (puedeEditar ? "Editar tratamiento" : "Detalle del tratamiento") : "Nuevo tratamiento";
            editor.form.reset();
            const campos = editor.campos;
            ui.llenar(campos.pacienteId, id ? pacientes : pacientes.filter((item) => item.activo), nombrePaciente, "Seleccionar paciente");
            campos.pacienteId.value = registro.pacienteId ?? filtros.elements.pacienteId.value;
            const paciente = campos.pacienteId.value;
            idEdicion = id;
            for (const clave of ["tipoTratamientoId", "numeroDiente", "costo", "descripcion", "observaciones"]) {
                campos[clave].value = registro[clave] ?? "";
            }
            campos.fechaInicio.value = registro.fechaInicio?.slice(0, 10) ?? new Date().toLocaleDateString("sv-SE");
            campos.fechaEstimadaFin.value = registro.fechaEstimadaFin?.slice(0, 10) ?? "";
            campos.pacienteId.disabled = Boolean(id);
            mostrarOtroTipo();
            actualizarEnlaces();
            if (!puedeEditar) {
                for (const campo of editor.form.querySelectorAll("input, select, textarea")) campo.disabled = true;
                editor.form.querySelector('[type="submit"]').hidden = true;
                ui.campo("ayudaTratTipo").hidden = true;
                editor.form.querySelector("[data-cerrar]").textContent = "Cerrar";
            }
            editor.dialogo.showModal();
            try {
                const preseleccion = !id && paciente === String(ui.pacienteId) && consultaOrigen > 0 ? consultaOrigen : "";
                await ui.consultas(campos.consultaId, paciente, registro.consultaId ?? preseleccion);
                actualizarEnlaces();
            } finally {
                if (!puedeEditar) campos.consultaId.disabled = true;
            }
        }

        async function abrirEstado(id) {
            const registro = await Api.get(ruta + "/" + id);
            if (estado.dialogo.open) return;
            idEstado = id;
            estado.form.reset();
            estado.campos.estadoTratamientoId.value = registro.estadoTratamientoId;
            estado.dialogo.showModal();
        }

        if (puedeEditar) {
            ui.campo("nuevoGrupo").hidden = false;
            const nuevo = ui.campo("nuevo");
            nuevo.addEventListener("click", () => ui.ejecutar(nuevo, () => abrirEditor()));
            if (parametros.get("nuevo") === "1" && filtros.elements.pacienteId.value) {
                await ui.ejecutar(nuevo, () => abrirEditor());
            }
        }
        await recargar();
    } catch (error) {
        salida.textContent = error.message;
    }
};
