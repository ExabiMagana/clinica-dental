(() => {
    const BLUE = '#1736a8', RED = '#e11d1d';
    const UP = ['18','17','16','15','14','13','12','11','21','22','23','24','25','26','27','28'];
    const LOW = ['48','47','46','45','44','43','42','41','31','32','33','34','35','36','37','38'];
    const POSITIONS = [...UP, ...LOW];
    const TEMP_UP = ['55','54','53','52','51','61','62','63','64','65'];
    const TEMP_LOW = ['85','84','83','82','81','71','72','73','74','75'];
    const SURF = { V: 'Vestibular', L: 'Lingual / Palatina', M: 'Mesial', D: 'Distal', O: 'Oclusal / Incisal' };
    const TOOLS = [
        ['absent', 'Diente ausente', 'whole', BLUE],
        ['extraction', 'Indicado a extracción', 'whole', RED],
        ['endodontic_indicated', 'Endodoncia indicada', 'whole', RED],
        ['endodontic_done', 'Endodoncia realizada', 'whole', BLUE],
        ['crown_indicated', 'Corona indicada', 'whole', RED],
        ['crown_done', 'Corona realizada', 'whole', BLUE],
        ['abscess', 'Absceso', 'whole', RED],
        ['fracture', 'Fractura de corona', 'whole', RED],
        ['filling_good', 'Obturación en buen estado', 'surface', BLUE],
        ['filling_bad', 'Obturación en mal estado', 'surface', RED],
        ['sealant_done', 'Sellante (SFF) realizado', 'surface', BLUE],
        ['sealant_indicated', 'Sellante (SFF) indicado', 'surface', RED],
        ['caries', 'Caries dental', 'surface', RED],
        ['prosthesis_fixed_indicated', 'Prótesis parcial fija indicada', 'appliance', RED],
        ['prosthesis_fixed_done', 'Prótesis parcial fija realizada', 'appliance', BLUE],
        ['prosthesis_removable_indicated', 'Prótesis parcial removible indicada', 'appliance', RED],
        ['prosthesis_removable_done', 'Prótesis parcial removible realizada', 'appliance', BLUE],
        ['custom_condition', 'Padecimiento personalizado', 'custom', '#F9A825'],
        ['ortho', 'Aparato de ortodoncia', 'appliance', BLUE]
    ].map(([key, label, scope, color]) => ({ key, label, scope, color }));
    const TOOL = Object.fromEntries([...TOOLS, ...[
        ['crown_good', 'Corona en buen estado', 'whole', BLUE],
        ['crown_bad', 'Corona en mal estado', 'whole', RED],
        ['prosthesis_good', 'Prótesis fija en buen estado', 'appliance', BLUE],
        ['prosthesis_bad', 'Prótesis fija en mal estado', 'appliance', RED],
        ['sealant_good', 'Sellante (SFF) en buen estado', 'surface', BLUE],
        ['sealant_bad', 'Sellante (SFF) en mal estado', 'surface', RED]
    ].map(([key, label, scope, color]) => ({ key, label, scope, color }))].map((tool) => [tool.key, tool]));
    const SURFACES = Object.keys(SURF);
    const C = 30, R = 22, r = 9;
    const pt = (radius, angle) => [C + radius * Math.cos(angle * Math.PI / 180), C + radius * Math.sin(angle * Math.PI / 180)];
    const wedge = (a1, a2) => {
        const [x1, y1] = pt(R, a1), [x2, y2] = pt(R, a2), [x3, y3] = pt(r, a2), [x4, y4] = pt(r, a1);
        return `M${x1} ${y1}A${R} ${R} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 0 0 ${x4} ${y4}Z`;
    };
    const SIDES = { top: [-135, -45], right: [-45, 45], bottom: [45, 135], left: [135, 225] };
    const fresh = () => ({
        whole: null, appliance: null, surfaces: {}, wholeMarks: [], customConditions: [], abscessPosition: null
    });
    const statusesOf = (state) => [
        state.whole,
        state.appliance,
        ...state.wholeMarks,
        ...Object.values(state.surfaces),
        ...(state.customConditions.length ? ['custom_condition'] : [])
    ].filter(Boolean);
    const sameAppliance = (a, b) => !!(a && b && a.appliance && a.appliance === b.appliance);
    const wholeMarksIncludes = (state, key) => Array.isArray(state.wholeMarks) && state.wholeMarks.includes(key);

    function surfaceSides(position) {
        const quadrant = (Number(position[0]) - 1) % 4 + 1, upper = quadrant <= 2;
        const mesialRight = quadrant === 1 || quadrant === 4;
        return {
            V: upper ? 'top' : 'bottom', L: upper ? 'bottom' : 'top',
            M: mesialRight ? 'right' : 'left', D: mesialRight ? 'left' : 'right'
        };
    }

    function normalizeTooth(tooth) {
        const state = fresh();
        if (!tooth || typeof tooth !== 'object') return state;
        if (TOOL[tooth.whole]?.scope === 'whole') state.whole = tooth.whole;
        if (TOOL[tooth.appliance]?.scope === 'appliance') state.appliance = tooth.appliance;
        if (Array.isArray(tooth.wholeMarks)) {
            state.wholeMarks = tooth.wholeMarks.filter((key) => TOOL[key]?.scope === 'whole');
        }
        if (Array.isArray(tooth.customConditions)) {
            state.customConditions = tooth.customConditions
                .filter((item) => item && typeof item.description === 'string')
                .map((item) => ({ id: item.id || String(Date.now()) + Math.random(), description: item.description.trim() }))
                .filter((item) => item.description);
        }
        const abscessPosition = tooth.abscessPosition;
        if (abscessPosition && Number.isFinite(abscessPosition.x) && Number.isFinite(abscessPosition.y)) {
            state.abscessPosition = {
                x: Math.max(0, Math.min(100, abscessPosition.x)),
                y: Math.max(0, Math.min(200, abscessPosition.y))
            };
        }
        if (tooth.surfaces && typeof tooth.surfaces === 'object') {
            for (const [surface, key] of Object.entries(tooth.surfaces)) {
                if (SURFACES.includes(surface) && TOOL[key]?.scope === 'surface') state.surfaces[surface] = key;
            }
        }
        return state;
    }

    function toothSVG(position, state, previous, next) {
        const sides = surfaceSides(position), surfaces = state.surfaces;
        const paint = (value) => {
            if (value === 'caries') return { fill: RED, stroke: '#6b7f93', width: 1 };
            if (value === 'filling_good') return { fill: BLUE, stroke: '#6b7f93', width: 1 };
            if (value === 'filling_bad') return { fill: BLUE, stroke: RED, width: 3 };
            return { fill: '#fff', stroke: '#6b7f93', width: 1 };
        };
        let paths = '';
        for (const [key, side] of Object.entries(sides)) {
            const style = paint(surfaces[key]);
            paths += `<path class="surf" data-s="${key}" d="${wedge(...SIDES[side])}" fill="${style.fill}" stroke="${style.stroke}" stroke-width="${style.width}"><title>${SURF[key]}</title></path>`;
        }
        const occlusal = surfaces.O, occlusalPaint = paint(occlusal);
        const sealant = occlusal && occlusal.startsWith('sealant');
        paths += `<circle class="surf" data-s="O" cx="${C}" cy="${C}" r="${r}" fill="${sealant ? '#fff' : occlusalPaint.fill}" stroke="${sealant ? TOOL[occlusal].color : occlusalPaint.stroke}" stroke-width="${sealant ? 2 : occlusalPaint.width}"><title>${SURF.O}</title></circle>`;
        if (sealant) paths += `<circle cx="${C}" cy="${C}" r="4" fill="${TOOL[occlusal].color}" pointer-events="none"/><text x="${C}" y="59" font-size="8" font-weight="700" text-anchor="middle" fill="${TOOL[occlusal].color}" pointer-events="none">SFF</text>`;

        const whole = state.whole;
        if (whole === 'crown_good' || whole === 'crown_bad') paths += `<circle cx="${C}" cy="${C}" r="26" fill="none" stroke="${whole === 'crown_bad' ? RED : BLUE}" stroke-width="3.5" pointer-events="none"/>`;
        if (whole === 'crown_indicated' || whole === 'crown_done') paths += `<circle cx="${C}" cy="${C}" r="26" fill="none" stroke="${whole === 'crown_indicated' ? RED : BLUE}" stroke-width="3.5" pointer-events="none"/>`;
        if (whole === 'endodontic_indicated' || whole === 'endodontic_done') {
            const color = whole === 'endodontic_indicated' ? RED : BLUE;
            paths += `<path d="M30 1L58 57H2Z" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" pointer-events="none"/>`;
        }
        if (wholeMarksIncludes(state, 'crown_indicated') || wholeMarksIncludes(state, 'crown_done')) {
            const key = state.wholeMarks.find((item) => item === 'crown_indicated' || item === 'crown_done');
            paths += `<circle cx="${C}" cy="${C}" r="26" fill="none" stroke="${key === 'crown_indicated' ? RED : BLUE}" stroke-width="3.5" pointer-events="none"/>`;
        }
        if (wholeMarksIncludes(state, 'endodontic_indicated') || wholeMarksIncludes(state, 'endodontic_done')) {
            const key = state.wholeMarks.find((item) => item === 'endodontic_indicated' || item === 'endodontic_done');
            const color = key === 'endodontic_indicated' ? RED : BLUE;
            paths += `<path d="M30 1L58 57H2Z" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" pointer-events="none"/>`;
        }
        if (whole === 'abscess' || wholeMarksIncludes(state, 'abscess')) {
            const point = state.abscessPosition ?? { x: 50, y: 170 };
            const px = 10 + point.x * .4, py = 5 + point.y * .25;
            paths += `<circle cx="${px}" cy="${py}" r="8" fill="${RED}" fill-opacity=".3" stroke="none" pointer-events="none"/><circle cx="${px}" cy="${py}" r="3.5" fill="${RED}" pointer-events="none"/>`;
        }
        if (state.customConditions.length) {
            paths += '<circle cx="50" cy="8" r="7" fill="#F9A825" stroke="#fff" stroke-width="1.5" pointer-events="none"/><text x="50" y="10.5" text-anchor="middle" font-size="7" font-weight="800" fill="#263238" pointer-events="none">P</text>';
        }
        if (whole === 'absent' || whole === 'extraction') paths += `<path d="M5 5L55 55M55 5L5 55" stroke="${whole === 'extraction' ? RED : BLUE}" stroke-width="3.5" stroke-linecap="round" pointer-events="none"/>`;
        if (whole === 'fracture') paths += '<polyline points="22,6 35,18 24,29 36,41 28,54" fill="none" stroke="#e11d1d" stroke-width="3" stroke-linejoin="round" pointer-events="none"/>';

        const appliance = state.appliance;
        if (appliance?.startsWith('prosthesis_')) {
            const anterior = sameAppliance(state, previous), siguiente = sameAppliance(state, next);
            const color = TOOL[appliance].color;
            const inicio = anterior ? -7 : 30, fin = siguiente ? 67 : 30;
            const trazo = appliance.startsWith('prosthesis_removable') ? 'stroke-dasharray="7 5"' : '';
            paths += `<path d="M${inicio} 16H${fin}M${inicio} 44H${fin}" ${trazo} stroke="${color}" stroke-width="3" fill="none" pointer-events="none"/>`;
            paths += anterior && siguiente
                ? `<path d="M19 20L41 40M41 20L19 40" stroke="${BLUE}" stroke-width="3.5" stroke-linecap="round" pointer-events="none"/>`
                : `<circle cx="30" cy="30" r="14" stroke="${color}" stroke-width="3" fill="none" pointer-events="none"/>`;
        }
        if (appliance === 'ortho') paths += `<path d="M0 30H60" stroke="${BLUE}" stroke-width="2" pointer-events="none"/><rect x="23" y="23" width="14" height="14" fill="#fff" stroke="${BLUE}" stroke-width="2" pointer-events="none"/><path d="M30 26V34M26 30H34" stroke="${BLUE}" stroke-width="1.5" pointer-events="none"/>`;
        return `<svg viewBox="0 -3 60 67" class="tooth-symbol" aria-hidden="true">${paths}</svg>`;
    }

    function toothType(position) {
        if (Number(position[0]) >= 5 && Number(position[1]) >= 4) return 'Molar';
        switch (position[1]) {
            case '1':
            case '2':
                return 'Incisivo';
            case '3':
                return 'Canino';
            case '4':
            case '5':
                return 'Premolar';
            case '6':
            case '7':
            case '8':
                return 'Molar';
            default:
                throw new RangeError(`La posición dental "${position}" no tiene un tipo de imagen asociado.`);
        }
    }

    function previewOverlay(position, state, type) {
        const bounds = {
            Incisivo: { x: 16, y: 15, width: 68, height: 73 },
            Canino: { x: 12, y: 9, width: 72, height: 77 },
            Premolar: { x: 14, y: 12, width: 70, height: 80 },
            Molar: { x: 12, y: 9, width: 84, height: 103 }
        }[type];
        const { x, y, width, height } = bounds;
        const centerX = x + width / 2;
        const markings = [];

        for (const [surface, key] of Object.entries(state.surfaces)) {
            const point = {
                O: [centerX, y + height * .16],
                M: [x + width * .16, y + height * .52],
                D: [x + width * .84, y + height * .52],
                V: [centerX, y + height * .52],
                L: [centerX, y + height * .82]
            }[surface];
            const [px, py] = point;
            const badRestoration = key === 'filling_bad';
            const fill = badRestoration ? BLUE : (TOOL[key]?.color || BLUE);
            const stroke = badRestoration ? RED : '#fff';
            const label = TOOL[key]?.label || key;
            markings.push(`<g><title>${label} — ${SURF[surface]}</title><circle cx="${px}" cy="${py}" r="6.8" fill="${fill}" stroke="${stroke}" stroke-width="${badRestoration ? 2 : 1.5}"/><text x="${px}" y="${py + 2}" text-anchor="middle" fill="#fff" font-size="5.5" font-weight="800" pointer-events="none">${surface}</text></g>`);
        }

        if (state.whole === 'crown_good' || state.whole === 'crown_bad') {
            const color = TOOL[state.whole].color;
            markings.push(`<rect x="${x + 2}" y="${y + 2}" width="${width - 4}" height="${height - 4}" rx="15" fill="${color}" fill-opacity=".12" stroke="${color}" stroke-width="2.5"/>`);
        }
        if (state.whole === 'crown_indicated' || state.whole === 'crown_done' ||
            wholeMarksIncludes(state, 'crown_indicated') || wholeMarksIncludes(state, 'crown_done')) {
            const key = state.whole === 'crown_indicated' || state.whole === 'crown_done'
                ? state.whole
                : state.wholeMarks.find((item) => item === 'crown_indicated' || item === 'crown_done');
            const color = key === 'crown_indicated' ? RED : BLUE;
            markings.push(`<circle cx="${centerX}" cy="${y + height * .48}" r="${Math.min(width, height) * .32}" fill="${color}" fill-opacity=".12" stroke="${color}" stroke-width="3"/>`);
        }
        if (state.whole === 'endodontic_indicated' || state.whole === 'endodontic_done' ||
            wholeMarksIncludes(state, 'endodontic_indicated') || wholeMarksIncludes(state, 'endodontic_done')) {
            const key = state.whole === 'endodontic_indicated' || state.whole === 'endodontic_done'
                ? state.whole
                : state.wholeMarks.find((item) => item === 'endodontic_indicated' || item === 'endodontic_done');
            const color = key === 'endodontic_indicated' ? RED : BLUE;
            markings.push(`<path d="M${centerX} ${y - 4}L${x + width + 4} ${y + height + 3}H${x - 4}Z" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`);
        }
        if (state.whole === 'abscess' || wholeMarksIncludes(state, 'abscess')) {
            const point = state.abscessPosition ?? { x: centerX, y: y + height * .86 };
            markings.push(`<circle cx="${point.x}" cy="${point.y}" r="10" fill="${RED}" fill-opacity=".35" stroke="${RED}" stroke-width="2"/>`);
        }
        if (state.customConditions.length) {
            markings.push(`<circle cx="${x + width * .82}" cy="${y + height * .14}" r="8" fill="#F9A825" stroke="#fff" stroke-width="2"/><text x="${x + width * .82}" y="${y + height * .14 + 2.5}" text-anchor="middle" font-size="7" font-weight="800" fill="#263238">P</text>`);
        }
        if (state.whole === 'fracture') {
            markings.push(`<path d="M${centerX + 4} ${y + 4}L${centerX - 5} ${y + height * .32}L${centerX + 5} ${y + height * .48}L${centerX - 5} ${y + height * .68}" fill="none" stroke="${RED}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`);
        }
        if (state.whole === 'absent' || state.whole === 'extraction') {
            const color = TOOL[state.whole].color;
            markings.push(`<path d="M${x} ${y}L${x + width} ${y + height}M${x + width} ${y}L${x} ${y + height}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M${x} ${y}L${x + width} ${y + height}M${x + width} ${y}L${x} ${y + height}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>`);
        }
        if (state.appliance?.startsWith('prosthesis_')) {
            const removable = state.appliance.startsWith('prosthesis_removable');
            const color = TOOL[state.appliance].color;
            const centro = y + height * .75;
            markings.push(`<path d="M${x} ${centro - 9}H${x + width}M${x} ${centro + 9}H${x + width}" fill="none" stroke="${color}" stroke-width="3" ${removable ? 'stroke-dasharray="5 5"' : ''}/>`);
        }
        if (state.appliance === 'ortho') {
            const wireY = y + height * .56;
            markings.push(`<path d="M${x - 3} ${wireY}H${x + width + 3}" fill="none" stroke="#fff" stroke-width="5"/><path d="M${x - 3} ${wireY}H${x + width + 3}" fill="none" stroke="${BLUE}" stroke-width="2.5"/><rect x="${centerX - 5}" y="${wireY - 5}" width="10" height="10" rx="2" fill="#fff" stroke="${BLUE}" stroke-width="2"/>`);
        }

        return `<svg class="preview-overlay" viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true">${markings.join('')}</svg>`;
    }

    function mount(root, { palette, preview, initialData = [], imageBasePath = 'dientes/' } = {}) {
        if (!(root instanceof HTMLElement)) throw new TypeError('Odontogram.mount requiere el elemento del odontograma.');
        if (!(palette instanceof HTMLElement) || !(preview instanceof HTMLElement)) {
            throw new TypeError('Odontogram.mount requiere los elementos de la paleta y la vista previa.');
        }
        if (typeof imageBasePath !== 'string' || imageBasePath.trim() === '') {
            throw new TypeError('Odontogram.mount requiere una ruta válida para la carpeta de imágenes.');
        }
        const imagePath = `${imageBasePath.replace(/\/+$/, '')}/`;
        const states = new Map();
        let temporal = false, posiciones = POSITIONS;
        let current = null, selectedTool = null, editable = false, pendingAppliance = null;
        const rows = [UP, LOW].map((order) => {
            const row = document.createElement('div');
            row.className = 'tooth-row';
            root.appendChild(row);
            return [row, order];
        });

        function setData(data, usarTemporal = temporal) {
            if (!Array.isArray(data)) throw new TypeError('Odontogram.setData requiere un arreglo de dientes.');
            const arcadas = usarTemporal ? [TEMP_UP, TEMP_LOW] : [UP, LOW];
            const nuevasPosiciones = arcadas.flat();
            data.forEach((tooth) => {
                if (!tooth || typeof tooth !== 'object') {
                    throw new TypeError('Cada diente debe ser un objeto con una posición válida.');
                }
                if (!nuevasPosiciones.includes(String(tooth.position ?? ''))) {
                    throw new RangeError(`La posición dental "${tooth.position ?? ''}" no pertenece al odontograma.`);
                }
            });
            temporal = usarTemporal;
            posiciones = nuevasPosiciones;
            root.classList.toggle('odontograma-temporal', temporal);
            rows.forEach((fila, indice) => { fila[1] = arcadas[indice]; });
            states.clear();
            posiciones.forEach((position) => states.set(position, fresh()));
            data.forEach((tooth) => {
                const position = String(tooth.position);
                states.set(position, normalizeTooth(tooth));
            });
            current = null;
            pendingAppliance = null;
            render();
            renderPreview();
        }

        function render() {
            rows.forEach(([element, order]) => {
                element.innerHTML = order.map((position, index) => {
                    const state = states.get(position);
                    const inicio = position === pendingAppliance;
                    const visible = inicio ? { ...state, appliance: selectedTool } : state;
                    return `<button type="button" class="tooth${position === current ? ' active' : ''}${inicio ? ' bridge-start' : ''}" data-p="${position}" aria-label="Diente ${position}" aria-pressed="${position === current}"><span class="tn">${position}</span>${toothSVG(position, visible, states.get(order[index - 1]), states.get(order[index + 1]))}</button>`;
                }).join('');
            });
        }

        function renderPreview() {
            if (!current) {
                preview.innerHTML = '<p class="text-muted mb-0">Selecciona un diente para ver su detalle.</p>';
                return;
            }
            const state = states.get(current);
            const findings = [state.whole, state.appliance, ...state.wholeMarks].filter(Boolean).map((key) => TOOL[key]?.label)
                .filter(Boolean)
                .concat(Object.entries(state.surfaces).filter(([, key]) => key).map(([surface, key]) => `${TOOL[key].label} (${SURF[surface]})`))
                .concat(state.customConditions.map((item) => `Padecimiento personalizado: ${item.description}`));
            const type = toothType(current);
            const title = document.createElement('strong');
            title.className = 'preview-title';
            title.textContent = `Diente ${current} · ${type}`;
            const image = document.createElement('img');
            image.className = 'preview-tooth';
            image.src = `${imagePath}${type}.png`;
            image.alt = `${type} correspondiente al diente ${current}`;
            const imageFrame = document.createElement('span');
            const hasAbscess = state.whole === 'abscess' || wholeMarksIncludes(state, 'abscess');
            imageFrame.className = `preview-image-frame${hasAbscess && editable ? ' abscess-position-picker' : ''}`;
            imageFrame.append(image);
            imageFrame.insertAdjacentHTML('beforeend', previewOverlay(current, state, type));
            if (hasAbscess && editable) {
                imageFrame.addEventListener('click', (event) => {
                    if (!editable) return;
                    const bounds = imageFrame.getBoundingClientRect();
                    if (!bounds.width || !bounds.height) return;
                    state.abscessPosition = {
                        x: Math.round(Math.max(0, Math.min(100, (event.clientX - bounds.left) / bounds.width * 100))),
                        y: Math.round(Math.max(0, Math.min(200, (event.clientY - bounds.top) / bounds.height * 200)))
                    };
                    render();
                    renderPreview();
                    root.dispatchEvent(new CustomEvent('abscesspositionchanged', {
                        detail: { position: current, abscessPosition: { ...state.abscessPosition } }
                    }));
                });
            }
            const list = document.createElement('ul');
            list.className = 'preview-list';
            const previewFindings = findings.length ? [...findings] : ['Sin marcas gráficas'];
            if (hasAbscess && editable) previewFindings.push('Absceso: pulsa la imagen para ubicar la marca roja.');
            previewFindings.forEach((finding) => {
                const item = document.createElement('li');
                item.textContent = finding;
                list.appendChild(item);
            });
            preview.replaceChildren(title, imageFrame, list);
        }

        function renderPalette() {
            palette.innerHTML = TOOLS.map((tool) => `<button type="button" class="btn btn-sm btn-outline-secondary tool-chip${selectedTool === tool.key ? ' active' : ''}" data-tool="${tool.key}" aria-pressed="${selectedTool === tool.key}" style="--c:${tool.color}"><i aria-hidden="true"></i>${tool.label}</button>`).join('')
                + `<button type="button" class="btn btn-sm btn-outline-secondary tool-chip${selectedTool === 'clear' ? ' active' : ''}" data-tool="clear" aria-pressed="${selectedTool === 'clear'}">Borrar diente</button>`;
        }

        function onPaletteClick(event) {
            const button = event.target.closest('[data-tool]');
            if (!editable || !button || !palette.contains(button)) return;
            selectedTool = selectedTool === button.dataset.tool ? null : button.dataset.tool;
            if (pendingAppliance) {
                pendingAppliance = null;
                render();
                root.dispatchEvent(new CustomEvent('dienteseleccionado', {
                    detail: { position: current, afectados: [], pendiente: false }
                }));
            }
            renderPalette();
        }

        function onRootClick(event) {
            const button = event.target.closest('.tooth[data-p]');
            if (!button || !root.contains(button)) return;
            const position = button.dataset.p, state = states.get(position);
            let afectados = selectedTool ? [position] : [];
            current = position;
            if (selectedTool === 'clear') {
                states.set(position, fresh());
            } else if (selectedTool) {
                const tool = TOOL[selectedTool];
                const toggle = (object, key, value) => { object[key] = object[key] === value ? null : value; };
                if (tool.scope === 'whole') {
                    if (['endodontic_indicated', 'endodontic_done', 'crown_indicated', 'crown_done', 'abscess'].includes(selectedTool)) {
                        const activo = state.wholeMarks.includes(selectedTool) || state.whole === selectedTool;
                        const grupo = selectedTool.split('_')[0];
                        state.wholeMarks = state.wholeMarks.filter((key) => key.split('_')[0] !== grupo);
                        if (state.whole?.split('_')[0] === grupo) state.whole = null;
                        if (!activo) state.wholeMarks.push(selectedTool);
                        else if (selectedTool === 'abscess') state.abscessPosition = null;
                    } else {
                        toggle(state, 'whole', selectedTool);
                    }
                }
                else if (tool.scope === 'appliance') {
                    if (selectedTool.startsWith('prosthesis_')) {
                        const inicio = posiciones.indexOf(pendingAppliance);
                        const fin = posiciones.indexOf(position);
                        const mitad = posiciones.length / 2;
                        if (inicio < 0 || inicio === fin || Math.floor(inicio / mitad) !== Math.floor(fin / mitad)) {
                            pendingAppliance = position;
                            afectados = [];
                        } else {
                            afectados = posiciones.slice(Math.min(inicio, fin), Math.max(inicio, fin) + 1);
                            const borrar = afectados.every((pieza) => states.get(pieza).appliance === selectedTool);
                            for (const pieza of afectados) states.get(pieza).appliance = borrar ? null : selectedTool;
                            pendingAppliance = null;
                        }
                    } else {
                        toggle(state, 'appliance', selectedTool);
                    }
                }
                else if (tool.scope === 'custom') {
                    const description = window.prompt('Describe el padecimiento personalizado:');
                    if (description && description.trim()) {
                        state.customConditions = [{ ...state.customConditions[0], description: description.trim() }, ...state.customConditions.slice(1)];
                    } else afectados = [];
                }
                else {
                    const face = event.target.closest('.surf')?.dataset.s || 'O';
                    const surface = selectedTool.startsWith('sealant') ? 'O' : face;
                    if (state.surfaces[surface] === selectedTool) delete state.surfaces[surface];
                    else state.surfaces[surface] = selectedTool;
                }
            }
            render();
            renderPreview();
            root.dispatchEvent(new CustomEvent('dienteseleccionado', {
                detail: { position, afectados, pendiente: Boolean(pendingAppliance) }
            }));
        }

        function onClearClick() {
            if (!editable || !confirm('¿Limpiar todas las marcas de esta versión?')) return;
            setData([]);
            selectedTool = null;
            renderPalette();
            root.dispatchEvent(new CustomEvent('dienteseleccionado', { detail: null }));
        }

        palette.addEventListener('click', onPaletteClick);
        root.addEventListener('click', onRootClick);
        const clearButton = root.closest('.odontogram-app')?.querySelector('[data-odontogram-clear]') || null;
        clearButton?.addEventListener('click', onClearClick);
        renderPalette();
        setData(initialData);

        return {
            getData() {
                return posiciones.map((position) => {
                    const state = states.get(position);
                    return {
                        position,
                        whole: state.whole,
                        appliance: state.appliance,
                        surfaces: { ...state.surfaces },
                        wholeMarks: [...state.wholeMarks],
                        customConditions: [...state.customConditions],
                        abscessPosition: state.abscessPosition ? { ...state.abscessPosition } : null,
                        statuses: statusesOf(state)
                    };
                });
            },
            setData,
            puentePendiente() { return Boolean(pendingAppliance); },
            setCustomConditions(position, condiciones) {
                states.get(position).customConditions = condiciones;
                render();
                renderPreview();
            },
            setEditable(value) {
                editable = value;
                selectedTool = null;
                const limpiarInicio = Boolean(pendingAppliance);
                pendingAppliance = null;
                if (limpiarInicio) render();
                palette.hidden = !value;
                renderPalette();
                renderPreview();
            },
            clear: onClearClick,
            destroy() {
                palette.removeEventListener('click', onPaletteClick);
                root.removeEventListener('click', onRootClick);
                clearButton?.removeEventListener('click', onClearClick);
                root.replaceChildren();
                palette.replaceChildren();
                preview.replaceChildren();
            }
        };
    }

    function leerObservacion(texto = '') {
        const prefijo = texto.match(/^@odontograma:v[12]:/)?.[0];
        if (prefijo) {
            try {
                const contenido = JSON.parse(texto.slice(prefijo.length));
                if (Array.isArray(contenido) && typeof contenido[3] === 'string') {
                    const [whole, appliance, surfaces, nota, wholeMarks, customConditions, abscessPosition] = contenido;
                    return { whole, appliance, surfaces, nota, wholeMarks, customConditions, abscessPosition };
                }
                if (contenido && typeof contenido.nota === 'string') return contenido;
            } catch { /* Conservar la observación previa si no es un registro de marcas válido. */ }
        }
        return { nota: texto };
    }

    function imprimir(dientes) {
        const seccion = document.createElement('section');
        const titulo = document.createElement('h2');
        const temporal = dientes.some(({ numeroDiente }) => /^[5-8]/.test(numeroDiente));
        titulo.textContent = 'Odontograma · Dentición ' + (temporal ? 'temporal' : 'permanente');
        seccion.append(titulo);
        const estados = new Map(dientes.map((diente) => [
            diente.numeroDiente, normalizeTooth(leerObservacion(diente.observacion ?? ''))
        ]));
        for (const arcada of temporal ? [TEMP_UP, TEMP_LOW] : [UP, LOW]) {
            const fila = document.createElement('div');
            fila.className = 'ficha-arcada';
            arcada.forEach((posicion, indice) => {
                const pieza = document.createElement('div');
                pieza.className = 'ficha-diente';
                pieza.textContent = posicion;
                pieza.insertAdjacentHTML('beforeend', toothSVG(posicion, estados.get(posicion) ?? fresh(),
                    estados.get(arcada[indice - 1]), estados.get(arcada[indice + 1])));
                fila.append(pieza);
            });
            seccion.append(fila);
        }
        const detalles = dientes.filter((diente) => diente.observacion || (diente.estadoDentalNombre && diente.estadoDentalNombre !== 'Sano'));
        if (detalles.length) {
            const texto = document.createElement('p');
            texto.textContent = detalles.map((diente) => {
                const datos = leerObservacion(diente.observacion ?? '');
                const estado = estados.get(diente.numeroDiente);
                const marcas = new Set(statusesOf(estado).map((marca) => TOOL[marca]?.label));
                return [diente.numeroDiente, diente.estadoDentalNombre, ...marcas, ...estado.customConditions.map(item => item.description), datos.nota]
                    .filter(Boolean).join(' · ');
            }).join('\n');
            seccion.append(texto);
        }
        return seccion;
    }

    window.Odontogram = Object.freeze({ mount, leerObservacion, imprimir, tools: Object.values(TOOL) });

    const root = document.querySelector('[data-odontogram]');
    if (root) {
        window.odontogram = mount(root, {
            palette: document.querySelector('[data-odontogram-palette]'),
            preview: document.querySelector('[data-odontogram-preview]'),
            imageBasePath: 'odontograma/dientes/'
        });
    }
})();
