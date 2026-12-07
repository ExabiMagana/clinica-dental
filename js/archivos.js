window.onLayoutReady = async () => {
    if (!Auth.estaLogueado()) return;
    const ui = Modulos;
    const filtros = ui.campo("filtros");
    const salida = ui.campo("resultado");
    const ruta = "/archivos";
    const puedeEliminar = ui.tieneRol("Administrador", "Odontologo");
    const detalle = ui.campo("detalleArchivo");
    try {
        const pacientes = await Api.listarPacientes();
        const nombre = (item) => item.nombres + " " + item.apellidos;
        ui.llenar(filtros.elements.pacienteId, pacientes, nombre, "Todos");
        ui.expediente(pacientes, filtros.elements.pacienteId, "archivos");
        const recargar = ui.listado({
            ruta, filtros,
            alternativa: (params) => params.has("pacienteId") && params.size === 2
                ? ruta + "/paciente/" + params.get("pacienteId") : null,
            mostrar(items) {
                ui.tabla(salida, ["Archivo", "Paciente", "Subido", "Tamaño", "Acciones"], items.map((item) => [
                    item.nombreOriginal, item.pacienteNombre, ui.fecha(item.fechaSubida), item.tamanoLegible,
                    ui.acciones(
                        ui.boton("Ver detalle", () => mostrarDetalle(item.id), "outline-secondary", "eye"),
                        ui.boton("Descargar", () => descargar(item), "outline-primary", "download"),
                        ...(puedeEliminar ? [ui.boton("Eliminar", () => eliminar(item), "outline-danger", "trash")] : [])
                    )
                ]));
            }
        });

        async function mostrarDetalle(id) {
            const archivo = await Api.get(ruta + "/" + id);
            ui.detalle(detalle.querySelector("dl"), [
                ["Nombre", archivo.nombreOriginal], ["Paciente", archivo.pacienteNombre],
                ["Consulta", archivo.consultaFecha ? ui.fecha(archivo.consultaFecha) : null],
                ["Descripción", archivo.descripcion], ["Tipo", archivo.tipoMime],
                ["Tamaño", archivo.tamanoLegible], ["Subido por", archivo.usuarioSubidaNombre],
                ["Fecha", ui.fecha(archivo.fechaSubida)]
            ]);
            detalle.showModal();
        }

        async function descargar(item) {
            const contenido = await Api.get(ruta + "/" + item.id + "/descargar", { blob: true });
            const url = URL.createObjectURL(contenido);
            const enlace = document.createElement("a");
            enlace.href = url;
            enlace.download = item.nombreOriginal;
            document.body.append(enlace);
            enlace.click();
            enlace.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }

        async function eliminar(item) {
            if (!confirm(`¿Eliminar el archivo «${item.nombreOriginal}»?`)) return;
            await Api.delete(ruta + "/" + item.id);
            Toast.exito("Archivo eliminado.");
            await recargar();
        }

        const editor = ui.editor("editor", async (campos) => {
            if (campos.consultaId.disabled) throw new Error("Espera a que se carguen las consultas.");
            const archivo = campos.archivo.files[0];
            if (!archivo?.size || archivo.size > 20 * 1024 * 1024) {
                throw new Error("Selecciona un archivo de entre 1 byte y 20 MB.");
            }
            const datos = new FormData();
            datos.append("archivo", archivo);
            if (campos.consultaId.value) datos.append("consultaId", campos.consultaId.value);
            if (campos.descripcion.value.trim()) datos.append("descripcion", campos.descripcion.value.trim());
            await Api.post(ruta + "/" + campos.pacienteId.value, datos);
            Toast.exito("Archivo subido.");
            await recargar();
        });
        ui.llenar(editor.campos.pacienteId, pacientes.filter((item) => item.activo), nombre, "Seleccionar paciente");
        editor.campos.pacienteId.addEventListener("change", () => {
            ui.consultas(editor.campos.consultaId, editor.campos.pacienteId.value).catch((error) => Toast.error(error.message));
        });
        if (ui.tieneRol("Administrador", "Odontologo", "Asistente")) {
            ui.campo("nuevoGrupo").hidden = false;
            const nuevo = ui.campo("nuevo");
            nuevo.addEventListener("click", () => ui.ejecutar(nuevo, async () => {
                editor.form.reset();
                editor.campos.pacienteId.value = filtros.elements.pacienteId.value;
                await ui.consultas(editor.campos.consultaId, editor.campos.pacienteId.value);
                editor.dialogo.showModal();
            }));
        }
        await recargar();
    } catch (error) {
        salida.textContent = error.message;
    }
};
