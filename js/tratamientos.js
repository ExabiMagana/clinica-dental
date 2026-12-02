window.onLayoutReady = async () => {
    if (!Auth.estaLogueado()) return;
    const ui = Modulos;
    const filtros = ui.campo("filtros");
    const salida = ui.campo("resultado");
    const ruta = "/tratamientos";
    const puedeEditar = ui.tieneRol("Administrador", "Odontologo");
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
        ui.expediente(pacientes, filtros.elements.pacienteId);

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
            const body = {
                consultaId: Number(campos.consultaId.value) || null,
                tipoTratamientoId: Number(campos.tipoTratamientoId.value),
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
        ui.llenar(editor.campos.tipoTratamientoId, tipos, nombre, "Seleccionar tipo");
        ui.llenar(estado.campos.estadoTratamientoId, estados, nombre, "Seleccionar estado");
        editor.campos.pacienteId.addEventListener("change", () => {
            ui.consultas(editor.campos.consultaId, editor.campos.pacienteId.value).catch((error) => Toast.error(error.message));
        });

        async function abrirEditor(id) {
            const registro = id ? await Api.get(ruta + "/" + id) : {};
            if (editor.dialogo.open) return;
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
            if (!puedeEditar) {
                for (const campo of editor.form.querySelectorAll("input, select, textarea")) campo.disabled = true;
                editor.form.querySelector('[type="submit"]').hidden = true;
            }
            editor.dialogo.showModal();
            try {
                await ui.consultas(campos.consultaId, paciente, registro.consultaId ?? "");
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
        }
        await recargar();
    } catch (error) {
        salida.textContent = error.message;
    }
};
