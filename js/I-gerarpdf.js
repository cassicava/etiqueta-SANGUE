window.gerarEtiquetasPDF = function() {
    let totalEtiquetas = 0;
    state.pacientes.forEach(p => {
        tubosAtivos.forEach(tId => {
            totalEtiquetas += p[tId];
        });
    });

    if (totalEtiquetas === 0) {
        mostrarAlerta("Não existem etiquetas selecionadas. Adicione tubos aos pacientes antes de imprimir.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const cfg = configImpresso;

    const doc = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: [cfg.pageWidth, cfg.pageHeight]
    });

    const pacientesOrdenados = [...state.pacientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    let etiquetas = [];
    let marcadorPreenchido = true;

    pacientesOrdenados.forEach((p, idxPaciente) => {
        if (idxPaciente > 0) {
            marcadorPreenchido = !marcadorPreenchido;
        }

        tubosConfig.forEach(t => {
            if (tubosAtivos.includes(t.id)) {
                for (let i = 0; i < p[t.id]; i++) {
                    etiquetas.push({
                        paciente: p.nome,
                        nascimento: p.dataNascimento.replace('| ', '').trim(),
                        tuboNome: t.nome.toUpperCase(),
                        tuboCor: t.corRGB,
                        circuloPreenchido: marcadorPreenchido
                    });
                }
            }
        });
    });

    const labelsPorPagina = cfg.cols * cfg.rows;
    const pt2mm = 0.3527;

    etiquetas.forEach((etiq, index) => {
        const itemPage = index % labelsPorPagina;

        if (index > 0 && itemPage === 0) {
            doc.addPage();
        }

        const col = Math.floor(itemPage / cfg.rows);
        const row = itemPage % cfg.rows;

        const x = cfg.marginLeft + col * (cfg.labelWidth + cfg.gapX);
        const y = cfg.marginTop + row * (cfg.labelHeight + cfg.gapY);

        if (cfg.imprimirBorda) {
            doc.setDrawColor(0, 0, 0);
            const espessuraLinha = 0.3;
            doc.setLineWidth(espessuraLinha);
            doc.rect(
                x + (espessuraLinha / 2),
                y + (espessuraLinha / 2),
                cfg.labelWidth - espessuraLinha,
                cfg.labelHeight - espessuraLinha
            );
        }

        const fontNamePt = Math.min(15, Math.max(5, parseFloat(cfg.fontName) || 10));
        const fontDobPt = Math.min(15, Math.max(5, parseFloat(cfg.fontDob) || 9));
        const fontTypePt = Math.min(15, Math.max(5, parseFloat(cfg.fontType) || 9));

        const fnNameMm = fontNamePt * pt2mm;

        doc.setFontSize(fontNamePt);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(0, 0, 0);

        const larguraCaracNome = doc.getTextWidth("M");
        const recuoDoisCaracteresMm = larguraCaracNome * 2;
        const raioCirculoMm = Math.max(0.55, fnNameMm * 0.22);
        const espessuraBordaCirculoMm = Math.max(0.14, raioCirculoMm * 0.32);

        const baseNomeX = x + cfg.posNameX;
        const baseNomeY = y + cfg.posNameY;

        const centroCirculoX = baseNomeX + (larguraCaracNome * 0.5);
        const centroCirculoY = baseNomeY + (fnNameMm * 0.52);

        doc.saveGraphicsState();
        doc.setDrawColor(0, 0, 0);
        doc.setFillColor(0, 0, 0);
        doc.setLineWidth(espessuraBordaCirculoMm);
        doc.circle(centroCirculoX, centroCirculoY, raioCirculoMm, etiq.circuloPreenchido ? 'F' : 'S');
        doc.restoreGraphicsState();

        const nomeX = baseNomeX + recuoDoisCaracteresMm;
        const bordaDireitaEtiquetaX = x + cfg.labelWidth - cfg.padRight;
        const larguraUtilNome = Math.max(10, bordaDireitaEtiquetaX - nomeX);

        let linhasNome = doc.splitTextToSize(etiq.paciente, larguraUtilNome);
        if (linhasNome.length > 2) linhasNome = linhasNome.slice(0, 2);

        linhasNome.forEach((linha, i) => {
            doc.text(linha, nomeX, baseNomeY + (i * fnNameMm), { baseline: 'top' });
        });

        doc.setFontSize(fontDobPt);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(80, 80, 80);
        doc.text(etiq.nascimento, x + cfg.posDobX, y + cfg.posDobY, { baseline: 'top' });

        doc.setFontSize(fontTypePt);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(etiq.tuboCor[0], etiq.tuboCor[1], etiq.tuboCor[2]);
        doc.text(etiq.tuboNome, x + cfg.posTypeX, y + cfg.posTypeY, { baseline: 'top' });
    });

    const hoje = new Date();
    const dia = String(hoje.getDate()).padStart(2, '0');
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const ano = hoje.getFullYear();
    const nomePdf = `coleta dia ${dia}-${mes}-${ano} etiquetas.pdf`;

    doc.save(nomePdf);
};

window.gerarListaPDF = function() {
    if (!state.pacientes || state.pacientes.length === 0) {
        mostrarAlerta("Não existem pacientes para gerar a lista.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });

    let dataColeta = state.dataArquivo;
    if (!dataColeta || dataColeta === "--/--/----") {
        const hoje = new Date();
        dataColeta = `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(`Lista de Pacientes da coleta do dia ${dataColeta}`, 10, 15);

    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.5);
    doc.line(10, 19, 287, 19);

    const pacientesOrdenados = [...state.pacientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    let colunasDinamicas = ['Paciente', 'Nasc.'];
    tubosConfig.forEach(t => {
        if (tubosAtivos.includes(t.id)) colunasDinamicas.push(t.sigla);
    });
    colunasDinamicas.push('Total');

    const bodyData = pacientesOrdenados.map(p => {
        let totalTubos = 0;
        let linha = [p.nome, p.dataNascimento.replace('| ', '').trim()];

        tubosConfig.forEach(t => {
            if (tubosAtivos.includes(t.id)) {
                linha.push(p[t.id] > 0 ? p[t.id] : '-');
                totalTubos += p[t.id];
            }
        });

        linha.push(totalTubos > 0 ? totalTubos : '-');
        return linha;
    });

    let columnStylesConfig = {
        0: { cellWidth: 80 },
        1: { halign: 'center', cellWidth: 25 }
    };

    for (let i = 2; i < colunasDinamicas.length - 1; i++) {
        columnStylesConfig[i] = { halign: 'center' };
    }
    columnStylesConfig[colunasDinamicas.length - 1] = { halign: 'center', fontStyle: 'bold' };

    doc.autoTable({
        startY: 24,
        margin: { left: 10, right: 10 },
        head: [colunasDinamicas],
        body: bodyData,
        theme: 'grid',
        headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], halign: 'center', fontSize: 10 },
        columnStyles: columnStylesConfig,
        styles: { fontSize: 9, cellPadding: 2, textColor: [50, 50, 50] },
        alternateRowStyles: { fillColor: [248, 250, 252] }
    });

    const nomePdf = `lista_coleta_${dataColeta.replace(/\//g, '-')}.pdf`;
    doc.save(nomePdf);
};