(async () => {
    Auth.requerirSesion();
    if (!Auth.estaLogueado()) return;

    const campo = (id) => document.getElementById(id);
    const pacienteId = Number(new URLSearchParams(location.search).get("pacienteId"));
    const raiz = campo("dental-map");
    const mensaje = campo("odontogramaMensaje");
    if (!Number.isSafeInteger(pacienteId) || pacienteId < 1) {
        mensaje.textContent = "Selecciona un paciente desde su expediente.";
        return;
    }
    const ruta = "/odontograma/" + pacienteId;
    const usuario = Api.getUsuario();
    const mapa = window.odontogram;
    const vista = campo("versionVista");
    const comparar = campo("versionComparar");
    const resultado = campo("resultadoComparacion");
    const guardar = campo("guardarVersion");
    const observaciones = campo("observacionesVersion");
    const estadoDental = campo("estadoDental");
    const notaDental = campo("notaDental");
    const padecimientoPersonalizado = campo("padecimientoPersonalizado");
    const padecimientoPanel = campo("padecimientoPersonalizadoPanel");
    const limpiar = campo("clear-odontogram");
    const denticion = campo("denticion");
    const esTemporal = (registro) => registro.dientes.some(({ numeroDiente }) => /^[5-8]/.test(numeroDiente));
    const marcador = "@odontograma:v2:";
    const estadosPorMarca = {
        absent: "Ausente", extraction: "ExtraccionIndicada", fracture: "TratamientoPendiente",
        crown_good: "Corona", crown_bad: "Corona",
        crown_done: "CoronaRealizada", crown_indicated: "CoronaIndicada",
        endodontic_done: "EndodonciaRealizada", endodontic_indicated: "EndodonciaIndicada",
        abscess: "Absceso", filling_good: "Restaurado",
        filling_bad: "Restaurado", sealant_good: "Restaurado", sealant_bad: "Restaurado",
        sealant_done: "Restaurado", sealant_indicated: "TratamientoPendiente",
        caries: "Caries", prosthesis_good: "Protesis", prosthesis_bad: "Protesis",
        prosthesis_fixed_done: "ProtesisFijaRealizada", prosthesis_fixed_indicated: "ProtesisFijaIndicada",
        prosthesis_removable_done: "ProtesisRemovibleRealizada", prosthesis_removable_indicated: "ProtesisRemovibleIndicada",
        custom_condition: "PadecimientoPersonalizado",
        ortho: "TratamientoPendiente"
    };
    let catalogo, version, detalles, sano, pacienteActivo, menor;
    let seleccionado = null;
    let ocupado = false;
    let editable = false;
    let cambios = false;

    const enlaces = FichaClinica.navegacion(pacienteId, "odontograma");
    const consultaOrigen = Number(new URLSearchParams(location.search).get("consultaId"));
    if (Number.isSafeInteger(consultaOrigen) && consultaOrigen > 0) {
        enlaces.append(FichaClinica.enlace("consultas", "Volver a la consulta", { pacienteId, consultaId: consultaOrigen }));
        if (["Administrador", "Odontologo"].includes(usuario?.rol)) {
            enlaces.append(FichaClinica.enlace("tratamientos", "Agregar tratamiento", { pacienteId, consultaId: consultaOrigen, nuevo: 1 }));
        }
    }
    campo("navegacionPaciente").replaceChildren(enlaces);

    function leer(diente) {
        return { ...Odontogram.leerObservacion(diente?.observacion ?? ""), estado: diente?.estadoDentalId ?? sano };
    }

    function mostrarVersion(registro) {
        version = registro;
        detalles = new Map(registro.dientes.map((diente) => [diente.numeroDiente, leer(diente)]));
        mapa.setData(registro.dientes.map((diente) => ({
            position: diente.numeroDiente,
            ...detalles.get(diente.numeroDiente)
        })), esTemporal(registro));
        denticion.checked = false;
        marcarEstados();
        cambios = false;
        seleccionado = null;
        campo("detalleDental").hidden = true;
        campo("odontogramaPaciente").textContent = registro.pacienteNombre;
        campo("odontogramaVersion").textContent =
            `${new Date(registro.fecha).toLocaleString("es-SV")} · ${registro.odontologoNombre}`;
        observaciones.value = registro.observaciones ?? "";
        vista.value = registro.id;
        resultado.replaceChildren();
    }

    function actualizarControles() {
        const puedeEditar = version?.esActual && pacienteActivo &&
            ["Administrador", "Odontologo"].includes(usuario?.rol);
        const temporal = puedeEditar && esTemporal(version);
        editable = !ocupado && puedeEditar && (!temporal || menor || denticion.checked);
        campo("selectorDenticion").hidden = !temporal;
        raiz.setAttribute("aria-label", temporal && !denticion.checked ? "Dientes temporales" : "Mapa dental");
        denticion.disabled = ocupado;
        mapa.setEditable(editable);
        guardar.hidden = limpiar.hidden = !editable;
        observaciones.readOnly = notaDental.readOnly = !editable;
        padecimientoPersonalizado.readOnly = !editable;
        campo("guardarPadecimientoPersonalizado").disabled = !editable;
        campo("eliminarPadecimientoPersonalizado").disabled = !editable;
        estadoDental.disabled = !editable;
        vista.disabled = comparar.disabled = ocupado;
        campo("comparar").disabled = ocupado || comparar.options.length < 2;
    }

    async function ejecutar(accion) {
        if (ocupado) return;
        ocupado = true;
        actualizarControles();
        mensaje.textContent = "Procesando…";
        try {
            mensaje.textContent = await accion() ?? "";
        } catch (error) {
            mensaje.textContent = error.message;
        } finally {
            ocupado = false;
            actualizarControles();
        }
    }

    async function cargarHistorial() {
        const historial = await Api.get(ruta + "/historial");
        const opciones = historial.map((item) => new Option(
            `#${item.id} · ${new Date(item.fecha).toLocaleString("es-SV")} · ${item.odontologoNombre}${item.esActual ? " (actual)" : ""}`,
            item.id
        ));
        vista.replaceChildren(...opciones);
        comparar.replaceChildren(new Option("Seleccionar versión", ""), ...opciones.map((opcion) => opcion.cloneNode(true)));
    }

    function mostrarDiente(detalle) {
        campo("detalleDental").hidden = !detalle;
        if (!detalle) return;
        estadoDental.value = detalle.estado;
        notaDental.value = detalle.nota;
        const personalizados = mapa.getData().find((diente) => diente.position === seleccionado)?.customConditions ?? [];
        padecimientoPanel.hidden = personalizados.length === 0;
        padecimientoPersonalizado.value = personalizados[0]?.description ?? "";
    }

    function marcarEstados() {
        for (const boton of raiz.querySelectorAll(".tooth")) {
            const numero = boton.dataset.p;
            const estadoId = detalles.get(numero)?.estado;
            const estado = catalogo.find((item) => item.id === estadoId);
            const etiqueta = estado ? `Diente ${numero} · ${estado.nombre}` : `Diente ${numero}`;
            boton.setAttribute("aria-label", etiqueta);
            boton.title = etiqueta;
            boton.toggleAttribute("data-estado", Boolean(estado && estadoId !== sano));
            boton.style.setProperty("--estado-dental", /^#[0-9a-f]{6}$/i.test(estado?.color) ? estado.color : "#64798b");
        }
    }

    function actualizarEstados(posiciones) {
        if (!posiciones.length) return;
        const pendientes = new Set(posiciones);
        for (const { position, statuses } of mapa.getData()) {
            if (!pendientes.has(position)) continue;
            if (!detalles.has(position)) detalles.set(position, leer());
            const estado = catalogo.find((item) => item.nombre === estadosPorMarca[statuses[0]]);
            detalles.get(position).estado = statuses.length ? estado?.id ?? null : sano;
            if (statuses.length && !estado) {
                mensaje.textContent = "El catálogo no contiene un estado para esta marca. Selecciona el estado del diente.";
            }
        }
        cambios = true;
    }

    raiz.addEventListener("dienteseleccionado", ({ detail }) => {
        seleccionado = detail?.position ?? null;
        if (!detail) {
            detalles.forEach((diente) => { diente.estado = sano; });
            cambios = true;
        } else {
            if (!detalles.has(seleccionado)) detalles.set(seleccionado, leer());
            if (detail.pendiente) mensaje.textContent = "Inicio de la prótesis marcado. Pulsa el otro extremo en la misma arcada para unir las piezas.";
            else if (detail.afectados.length) mensaje.textContent = "";
            actualizarEstados(detail.afectados);
        }
        mostrarDiente(detalles.get(seleccionado));
        marcarEstados();
    });
    raiz.addEventListener("abscesspositionchanged", ({ detail }) => {
        if (!detail?.position || !detalles.has(detail.position)) return;
        detalles.get(detail.position).abscessPosition = detail.abscessPosition;
        cambios = true;
    });
    estadoDental.addEventListener("change", () => {
        detalles.get(seleccionado).estado = Number(estadoDental.value);
        cambios = true;
        marcarEstados();
    });
    notaDental.addEventListener("input", () => {
        detalles.get(seleccionado).nota = notaDental.value;
        cambios = true;
    });
    campo("guardarPadecimientoPersonalizado").addEventListener("click", () => {
        if (!seleccionado || !editable) return;
        const descripcion = padecimientoPersonalizado.value.trim();
        if (!descripcion) {
            mensaje.textContent = "Introduce una descripción para el padecimiento personalizado.";
            return;
        }
        const condiciones = mapa.getData().find((diente) => diente.position === seleccionado).customConditions;
        mapa.setCustomConditions(seleccionado, [{ ...condiciones[0], description: descripcion }, ...condiciones.slice(1)]);
        cambios = true;
        marcarEstados();
        mensaje.textContent = "Padecimiento personalizado actualizado.";
    });
    denticion.addEventListener("change", () => {
        const temporal = !denticion.checked;
        if (cambios && !confirm("¿Descartar los cambios de esta dentición sin guardar?")) {
            denticion.checked = !temporal;
            return;
        }
        if (temporal === esTemporal(version)) {
            mostrarVersion(version);
        } else {
            mapa.setData([], temporal);
            detalles = new Map();
            seleccionado = null;
            campo("detalleDental").hidden = true;
            observaciones.value = "";
            cambios = true;
            mensaje.textContent = "La nueva dentición se guardará como otra versión. Las versiones previas quedarán en el historial.";
        }
        actualizarControles();
    });
    campo("eliminarPadecimientoPersonalizado").addEventListener("click", () => {
        if (!seleccionado || !editable) return;
        if (!confirm("¿Eliminar el padecimiento personalizado de este diente?")) return;
        const condiciones = mapa.getData().find((diente) => diente.position === seleccionado).customConditions;
        mapa.setCustomConditions(seleccionado, condiciones.slice(1));
        actualizarEstados([seleccionado]);
        mostrarDiente(detalles.get(seleccionado));
        marcarEstados();
    });
    observaciones.addEventListener("input", () => { cambios = true; });
    window.addEventListener("beforeunload", (evento) => {
        if (cambios) evento.preventDefault();
    });

    vista.addEventListener("change", () => {
        const id = Number(vista.value);
        vista.value = version.id;
        if (cambios && !confirm("¿Descartar los cambios sin guardar?")) return;
        ejecutar(async () => {
            const registro = await Api.get("/odontograma/versiones/" + id);
            if (registro.pacienteId !== pacienteId) throw new Error("La versión pertenece a otro paciente.");
            mostrarVersion(registro);
        });
    });

    guardar.addEventListener("click", () => {
        if (!editable) return;
        if (mapa.puentePendiente()) {
            mensaje.textContent = "Selecciona el otro extremo del puente o vuelve a pulsar la herramienta para cancelar.";
            return;
        }
        ejecutar(async () => {
            const dientes = mapa.getData().map(({ position, whole, appliance, surfaces, wholeMarks, customConditions, abscessPosition, statuses }) => {
                const detalle = detalles.get(position) ?? leer();
                const nota = detalle.nota.trim();
                const observacion = statuses.length || nota.startsWith("@odontograma:")
                    ? marcador + JSON.stringify([whole, appliance, surfaces, nota, wholeMarks ?? [], customConditions ?? [], abscessPosition ?? null])
                    : nota || null;
                if (!catalogo.some((item) => item.id === detalle.estado)) {
                    throw new Error(`Selecciona un estado válido para el diente ${position}.`);
                }
                if (observacion?.length > 300) {
                    throw new Error(`Reduce la observación del diente ${position}. El límite de 300 caracteres incluye sus marcas.`);
                }
                return { numeroDiente: position, estadoDentalId: detalle.estado, observacion };
            });
            const vigente = await Api.get(ruta);
            if (vigente.id !== version.id) {
                throw new Error("Hay una versión más reciente. Recarga el odontograma antes de guardar.");
            }
            const actual = await Api.post(ruta, { odontologoId: usuario.id, observaciones: observaciones.value.trim(), dientes });
            mostrarVersion(actual);
            try {
                await cargarHistorial();
            } catch {
                const opcion = new Option(`#${actual.id} (actual)`, actual.id);
                vista.prepend(opcion);
                comparar.append(opcion.cloneNode(true));
                vista.value = actual.id;
                return "Versión guardada. Recarga la página para actualizar el historial.";
            }
            vista.value = actual.id;
            return "Nueva versión guardada.";
        });
    });

    comparar.addEventListener("change", () => resultado.replaceChildren());
    campo("comparar").addEventListener("click", () => ejecutar(async () => {
        const id = Number(comparar.value);
        if (!id || id === version.id) throw new Error("Selecciona dos versiones diferentes.");
        resultado.replaceChildren();
        const consulta = new URLSearchParams({ pacienteId, versionAId: version.id, versionBId: id });
        const comparacion = await Api.get("/odontograma/comparar?" + consulta);
        if (comparacion.pacienteId == null || typeof comparacion.mismaDenticion !== "boolean") {
            throw new Error("Reinicia la API con la versión actual del proyecto para comparar odontogramas.");
        }
        if (comparacion.pacienteId !== pacienteId) throw new Error("Las versiones deben pertenecer a este paciente.");
        const a = { id: comparacion.versionAId, fecha: comparacion.versionAFecha, observaciones: comparacion.versionAObservaciones };
        const b = { id: comparacion.versionBId, fecha: comparacion.versionBFecha, observaciones: comparacion.versionBObservaciones };
        const invertida = Date.parse(a.fecha) > Date.parse(b.fecha) ||
            (Date.parse(a.fecha) === Date.parse(b.fecha) && a.id > b.id);
        const [anterior, posterior] = invertida ? [b, a] : [a, b];
        const cabecera = document.createElement("p");
        cabecera.className = "fw-semibold";
        const etiqueta = (v) => `#${v.id} (${new Date(v.fecha).toLocaleString("es-SV")})`;
        cabecera.textContent = `Versión anterior ${etiqueta(anterior)} → versión posterior ${etiqueta(posterior)}`;
        resultado.append(cabecera);
        if (!comparacion.mismaDenticion) {
            resultado.append("Las versiones corresponden a denticiones diferentes. Selecciona dos versiones de la misma dentición para comparar sus piezas.");
            return;
        }
        const lista = document.createElement("ul");
        const nombres = new Map(Odontogram.tools.map(({ key, label }) => [key, label]));
        function resumir(estado, observacion) {
            const datos = Odontogram.leerObservacion(observacion ?? "");
            const marcas = [datos.whole, datos.appliance, ...(datos.wholeMarks ?? [])].filter(Boolean).map((key) => nombres.get(key) ?? key);
            for (const [cara, marca] of Object.entries(datos.surfaces ?? {})) marcas.push(`${nombres.get(marca) ?? marca} (${cara})`);
            for (const condicion of datos.customConditions ?? []) marcas.push(condicion.description);
            if (datos.abscessPosition) marcas.push(`Ubicación del absceso ${datos.abscessPosition.x}, ${datos.abscessPosition.y}`);
            if (datos.nota) marcas.push("Nota: " + datos.nota);
            return [estado, ...marcas].filter(Boolean).join(" · ") || "Sin marcas";
        }
        for (const cambio of comparacion.cambios) {
            const resumenA = resumir(cambio.estadoAnterior, cambio.observacionAnterior);
            const resumenB = resumir(cambio.estadoNuevo, cambio.observacionNueva);
            const [antes, despues] = invertida ? [resumenB, resumenA] : [resumenA, resumenB];
            if (antes === despues) continue;
            const item = document.createElement("li");
            item.textContent = `Diente ${cambio.numeroDiente}. Antes: ${antes}. Después: ${despues}.`;
            lista.append(item);
        }
        if (anterior.observaciones !== posterior.observaciones) {
            const item = document.createElement("li");
            item.textContent = `Observaciones de la versión. Antes: ${anterior.observaciones || "Sin observaciones"}. Después: ${posterior.observaciones || "Sin observaciones"}.`;
            lista.append(item);
        }
        resultado.append(lista.children.length ? lista : "Sin diferencias registradas entre estas versiones.");
    }));

    await ejecutar(async () => {
        let paciente, actual;
        [catalogo, paciente, actual] = await Promise.all([
            Api.get("/odontograma/estados"),
            Api.get("/pacientes/" + pacienteId),
            Api.get(ruta)
        ]);
        pacienteActivo = paciente.activo;
        menor = paciente.edad < 18;
        sano = catalogo.find((estado) => estado.nombre === "Sano")?.id;
        estadoDental.replaceChildren(new Option("Seleccionar estado", ""), ...catalogo.map((estado) => new Option(estado.nombre, estado.id)));
        await cargarHistorial();
        mostrarVersion(actual);
        campo("odontogramaControles").hidden = false;
        campo("odontogramaWorkspace").hidden = false;
    });
})();
