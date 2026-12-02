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
    const limpiar = campo("clear-odontogram");
    const marcador = "@odontograma:v1:";
    const estadosPorMarca = {
        absent: "Ausente", extraction: "ExtraccionIndicada", fracture: "TratamientoPendiente",
        crown_good: "Corona", crown_bad: "Corona", filling_good: "Restaurado",
        filling_bad: "Restaurado", sealant_good: "Restaurado", sealant_bad: "Restaurado",
        caries: "Caries", prosthesis_good: "Protesis", prosthesis_bad: "Protesis",
        ortho: "TratamientoPendiente"
    };
    let catalogo, version, detalles, sano, pacienteActivo;
    let seleccionado = null;
    let ocupado = false;
    let editable = false;
    let cambios = false;

    campo("volverExpediente").href = "historia-medica.html?pacienteId=" + pacienteId;
    campo("textoVolverExpediente").textContent = "Volver al expediente";

    function leer(diente) {
        const texto = diente?.observacion ?? "";
        let datos = {};
        if (texto.startsWith(marcador)) {
            try {
                const registro = JSON.parse(texto.slice(marcador.length));
                if (Array.isArray(registro) && registro.length === 4) {
                    const [whole, appliance, surfaces, nota] = registro;
                    if (typeof nota === "string") datos = { whole, appliance, surfaces, nota };
                }
            } catch {
                // Conservar el texto original de registros que no se puedan interpretar.
            }
        }
        return { ...datos, nota: datos.nota ?? texto, estado: diente?.estadoDentalId ?? sano };
    }

    function mostrarVersion(registro) {
        version = registro;
        detalles = new Map(registro.dientes.map((diente) => [diente.numeroDiente, leer(diente)]));
        mapa.setData(registro.dientes.map((diente) => ({
            position: diente.numeroDiente,
            ...detalles.get(diente.numeroDiente)
        })));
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
        editable = !ocupado && version?.esActual && pacienteActivo &&
            ["Administrador", "Odontologo"].includes(usuario?.rol);
        mapa.setEditable(editable);
        guardar.hidden = limpiar.hidden = !editable;
        observaciones.readOnly = notaDental.readOnly = !editable;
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

    raiz.addEventListener("dienteseleccionado", ({ detail }) => {
        seleccionado = detail?.position ?? null;
        if (!detail) {
            detalles.forEach((diente) => { diente.estado = sano; });
            cambios = true;
        } else {
            if (!detalles.has(seleccionado)) detalles.set(seleccionado, leer());
            if (detail.tool) {
                const marcas = mapa.getData().find((diente) => diente.position === seleccionado).statuses;
                const nombre = estadosPorMarca[marcas[0]];
                const estado = catalogo.find((item) => item.nombre === nombre);
                if (marcas.length && !estado) {
                    mensaje.textContent = "El catálogo no contiene un estado para esta marca. Selecciona el estado del diente.";
                    detalles.get(seleccionado).estado = null;
                } else {
                    detalles.get(seleccionado).estado = estado?.id ?? sano;
                }
                cambios = true;
            }
        }
        mostrarDiente(detalles.get(seleccionado));
        marcarEstados();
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
        ejecutar(async () => {
            const dientes = mapa.getData().map(({ position, whole, appliance, surfaces, statuses }) => {
                const detalle = detalles.get(position) ?? leer();
                const nota = detalle.nota.trim();
                const observacion = statuses.length || nota.startsWith(marcador)
                    ? marcador + JSON.stringify([whole, appliance, surfaces, nota])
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
        const [comparacion, a, b] = await Promise.all([
            Api.get(`/odontograma/comparar?versionAId=${version.id}&versionBId=${id}`),
            Api.get("/odontograma/versiones/" + version.id),
            Api.get("/odontograma/versiones/" + id)
        ]);
        const lista = document.createElement("ul");
        const estados = new Map(comparacion.cambios.map((item) => [item.numeroDiente, item]));
        const anteriores = new Map(a.dientes.map((diente) => [diente.numeroDiente, diente]));
        const nuevos = new Map(b.dientes.map((diente) => [diente.numeroDiente, diente]));
        for (const numero of Odontogram.positions) {
            const estado = estados.get(numero);
            const anterior = anteriores.get(numero), nuevo = nuevos.get(numero);
            const detalle = anterior?.observacion !== nuevo?.observacion;
            if (!estado && !detalle) continue;
            const item = document.createElement("li");
            item.textContent = [
                `Diente ${numero}`,
                estado && `${estado.estadoAnterior} → ${estado.estadoNuevo}`,
                detalle && "Cambios en marcas u observación"
            ].filter(Boolean).join(" · ");
            lista.append(item);
        }
        resultado.append(lista.children.length ? lista : "Sin cambios entre las versiones.");
    }));

    await ejecutar(async () => {
        let paciente, actual;
        [catalogo, paciente, actual] = await Promise.all([
            Api.get("/odontograma/estados"),
            Api.get("/pacientes/" + pacienteId),
            Api.get(ruta)
        ]);
        pacienteActivo = paciente.activo;
        sano = catalogo.find((estado) => estado.nombre === "Sano")?.id;
        estadoDental.replaceChildren(new Option("Seleccionar estado", ""), ...catalogo.map((estado) => new Option(estado.nombre, estado.id)));
        await cargarHistorial();
        mostrarVersion(actual);
        campo("odontogramaControles").hidden = false;
        campo("odontogramaWorkspace").hidden = false;
    });
})();
