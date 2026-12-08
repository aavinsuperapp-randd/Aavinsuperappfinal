// qc-macs-export.js — Shared PDF & Excel export for QC MACS Overview result table
// Non-invasive add-on: reads the currently filtered table data (window._filteredMacsReadings)
// without altering any API fetching or existing dashboard logic.

(function () {
  function notify(message, type) {
    if (typeof showToast === 'function') {
      showToast(message, type);
    } else {
      alert(message);
    }
  }

  function getPortalLabel() {
    const path = window.location.pathname.toLowerCase();
    if (path.includes('/eo/')) return 'EO Portal';
    if (path.includes('/gm/')) return 'GM Portal';
    if (path.includes('/pi-agm/')) return 'P&I AGM Portal';
    if (path.includes('/qc-agm/')) return 'QC AGM Portal';
    if (path.includes('/qc-worker/')) return 'QC Lab Portal';
    return 'AAVIN Portal';
  }

  function isQcWorkerPage() {
    return window.location.pathname.toLowerCase().includes('/qc-worker/');
  }

  function getExportMeta() {
    const dateSelect = document.getElementById('macs-date-select');
    const periodSelect = document.getElementById('macs-period-select');
    const routeSelect = document.getElementById('macs-route-filter');
    const searchInput = document.getElementById('macs-search-input');

    const dateVal = dateSelect ? dateSelect.value : '';
    const dateLabel = (dateSelect && dateSelect.selectedOptions && dateSelect.selectedOptions[0])
      ? dateSelect.selectedOptions[0].textContent.trim()
      : (dateVal || 'N/A');

    const periodVal = periodSelect ? periodSelect.value : 'both';
    const periodLabel = (periodSelect && periodSelect.selectedOptions && periodSelect.selectedOptions[0])
      ? periodSelect.selectedOptions[0].textContent.trim()
      : periodVal;

    const routeVal = routeSelect ? routeSelect.value : 'all';
    const routeLabel = (routeSelect && routeSelect.selectedOptions && routeSelect.selectedOptions[0])
      ? routeSelect.selectedOptions[0].textContent.trim().replace(/^🛣️\s*/, '')
      : 'All Routes';

    const searchQuery = searchInput ? searchInput.value.trim() : '';

    return {
      portalLabel: getPortalLabel(),
      dateVal: dateVal || 'date',
      dateLabel,
      periodVal: periodVal || 'both',
      periodLabel,
      routeVal,
      routeLabel,
      searchQuery,
      generatedAt: new Date().toLocaleString('en-IN')
    };
  }

  function getRouteName(item) {
    if (typeof getItemRouteName === 'function') {
      return getItemRouteName(item);
    }
    if (item.route_name) return item.route_name;
    if (item.bmc_routes && item.bmc_routes.name) return item.bmc_routes.name;
    if (item.route) return item.route;
    return 'Unassigned Route';
  }

  function toNumOrDash(val) {
    if (val === null || val === undefined || val === '') return '-';
    const n = Number(val);
    return Number.isFinite(n) ? n : '-';
  }

  function extractRowValues(item, qcWorkerMode) {
    const w = item.worker || {};
    const macsLit = item.macs?.quantity_liters ?? w.raw?.macs_quantity_liters ?? item.raw_data?.macs_quantity_liters;
    const macsKg = item.macs?.quantity_kg ?? (macsLit ? parseFloat((macsLit * 1.03).toFixed(2)) : null);
    const macsFat = w.fat ?? item.macs?.fat;
    const macsSnf = w.snf ?? item.macs?.snf;
    const hasMacs = macsLit !== null && macsLit !== undefined;

    const macsText = hasMacs
      ? `${macsLit} L (${macsKg ?? '-'} KG)\nF: ${macsFat ?? '-'}% | S: ${macsSnf ?? '-'}%`
      : '-';

    const spot = item.spot || {};
    let spotFat = null;
    let spotSnf = null;
    let hasSpot = false;
    if (qcWorkerMode) {
      hasSpot = Boolean(spot.visited);
      spotFat = spot.fat ?? null;
      spotSnf = spot.snf ?? null;
    } else {
      spotFat = (spot.fat !== null && spot.fat !== undefined && !isNaN(parseFloat(spot.fat))) ? parseFloat(spot.fat) : null;
      spotSnf = (spot.snf !== null && spot.snf !== undefined && !isNaN(parseFloat(spot.snf))) ? parseFloat(spot.snf) : null;
      hasSpot = Boolean(spot.visited || spotFat !== null || spotSnf !== null);
    }

    const spotText = hasSpot
      ? `${spot.quantity_liters ?? '-'} L (${spot.quantity_kg ?? '-'} KG)\nF: ${spotFat !== null ? spotFat : '-'}% | S: ${spotSnf !== null ? spotSnf : '-'}%`
      : '-';

    const diary = item.diary || {};
    let diaryFat = null;
    let diarySnf = null;
    let hasDiary = false;
    if (qcWorkerMode) {
      const validFat = diary.fat !== undefined && diary.fat !== null && diary.fat !== 'undefined' && !isNaN(parseFloat(diary.fat));
      const validSnf = diary.snf !== undefined && diary.snf !== null && diary.snf !== 'undefined' && !isNaN(parseFloat(diary.snf));
      hasDiary = Boolean(diary.recorded && (validFat || validSnf));
      diaryFat = validFat ? parseFloat(diary.fat) : null;
      diarySnf = validSnf ? parseFloat(diary.snf) : null;
    } else {
      diaryFat = (diary.fat !== null && diary.fat !== undefined && !isNaN(parseFloat(diary.fat))) ? parseFloat(diary.fat) : null;
      diarySnf = (diary.snf !== null && diary.snf !== undefined && !isNaN(parseFloat(diary.snf))) ? parseFloat(diary.snf) : null;
      hasDiary = Boolean(diary.recorded || diaryFat !== null || diarySnf !== null);
    }

    const diaryText = hasDiary
      ? `${diary.quantity_liters ?? '-'} L (${diary.quantity_kg ?? '-'} KG)\nF: ${diaryFat !== null ? diaryFat : '-'}% | S: ${diarySnf !== null ? diarySnf : '-'}%`
      : '-';

    let fatDiff = null;
    let snfDiff = null;
    let diffText = '-';
    if (qcWorkerMode) {
      if (hasDiary && item.fat_diff !== null && item.fat_diff !== undefined && item.snf_diff !== null && item.snf_diff !== undefined) {
        const fDiffSign = item.fat_diff > 0 ? `+${item.fat_diff}` : item.fat_diff;
        const sDiffSign = item.snf_diff > 0 ? `+${item.snf_diff}` : item.snf_diff;
        fatDiff = item.fat_diff;
        snfDiff = item.snf_diff;
        diffText = `FAT: ${fDiffSign} | SNF: ${sDiffSign}`;
      }
    } else {
      const macsFatNum = (macsFat !== null && macsFat !== undefined && macsFat !== '' && !isNaN(parseFloat(macsFat))) ? parseFloat(macsFat) : null;
      const macsSnfNum = (macsSnf !== null && macsSnf !== undefined && macsSnf !== '' && !isNaN(parseFloat(macsSnf))) ? parseFloat(macsSnf) : null;

      fatDiff = (macsFatNum !== null && diaryFat !== null)
        ? Math.abs(parseFloat((macsFatNum - diaryFat).toFixed(2)))
        : null;
      snfDiff = (macsSnfNum !== null && diarySnf !== null)
        ? Math.abs(parseFloat((macsSnfNum - diarySnf).toFixed(2)))
        : null;

      if (fatDiff !== null && snfDiff !== null) {
        diffText = `FAT: ${fatDiff}% | SNF: ${snfDiff}%`;
      } else if (fatDiff !== null) {
        diffText = `FAT: ${fatDiff}%`;
      } else if (snfDiff !== null) {
        diffText = `SNF: ${snfDiff}%`;
      }
    }

    return {
      route: getRouteName(item),
      bmcCode: item.bmc_code || '-',
      bmcName: item.bmc_name || 'N/A',
      macsLit: hasMacs ? toNumOrDash(macsLit) : '-',
      macsKg: hasMacs ? toNumOrDash(macsKg) : '-',
      macsFat: hasMacs ? toNumOrDash(macsFat) : '-',
      macsSnf: hasMacs ? toNumOrDash(macsSnf) : '-',
      macsText,
      spotLit: hasSpot ? toNumOrDash(spot.quantity_liters) : '-',
      spotKg: hasSpot ? toNumOrDash(spot.quantity_kg) : '-',
      spotFat: hasSpot ? toNumOrDash(spotFat) : '-',
      spotSnf: hasSpot ? toNumOrDash(spotSnf) : '-',
      spotText,
      diaryLit: hasDiary ? toNumOrDash(diary.quantity_liters) : '-',
      diaryKg: hasDiary ? toNumOrDash(diary.quantity_kg) : '-',
      diaryFat: hasDiary ? toNumOrDash(diaryFat) : '-',
      diarySnf: hasDiary ? toNumOrDash(diarySnf) : '-',
      diaryText,
      fatDiff: toNumOrDash(fatDiff),
      snfDiff: toNumOrDash(snfDiff),
      diffText
    };
  }

  function groupReadingsByRoute(readings) {
    const groups = {};
    readings.forEach(item => {
      const rName = getRouteName(item);
      if (!groups[rName]) groups[rName] = [];
      groups[rName].push(item);
    });
    return groups;
  }

  function getSortedRouteNames(groups) {
    return Object.keys(groups).sort((a, b) => {
      if (a === 'Unassigned Route') return 1;
      if (b === 'Unassigned Route') return -1;
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
  }

  function sanitizeFilenamePart(str) {
    return String(str || '').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  }

  function getFilteredReadings() {
    if (!Array.isArray(window._filteredMacsReadings) || window._filteredMacsReadings.length === 0) {
      return [];
    }
    return window._filteredMacsReadings;
  }

  window.exportMacsReadingsPdf = function () {
    const readings = getFilteredReadings();
    if (readings.length === 0) {
      notify('No MACS readings available in the result table to download.', 'error');
      return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
      notify('PDF generator library is not loaded yet. Please refresh and try again.', 'error');
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'mm', 'a4');
    if (typeof doc.autoTable !== 'function') {
      notify('PDF table plugin is not loaded yet. Please refresh and try again.', 'error');
      return;
    }

    const meta = getExportMeta();
    const qcWorkerMode = isQcWorkerPage();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const colCount = 6;

    // Header Banner
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 28, 'F');
    doc.setFillColor(2, 132, 199);
    doc.rect(0, 27, pageWidth, 1.5, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13.5);
    doc.setFont('helvetica', 'bold');
    doc.text('Aavin Aayvu', 12, 10);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(56, 189, 248);
    doc.text("MADURAI DISTRICT CO-OPERATIVE MILK PRODUCER'S UNION LTD", 12, 16.5);

    doc.setFontSize(8.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(203, 213, 225);
    const searchPart = meta.searchQuery ? `  |  Search: "${meta.searchQuery}"` : '';
    doc.text(
      `Date: ${meta.dateLabel}  |  Period: ${meta.periodLabel}  |  Route: ${meta.routeLabel}${searchPart}  |  Total BMCs: ${readings.length}`,
      12,
      23
    );
    doc.text(`Generated: ${meta.generatedAt}`, pageWidth - 12, 23, { align: 'right' });

    const groups = groupReadingsByRoute(readings);
    const sortedRoutes = getSortedRouteNames(groups);
    const tableBody = [];

    sortedRoutes.forEach(rName => {
      const groupItems = groups[rName];
      tableBody.push([
        {
          content: `Route: ${rName} (${groupItems.length} BMC${groupItems.length !== 1 ? 's' : ''})`,
          colSpan: colCount,
          styles: {
            fillColor: [30, 41, 59],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 8.5,
            halign: 'left'
          }
        }
      ]);

      groupItems.forEach(item => {
        const row = extractRowValues(item, qcWorkerMode);
        tableBody.push([
          row.bmcCode,
          row.bmcName,
          row.macsText,
          row.spotText,
          row.diaryText,
          row.diffText
        ]);
      });
    });

    const headRow = [['BMC Code', 'BMC Name', 'MACS Result', 'Spot Analyzer', 'Diary Result', 'Difference']];

    const columnStyles = {
      0: { cellWidth: 22, fontStyle: 'bold' },
      1: { cellWidth: 61, fontStyle: 'bold' },
      2: { cellWidth: 48 },
      3: { cellWidth: 48 },
      4: { cellWidth: 48 },
      5: { cellWidth: 46 }
    };

    doc.autoTable({
      startY: 33,
      showHead: 'firstPage',
      head: headRow,
      body: tableBody,
      theme: 'grid',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        halign: 'left'
      },
      styles: {
        fontSize: 8,
        cellPadding: 2.8,
        valign: 'middle',
        textColor: [15, 23, 42],
        lineColor: [226, 232, 240],
        lineWidth: 0.2
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      },
      columnStyles,
      margin: { top: 12, left: 12, right: 12, bottom: 16 }
    });

    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setDrawColor(226, 232, 240);
      doc.line(12, pageHeight - 12, pageWidth - 12, pageHeight - 12);
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text("Madurai District Co-operative Milk Producer's Union Ltd (AAVIN)", 12, pageHeight - 7);
      doc.text(`Page ${i} of ${pageCount}`, pageWidth - 12, pageHeight - 7, { align: 'right' });
    }

    const filename = `AAVIN_QC_MACS_Readings_${sanitizeFilenamePart(meta.dateVal)}_${sanitizeFilenamePart(meta.periodVal)}.pdf`;
    doc.save(filename);
    notify('PDF downloaded successfully!', 'success');
  };

  window.exportMacsReadingsExcel = function () {
    const readings = getFilteredReadings();
    if (readings.length === 0) {
      notify('No MACS readings available in the result table to download.', 'error');
      return;
    }

    if (typeof XLSX === 'undefined') {
      notify('Excel export library is not loaded yet. Please refresh and try again.', 'error');
      return;
    }

    const meta = getExportMeta();
    const qcWorkerMode = isQcWorkerPage();
    const lastCol = 17;

    const searchPart = meta.searchQuery ? ` | Search: "${meta.searchQuery}"` : '';
    const aoa = [
      ["MADURAI DISTRICT CO-OPERATIVE MILK PRODUCER'S UNION LTD — QC MACS READINGS OVERVIEW"],
      [`Portal: ${meta.portalLabel} | Date: ${meta.dateLabel} | Period: ${meta.periodLabel} | Route: ${meta.routeLabel}${searchPart} | Total BMCs: ${readings.length} | Generated: ${meta.generatedAt}`],
      []
    ];

    const groupHeaderRow = [
      'S.No', 'Route', 'BMC Code', 'BMC Name',
      'MACS Result', '', '', '',
      'Spot Analyzer', '', '', '',
      'Diary Result', '', '', '',
      'Difference', ''
    ];
    const subHeaderRow = [
      '', '', '', '',
      'Liters (L)', 'KG', 'FAT %', 'SNF %',
      'Liters (L)', 'KG', 'FAT %', 'SNF %',
      'Liters (L)', 'KG', 'FAT %', 'SNF %',
      'FAT Diff %', 'SNF Diff %'
    ];

    aoa.push(groupHeaderRow);
    aoa.push(subHeaderRow);

    const groups = groupReadingsByRoute(readings);
    const sortedRoutes = getSortedRouteNames(groups);
    let serial = 1;

    sortedRoutes.forEach(rName => {
      groups[rName].forEach(item => {
        const row = extractRowValues(item, qcWorkerMode);
        const excelRow = [
          serial++,
          row.route,
          row.bmcCode,
          row.bmcName,
          row.macsLit,
          row.macsKg,
          row.macsFat,
          row.macsSnf,
          row.spotLit,
          row.spotKg,
          row.spotFat,
          row.spotSnf,
          row.diaryLit,
          row.diaryKg,
          row.diaryFat,
          row.diarySnf,
          row.fatDiff,
          row.snfDiff
        ];
        aoa.push(excelRow);
      });
    });

    const ws = XLSX.utils.aoa_to_sheet(aoa);

    const merges = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
      { s: { r: 3, c: 0 }, e: { r: 4, c: 0 } },
      { s: { r: 3, c: 1 }, e: { r: 4, c: 1 } },
      { s: { r: 3, c: 2 }, e: { r: 4, c: 2 } },
      { s: { r: 3, c: 3 }, e: { r: 4, c: 3 } },
      { s: { r: 3, c: 4 }, e: { r: 3, c: 7 } },
      { s: { r: 3, c: 8 }, e: { r: 3, c: 11 } },
      { s: { r: 3, c: 12 }, e: { r: 3, c: 15 } },
      { s: { r: 3, c: 16 }, e: { r: 3, c: 17 } }
    ];
    ws['!merges'] = merges;

    const cols = [
      { wch: 6 },  // S.No
      { wch: 20 }, // Route
      { wch: 12 }, // BMC Code
      { wch: 30 }, // BMC Name
      { wch: 11 }, // MACS L
      { wch: 11 }, // MACS KG
      { wch: 10 }, // MACS FAT
      { wch: 10 }, // MACS SNF
      { wch: 11 }, // Spot L
      { wch: 11 }, // Spot KG
      { wch: 10 }, // Spot FAT
      { wch: 10 }, // Spot SNF
      { wch: 11 }, // Diary L
      { wch: 11 }, // Diary KG
      { wch: 10 }, // Diary FAT
      { wch: 10 }, // Diary SNF
      { wch: 11 }, // FAT Diff
      { wch: 11 }  // SNF Diff
    ];
    ws['!cols'] = cols;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'QC MACS Readings');

    const filename = `AAVIN_QC_MACS_Readings_${sanitizeFilenamePart(meta.dateVal)}_${sanitizeFilenamePart(meta.periodVal)}.xlsx`;
    XLSX.writeFile(wb, filename);
    notify(`Excel downloaded successfully! (${readings.length} records)`, 'success');
  };
})();
