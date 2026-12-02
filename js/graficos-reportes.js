const GraficosReportes = {
    barras(filas) {
        const lista = document.createElement("ul");
        lista.className = "list-unstyled mb-0";
        const formato = new Intl.NumberFormat("es-SV");
        const maximo = Math.max(1, ...filas.map(([, valor]) => valor));
        for (const [etiqueta, valor] of filas) {
            const fila = document.createElement("li");
            fila.className = "row g-2 align-items-center small mb-2";
            const nombre = document.createElement("span");
            nombre.className = "col-5 text-break";
            nombre.textContent = etiqueta;
            const escala = document.createElement("span");
            escala.className = "col";
            escala.setAttribute("aria-hidden", "true");
            const pista = document.createElement("span");
            pista.className = "progress";
            pista.style.height = ".55rem";
            const barra = document.createElement("span");
            barra.className = "progress-bar";
            barra.style.width = (valor / maximo) * 100 + "%";
            pista.append(barra);
            escala.append(pista);
            const numero = document.createElement("span");
            numero.className = "col-auto text-end";
            numero.textContent = formato.format(valor);
            fila.append(nombre, escala, numero);
            lista.append(fila);
        }
        return lista;
    },

    mensual(datos) {
        return datos.porMes.map(({ etiqueta, total }) => [etiqueta, total]);
    }
};
