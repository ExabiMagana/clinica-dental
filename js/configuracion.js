window.onLayoutReady = async () => {
    if (!Auth.estaLogueado()) return;
    const ui = Modulos;
    const perfil = ui.campo("miPerfil");
    try {
        const usuario = await Api.get("/usuarios/mi-perfil");
        ui.detalle(perfil, [
            ["Nombre", usuario.nombreCompleto], ["Usuario", usuario.nombreUsuario],
            ["Correo", usuario.email], ["Rol", usuario.rolNombre]
        ]);
        const form = ui.campo("formPassword");
        if (ui.tieneRol("Administrador")) {
            form.elements.passwordActual.closest("label").hidden = true;
            form.elements.passwordActual.disabled = true;
        }
        ui.formulario(form, async () => {
            await Api.patch("/usuarios/" + usuario.id + "/cambiar-password", Object.fromEntries(new FormData(form)));
            form.reset();
            Toast.exito("Contraseña actualizada.");
        });
        ui.campo("seguridad").hidden = false;
    } catch (error) {
        perfil.textContent = error.message;
    }
};
