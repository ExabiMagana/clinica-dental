(() => {
    const clinicos = ["Administrador", "Odontologo"];
    const pantallas = {
        login: ["Iniciar sesión", "Accede al sistema con tu cuenta de la clínica.", [
            ["Usuario y contraseña", "Escribe tus credenciales y pulsa Ingresar."],
            ["Mostrar contraseña", "Pulsa el icono del ojo para comprobar lo que escribiste. Vuelve a pulsarlo para ocultarlo."],
            ["Sesión expirada", "Si el sistema te pide iniciar sesión otra vez, vuelve a ingresar tus credenciales."]
        ]],
        dashboard: ["Dashboard", "Consulta de un vistazo la actividad de la clínica.", [
            ["Indicadores", "Revisa los pacientes activos, las citas de hoy, las consultas del mes y los tratamientos activos."],
            ["Resumen del mes", "Consulta los recuentos de altas, archivos y tratamientos por estado."],
            ["Gráficos", "Compara las citas de los últimos seis meses y las altas de pacientes del año. Ver reporte abre el detalle."]
        ]],
        pacientes: ["Pacientes", "Gestiona los datos de los pacientes y accede a sus expedientes.", [
            ["Filtros", "Busca por nombre, apellido o documento y filtra por estado o sexo. Pulsa Limpiar para restablecer los filtros."],
            ["Listado", "Pulsa Nuevo paciente para registrarlo. Usa las acciones de cada fila para editar sus datos, desactivarlo o reactivarlo."],
            ["Pacientes menores", "Completa el nombre y teléfono del responsable. Usa un documento distinto del DUI si necesitas registrar uno."],
            ["Expediente", "Pulsa el icono de carpeta para abrir la historia médica y acceder al odontograma, consultas, tratamientos y archivos."]
        ]],
        agenda: ["Agenda", "Organiza las citas de la clínica y consulta su estado.", [
            ["Calendario", "Usa Anterior, Hoy y Siguiente para navegar por semanas. Pulsa una celda libre para iniciar una cita en ese horario."],
            ["Lista y citas de hoy", "Cambia a Lista para ver las citas de hoy, filtrar el listado o pulsar Nueva cita."],
            ["Acciones de cita", "Abre una cita para revisar los datos y usa las acciones del listado para editarla o cambiar su estado."]
        ]],
        consultas: ["Consultas", "Revisa las atenciones y los datos registrados en cada consulta.", [
            ["Filtros", "Acota el listado por paciente, fechas, vínculo con una cita o texto de búsqueda."],
            ["Detalle y expediente", "Abre el detalle de una consulta desde la fila o usa el icono de carpeta para ver el expediente del paciente."],
            ["Acciones de la consulta", "En el detalle puedes imprimir la consulta guardada o abrir el odontograma y los tratamientos del paciente."],
            ["Nueva consulta", "Registra el motivo, diagnóstico y demás datos de la atención. Si corresponde, vincula una cita del paciente.", clinicos]
        ]],
        "historia-medica": ["Historia médica", "Revisa los antecedentes del paciente en su expediente.", [
            ["Enlaces del expediente", "Abre el odontograma, las consultas, los tratamientos o los archivos del mismo paciente."],
            ["Antecedentes y ficha", "Las casillas identifican antecedentes presentes. La historia médica narrativa y la ficha registran los detalles y exámenes."],
            ["Guardar cambios", "Completa los antecedentes o la ficha y pulsa Guardar cambios para registrarlos.", clinicos],
            ["Imprimir expediente", "Abre la vista de impresión con la ficha guardada y el odontograma vigente cuando esté disponible."]
        ]],
        odontograma: ["Odontograma", "Consulta el mapa dental y el historial de cambios del paciente.", [
            ["Mapa y detalle del diente", "Pulsa un diente para ver su imagen, estado y observación. En una pantalla estrecha puedes deslizar el mapa hacia los lados."],
            ["Versiones y comparación", "Elige dos versiones de la misma dentición para ver qué cambió en cada diente."],
            ["Dentición temporal", "Para un menor, elige Temporal (infantil) al preparar una nueva versión de 20 dientes.", clinicos],
            ["Marcar y guardar", "En la versión actual, elige una condición y pulsa el diente o la cara correspondiente. Guarda tus cambios como una nueva versión.", clinicos]
        ]],
        tratamientos: ["Tratamientos", "Consulta el plan de tratamiento y el avance de cada procedimiento.", [
            ["Filtros", "Busca por paciente, tipo, estado o descripción. Usa Solo pendientes globales para revisar los tratamientos abiertos."],
            ["Detalle", "Abre un tratamiento desde su fila para consultar el diente, las fechas, el costo y las observaciones."],
            ["Registro y seguimiento", "Pulsa Nuevo tratamiento para registrarlo. Elige Otros si necesitas añadir un tipo nuevo al catálogo.", clinicos]
        ]],
        archivos: ["Archivos", "Consulta y adjunta documentos al expediente del paciente.", [
            ["Filtros y listado", "Busca por paciente, nombre, descripción o extensión. Usa los iconos de la fila para ver el detalle o descargar el archivo."],
            ["Subir archivo", "Elige el paciente, agrega el archivo y, si corresponde, vincúlalo con una consulta."],
            ["Eliminar archivo", "Usa el icono de papelera en la fila si necesitas retirar un archivo del expediente.", clinicos]
        ]],
        reportes: ["Reportes", "Consulta los datos de la clínica agrupados por tipo de reporte.", [
            ["Filtros", "Indica un rango de fechas para los reportes por período o un año para las altas de pacientes. Pulsa Consultar para aplicar los filtros."],
            ["Pestañas", "Cambia entre Citas, Consultas, Pacientes y Actividad de odontólogos. Las tablas muestran los datos que respaldan los gráficos."],
            ["Tratamientos", "Revisa la distribución de los tratamientos por tipo y estado.", clinicos],
            ["Imprimir y exportar", "Puedes imprimir o descargar en CSV los resultados de la pestaña activa.", ["Administrador"]]
        ]],
        usuarios: ["Usuarios", "Administra las cuentas y los permisos del personal.", [
            ["Filtros", "Busca por usuario, nombre o correo y filtra por rol o estado."],
            ["Cuentas", "Pulsa Nuevo usuario para crear una cuenta. Desde la fila puedes cambiar sus datos, rol o estado."],
            ["Contraseña", "Usa el icono de llave para restablecer la contraseña de una cuenta."]
        ]],
        configuracion: ["Configuración", "Consulta tu perfil y actualiza tu contraseña.", [
            ["Mi perfil", "Revisa tu nombre, usuario, correo y rol."],
            ["Cambiar contraseña", "Completa los campos que solicita el formulario y guarda la contraseña nueva."]
        ]]
    };

    function prepararAyuda() {
        const boton = document.getElementById("btnAyudaPantalla");
        const pagina = location.pathname.split("/").pop().replace(/\.html$/i, "").toLowerCase();
        const contenido = pantallas[pagina];
        if (!boton || !contenido) return;

        const [titulo, resumen, secciones] = contenido;
        const rol = pagina === "login" ? null : Api.getUsuario()?.rol;
        const dialogo = document.createElement("dialog");
        dialogo.id = "ayudaPantalla";
        dialogo.className = "ayuda-dialogo border-0 rounded-3 shadow p-0";
        dialogo.setAttribute("aria-labelledby", "tituloAyudaPantalla");
        dialogo.innerHTML = `
            <div class="d-flex align-items-center justify-content-between gap-2 border-bottom p-3">
                <h2 class="h5 mb-0" id="tituloAyudaPantalla"></h2>
                <button type="button" class="btn-close" aria-label="Cerrar ayuda" autofocus></button>
            </div>
            <div class="p-3">
                <p></p>
                <dl class="mb-0"></dl>
            </div>
            <form method="dialog" class="d-flex justify-content-end border-top p-3">
                <button type="submit" class="btn btn-outline-secondary">Cerrar</button>
            </form>`;
        dialogo.querySelector("h2").textContent = "Ayuda · " + titulo;
        dialogo.querySelector("p").textContent = resumen;
        const lista = dialogo.querySelector("dl");
        for (const [nombre, texto, roles] of secciones) {
            if (roles && !roles.includes(rol)) continue;
            const termino = document.createElement("dt");
            const descripcion = document.createElement("dd");
            termino.textContent = nombre;
            descripcion.textContent = texto;
            lista.append(termino, descripcion);
        }

        document.body.append(dialogo);
        boton.addEventListener("click", () => dialogo.showModal());
        dialogo.querySelector(".btn-close").addEventListener("click", () => dialogo.close());
    }

    document.addEventListener("DOMContentLoaded", prepararAyuda);
})();
