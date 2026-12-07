const FichaClinica = {
    antecedentesClinicos: new Map([
        [1, ["Alergias", "Alergias a medicamentos y reacciones conocidas"]],
        [2, ["Alergias", "Penicilina"]],
        [3, ["Alergias", "Anestesia local"]],
        [4, ["Condiciones y antecedentes", "Diabetes"]],
        [6, ["Condiciones y antecedentes", "Enfermedad cardiovascular"]],
        [13, ["Condiciones y antecedentes", "Enfermedad respiratoria"]],
        [16, ["Condiciones y antecedentes", "Embarazo"]],
        [20, ["Condiciones y antecedentes", "Antecedente de sangrado excesivo"]],
        [18, ["Medicación y cirugías", "Cirugías previas"]],
        [19, ["Medicación y cirugías", "Medicamentos actuales"]]
    ]),

    campos: [
        ["motivo", "Motivo de consulta"], ["examenExtraoral", "Examen extraoral"],
        ["examenOral", "Examen clínico oral"], ["examenesComplementarios", "Exámenes complementarios y radiográficos"],
        ["higiene", "Higiene oral"], ["diagnostico", "Diagnóstico"], ["plan", "Plan de tratamiento"],
        ["observaciones", "Observaciones"]
    ],

    enlace(pagina, texto, parametros) {
        const enlace = document.createElement("a");
        enlace.className = "btn btn-sm btn-outline-primary";
        enlace.href = pagina + ".html?" + new URLSearchParams(parametros);
        enlace.textContent = texto;
        return enlace;
    },

    navegacion(pacienteId, actual) {
        const nav = document.createElement("nav");
        nav.className = "d-flex flex-wrap gap-2 mb-3";
        nav.setAttribute("aria-label", "Atención del paciente");
        for (const [pagina, texto] of [["historia-medica", "Expediente"], ["consultas", "Consultas"], ["odontograma", "Odontograma"], ["tratamientos", "Tratamientos"], ["archivos", "Archivos"]]) {
            const enlace = this.enlace(pagina, texto, { pacienteId });
            if (pagina === actual) {
                enlace.className = "btn btn-primary btn-sm";
                enlace.setAttribute("aria-current", "page");
            }
            nav.append(enlace);
        }
        return nav;
    },

    async imprimirExpediente(id) {
        const [actual, versiones, consultas, tratamientos, paciente] = await Promise.all([
            Api.get("/historia-medica/" + id), Api.get(`/odontograma/${id}/historial`),
            Api.get("/consultas/paciente/" + id), Api.get("/tratamientos/paciente/" + id), Api.get("/pacientes/" + id)
        ]);
        const version = versiones.find((item) => item.esActual);
        const dental = version ? await Api.get("/odontograma/versiones/" + version.id) : null;
        const reciente = consultas.reduce((ultima, consulta) =>
            !ultima || new Date(consulta.fecha) > new Date(ultima.fecha) ? consulta : ultima, null);
        const ficha = { ...actual.ficha };
        const origen = reciente ? `Consulta #${reciente.id} del ${this.fecha(reciente.fecha)}` : "";
        if (!ficha.motivo && reciente?.motivoConsulta) ficha.motivo = `${reciente.motivoConsulta} (${origen})`;
        if (!ficha.diagnostico && reciente?.diagnostico) ficha.diagnostico = `${reciente.diagnostico} (${origen})`;
        const respuestas = new Map(actual.respuestas.map(({ preguntaId, valor }) => [preguntaId, valor?.trim()]));
        const alergias = [2, 3].filter((id) => respuestas.get(id) === "Si").map((id) => this.antecedentesClinicos.get(id)[1]);
        const detalleAlergias = respuestas.get(1);
        if (detalleAlergias) alergias.push(alergias.length ? "Nota: " + detalleAlergias : detalleAlergias);
        const condiciones = [4, 6, 13, 16, 20].filter((id) => respuestas.get(id) === "Si")
            .map((id) => this.antecedentesClinicos.get(id)[1]);
        ficha.examenesComplementarios = [ficha.examenesComplementarios, ficha.examenRadiografico && "Radiográfico: " + ficha.examenRadiografico].filter(Boolean).join("\n");
        const narrativa = [actual.observacionesGenerales, ficha.historiaOdontologica && "Antecedentes odontológicos: " + ficha.historiaOdontologica].filter(Boolean).join("\n");
        const secciones = this.campos.map(([clave, nombre]) => [nombre, ficha[clave]]);
        secciones.splice(1, 0, ["Alergias", alergias.join("\n") || "Sin información registrada"],
            ["Condiciones y antecedentes", condiciones.join(" · ") || "Sin condiciones marcadas"],
            ["Medicamentos actuales", respuestas.get(19)], ["Cirugías previas", respuestas.get(18)],
            ["Historia médica y odontológica", narrativa]);
        if (tratamientos.length) secciones.push(["Tratamientos registrados", tratamientos.map((item) =>
            [item.tipoTratamientoNombre, item.numeroDiente && "Pieza " + item.numeroDiente, item.estadoTratamientoNombre]
                .filter(Boolean).join(" · ")).join("\n")]);
        await this.imprimir("Ficha odontológica del paciente", [
            ["Nombre completo", actual.pacienteNombre], ["Documento", paciente.documento],
            ["Sexo", paciente.sexo], ["Edad", String(paciente.edad)],
            ["Responsable o contacto", [paciente.contactoEmergenciaNombre, paciente.contactoEmergenciaTelefono].filter(Boolean).join(" · ")],
            ["Fecha de impresión", new Date().toLocaleDateString("es-SV")]
        ], secciones, dental ? Odontogram.imprimir(dental.dientes) : null, paciente.apellidos);
    },

    async imprimir(titulo, identificacion, secciones, odontograma = null, apellidos = "") {
        document.querySelector(".ficha-impresa")?.remove();
        const ficha = document.createElement("article");
        ficha.className = "ficha-impresa";
        const encabezado = document.createElement("header");
        encabezado.className = "ficha-membrete";
        const logo = new Image();
        const logoListo = new Promise((resolver) => {
            logo.addEventListener("load", resolver, { once: true });
            logo.addEventListener("error", resolver, { once: true });
        });
        logo.src = "../img/logo-clinica-julio-salinas.jpg";
        logo.alt = "Clínica Dental Dr. Julio Salinas";
        const datosClinica = document.createElement("div");
        const nombre = document.createElement("strong");
        nombre.textContent = "Clínica Dental Dr. Julio Salinas";
        const direccion = document.createElement("p");
        direccion.textContent = "Barrio San Antonio, col. Bella Samaria, núm. 4C, Santa Ana";
        const telefonos = document.createElement("p");
        telefonos.textContent = "Tel. 2440-9127 · 7535-1010";
        datosClinica.append(nombre, direccion, telefonos);
        encabezado.append(logo, datosClinica);
        const inicial = apellidos?.match(/\p{L}/u)?.[0]?.toLocaleUpperCase("es-SV");
        if (inicial) {
            const indice = document.createElement("span");
            indice.className = "ficha-indice";
            indice.textContent = inicial;
            indice.setAttribute("aria-label", "Inicial del apellido: " + inicial);
            encabezado.append(indice);
        }
        const nombreFicha = document.createElement("h1");
        nombreFicha.textContent = titulo;
        ficha.append(encabezado, nombreFicha);
        const datos = document.createElement("div");
        datos.className = "ficha-identificacion";
        for (const [etiqueta, valor] of identificacion) this.agregarCampo(datos, etiqueta, valor);
        ficha.append(datos);
        if (odontograma) ficha.append(odontograma);
        const cuerpo = document.createElement("div");
        cuerpo.className = "ficha-secciones";
        for (const [etiqueta, valor] of secciones) this.agregarCampo(cuerpo, etiqueta, valor);
        ficha.append(cuerpo);
        document.body.append(ficha);
        document.body.classList.add("imprimiendo-ficha");
        window.addEventListener("afterprint", () => {
            document.body.classList.remove("imprimiendo-ficha");
            ficha.remove();
        }, { once: true });
        await logoListo;
        window.print();
    },

    agregarCampo(destino, etiqueta, valor) {
        const campo = document.createElement("section");
        if (typeof valor === "string" && (valor.length > 170 || valor.includes("\n"))) campo.classList.add("ficha-seccion-amplia");
        const titulo = document.createElement("h2");
        titulo.textContent = etiqueta;
        const texto = document.createElement("p");
        texto.textContent = valor || "—";
        campo.append(titulo, texto);
        destino.append(campo);
    },

    fecha(valor) {
        return valor ? new Date(valor).toLocaleDateString("es-SV") : "";
    }
};
