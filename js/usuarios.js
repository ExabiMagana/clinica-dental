window.onLayoutReady = async () => {
    if (!Auth.estaLogueado()) return;
    const ui = Modulos;
    const salida = ui.campo("resultado");
    if (!ui.tieneRol("Administrador")) {
        ui.campo("filtros").hidden = true;
        salida.textContent = "La administración de usuarios requiere una cuenta de administrador.";
        return;
    }
    const ruta = "/usuarios";
    const filtros = ui.campo("filtros");
    let idEdicion;
    let idPassword;
    try {
        const roles = await Api.get(ruta + "/roles");
        ui.llenar(filtros.elements.rolId, roles, (rol) => rol.nombre, "Todos");
        const recargar = ui.listado({
            ruta, filtros,
            mostrar(items) {
                ui.tabla(salida, ["Usuario", "Nombre", "Correo", "Rol", "Estado", "Acciones"], items.map((item) => [
                    item.nombreUsuario, item.nombreCompleto, item.email, item.rolNombre,
                    ui.insignia(item.activo ? "Activo" : "Inactivo", item.activo ? "success" : "secondary"),
                    ui.acciones(
                        ui.boton("Editar usuario", () => abrirEditor(item.id), "outline-primary", "pencil"),
                        ui.boton("Restablecer contraseña", () => {
                            idPassword = item.id;
                            password.form.reset();
                            ui.campo("editorPasswordTitulo").textContent = "Restablecer contraseña · " + item.nombreUsuario;
                            password.dialogo.showModal();
                        }, "outline-secondary", "key")
                    )
                ]));
            }
        });
        const editor = ui.editor("editor", async (campos) => {
            const body = {
                nombreCompleto: campos.nombreCompleto.value.trim(),
                email: campos.email.value.trim(),
                rolId: Number(campos.rolId.value)
            };
            if (idEdicion) await Api.put(ruta + "/" + idEdicion, { ...body, activo: campos.activo.checked });
            else await Api.post(ruta, { ...body, nombreUsuario: campos.nombreUsuario.value.trim(), password: campos.password.value });
            Toast.exito("Usuario guardado.");
            await recargar();
        });
        const password = ui.editor("editorPassword", async (campos) => {
            await Api.patch(ruta + "/" + idPassword + "/cambiar-password", { passwordNueva: campos.passwordNueva.value });
            password.form.reset();
            Toast.exito("Contraseña actualizada.");
        });
        ui.llenar(editor.campos.rolId, roles, (rol) => rol.nombre, "Seleccionar rol");

        async function abrirEditor(id) {
            const usuario = id ? await Api.get(ruta + "/" + id) : {};
            if (editor.dialogo.open) return;
            idEdicion = id;
            editor.form.reset();
            const campos = editor.campos;
            for (const clave of ["nombreUsuario", "nombreCompleto", "email", "rolId"]) campos[clave].value = usuario[clave] ?? "";
            campos.activo.checked = usuario.activo ?? true;
            campos.activo.closest("label").hidden = !id;
            campos.nombreUsuario.readOnly = Boolean(id);
            campos.password.closest("label").hidden = Boolean(id);
            campos.password.disabled = Boolean(id);
            ui.campo("editorTitulo").textContent = id ? "Editar usuario" : "Nuevo usuario";
            editor.dialogo.showModal();
        }

        ui.campo("nuevoGrupo").hidden = false;
        const nuevo = ui.campo("nuevo");
        nuevo.addEventListener("click", () => ui.ejecutar(nuevo, () => abrirEditor()));
        await recargar();
    } catch (error) {
        salida.textContent = error.message;
    }
};
