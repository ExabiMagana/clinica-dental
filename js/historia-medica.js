window.onLayoutReady = async () => {
    if (!Auth.estaLogueado()) return;
    const id = Number(new URLSearchParams(location.search).get("pacienteId"));
    const campo = (nombre) => document.getElementById(nombre);
    const error = campo("alertaError");
    const guardar = campo("btnGuardar");
    const imprimir = campo("imprimirExpediente");
    const nota = campo("observacionesGenerales");
    const cuestionario = campo("contenedorPreguntas");
    const edita = ["Administrador", "Odontologo"].includes(Api.getUsuario()?.rol);
    const entradas = new Map();
    let historia;
    guardar.hidden = !edita;
    guardar.disabled = nota.disabled = true;

    function mostrarError(mensaje) {
        error.textContent = mensaje;
        error.classList.toggle("d-none", !mensaje);
    }

    function crearControl({ nombre, id, valor, opciones, casilla, tipo, longitud }) {
        const input = document.createElement(opciones ? "select" : !casilla && tipo === "texto" ? "textarea" : "input");
        input.id = id;
        if (opciones) input.append(...opciones.map((opcion) => new Option(opcion || "Sin registrar", opcion)));
        if (input.tagName === "INPUT") input.type = casilla ? "checkbox" : tipo;
        if (input.tagName === "TEXTAREA") {
            input.rows = 2;
            input.maxLength = longitud;
        }
        input.className = casilla ? "form-check-input me-2" : opciones ? "form-select" : "form-control";
        input.disabled = !edita;
        input.value = valor ?? "";
        input.checked = valor === "Si";
        const label = document.createElement("label");
        label.className = casilla ? "d-block mb-2" : "form-label d-block";
        label.htmlFor = id;
        label.textContent = nombre;
        if (casilla) label.prepend(input);
        else label.append(input);
        return { input, label };
    }

    function renderizar() {
        nota.value = historia.observacionesGenerales ?? "";
        nota.disabled = !edita;
        campo("tituloPaciente").textContent = historia.pacienteNombre;
        campo("subtituloPaciente").textContent = "Última actualización: " + FichaClinica.fecha(historia.fechaActualizacion);
        campo("navegacionPaciente").replaceChildren(FichaClinica.navegacion(id, "historia-medica"));
        campo("fichaClinica").hidden = false;
        guardar.disabled = !edita;
        imprimir.disabled = false;

        const destino = campo("camposFicha");
        destino.replaceChildren();
        for (const [clave, nombre] of FichaClinica.campos) {
            const { label } = crearControl({
                nombre, id: "ficha-" + clave, valor: historia.ficha?.[clave], tipo: "texto", longitud: 1000,
                opciones: clave === "higiene" ? ["", "Buena", "Regular", "Mala"] : null
            });
            const columna = document.createElement("div");
            columna.className = "col-md-6";
            columna.append(label);
            destino.append(columna);
        }

        const grupos = new Map();
        entradas.clear();
        cuestionario.replaceChildren();
        for (const [preguntaId, [categoria, nombre]] of FichaClinica.antecedentesClinicos) {
            const respuesta = historia.respuestas.find((item) => item.preguntaId === preguntaId);
            if (!respuesta) continue;
            if (!grupos.has(categoria)) grupos.set(categoria, []);
            grupos.get(categoria).push({ ...respuesta, nombre });
        }
        if (!grupos.size) return;
        const tarjeta = document.createElement("section");
        tarjeta.className = "card border-0 shadow-sm mb-3";
        const encabezado = document.createElement("h2");
        encabezado.className = "card-header bg-white h6 mb-0";
        encabezado.textContent = "Antecedentes médicos";
        const indicacion = document.createElement("p");
        indicacion.className = "small text-muted px-3 mt-3 mb-0";
        indicacion.textContent = "Escribe las alergias y reacciones conocidas, y marca las condiciones que apliquen.";
        const cuerpo = document.createElement("div");
        cuerpo.className = "card-body ficha-antecedentes";
        for (const [categoria, preguntas] of grupos) {
            const grupo = document.createElement("fieldset");
            grupo.className = "mb-2";
            const titulo = document.createElement("legend");
            titulo.className = "float-none fs-6 fw-semibold mb-1";
            titulo.textContent = categoria;
            grupo.append(titulo);
            for (const pregunta of preguntas) {
                const casilla = pregunta.tipoRespuesta === "SiNo";
                const { input, label } = crearControl({
                    nombre: pregunta.nombre, id: "pregunta-" + pregunta.preguntaId,
                    valor: pregunta.valor, casilla, longitud: 500,
                    tipo: pregunta.tipoRespuesta === "Numero" ? "number" : pregunta.tipoRespuesta === "Fecha" ? "date" : "texto"
                });
                if (input.type === "number") input.step = "any";
                entradas.set(pregunta.preguntaId, input);
                grupo.append(label);
                if (casilla && pregunta.valor === "No") {
                    const previo = document.createElement("small");
                    previo.className = "text-muted";
                    previo.textContent = "Respuesta guardada: No";
                    label.append(" ", previo);
                    input.addEventListener("change", () => { previo.hidden = input.checked; });
                }
            }
            cuerpo.append(grupo);
        }
        tarjeta.append(encabezado, indicacion, cuerpo);
        cuestionario.append(tarjeta);
    }

    if (!Number.isSafeInteger(id) || id <= 0) {
        cuestionario.replaceChildren();
        mostrarError("Selecciona un paciente desde el listado.");
        return;
    }

    const ejecutar = async (boton, accion) => {
        boton.disabled = true;
        mostrarError("");
        try { await accion(); }
        catch (e) { mostrarError(e.message); }
        finally { boton.disabled = false; }
    };

    guardar.addEventListener("click", () => ejecutar(guardar, async () => {
        const ficha = { ...historia.ficha, ...Object.fromEntries(FichaClinica.campos.map(([clave]) => [clave, campo("ficha-" + clave).value.trim() || null])) };
        const respuestas = historia.respuestas.flatMap((pregunta) => {
            const input = entradas.get(pregunta.preguntaId);
            if (!input) return [];
            const valor = input.type === "checkbox" ? (input.checked ? "Si" : pregunta.valor === "No" ? "No" : null) : input.value.trim() || null;
            return valor === (pregunta.valor ?? null) ? [] : [{ preguntaId: pregunta.preguntaId, valor }];
        });
        historia = await Api.put("/historia-medica/" + id, { ficha, observacionesGenerales: nota.value.trim(), respuestas });
        renderizar();
        campo("infoGuardado").textContent = "Cambios guardados.";
        Toast.exito("Expediente actualizado.");
    }));

    imprimir.addEventListener("click", () => ejecutar(imprimir, () => FichaClinica.imprimirExpediente(id)));

    try {
        historia = await Api.get("/historia-medica/" + id);
        renderizar();
    } catch (e) {
        cuestionario.replaceChildren();
        mostrarError(e.message);
    }
};
