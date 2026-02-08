document.addEventListener('DOMContentLoaded', () => {
    // --- State and Constants ---
    let records = JSON.parse(localStorage.getItem('bodyCompositionData')) || [];
    let currentTab = 'dashboard';
    let charts = {};

    const elements = {
        navLinks: document.querySelectorAll('.nav-links li'),
        tabContents: document.querySelectorAll('.tab-content'),
        tabTitle: document.getElementById('tab-title'),
        currentDate: document.getElementById('current-date'),
        btnAddData: document.getElementById('btn-add-data'),
        modalForm: document.getElementById('modal-form'),
        closeModals: document.querySelectorAll('.close-modal'),
        measurementForm: document.getElementById('measurement-form'),
        historyBody: document.getElementById('history-body'),
        latestStats: document.getElementById('latest-stats'),
        insightsList: document.getElementById('insights-list'),
        analysisMonth: document.getElementById('analysis-month'),
        comparisonResults: document.getElementById('comparison-results'),
        btnExportPdf: document.getElementById('btn-export-pdf'),
        btnExportCsv: document.getElementById('btn-export-csv'),
        btnBackup: document.getElementById('btn-backup'),
        btnRestore: document.getElementById('btn-restore'),
        restoreInput: document.getElementById('restore-input')
    };

    // --- Initialization ---
    function init() {
        updateCurrentDate();
        loadDashboard();
        setupEventListeners();

        // Set default analysis month to current
        const now = new Date();
        elements.analysisMonth.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }

    function updateCurrentDate() {
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        elements.currentDate.textContent = new Date().toLocaleDateString('pt-BR', options);
    }

    // --- UI/Tab Management ---
    function setupEventListeners() {
        // Tab switching
        elements.navLinks.forEach(link => {
            link.addEventListener('click', () => {
                const tab = link.getAttribute('data-tab');
                switchTab(tab);
            });
        });

        // Modal triggers
        elements.btnAddData.addEventListener('click', () => openModal());
        elements.closeModals.forEach(btn => btn.addEventListener('click', closeModal));

        // Form submission
        elements.measurementForm.addEventListener('submit', handleFormSubmit);

        // Analysis triggers
        elements.analysisMonth.addEventListener('change', loadAnalysis);

        // Exports
        elements.btnExportPdf.addEventListener('click', exportPDF);
        elements.btnExportCsv.addEventListener('click', exportCSV);

        // Backup & Restore
        elements.btnBackup.addEventListener('click', exportBackup);
        elements.btnRestore.addEventListener('click', () => elements.restoreInput.click());
        elements.restoreInput.addEventListener('change', restoreBackup);

        // Close modal on outside click
        window.onclick = (event) => {
            if (event.target == elements.modalForm) closeModal();
        };
    }

    function switchTab(tabId) {
        currentTab = tabId;

        // Update Nav
        elements.navLinks.forEach(link => {
            link.classList.toggle('active', link.getAttribute('data-tab') === tabId);
        });

        // Update Content
        elements.tabContents.forEach(content => {
            content.classList.toggle('active', content.id === `tab-${tabId}`);
        });

        // Update Title
        const titles = {
            'dashboard': 'Dashboard Principal',
            'history': 'Histórico de Medições',
            'analysis': 'Análise Mensal'
        };
        elements.tabTitle.textContent = titles[tabId];

        // Reload data for specific tabs
        if (tabId === 'dashboard') loadDashboard();
        if (tabId === 'history') loadHistory();
        if (tabId === 'analysis') loadAnalysis();
    }

    // --- Data Management ---
    function saveToStorage() {
        localStorage.setItem('bodyCompositionData', JSON.stringify(records));
        if (currentTab === 'dashboard') loadDashboard();
        if (currentTab === 'history') loadHistory();
        if (currentTab === 'analysis') loadAnalysis();
    }

    function handleFormSubmit(e) {
        e.preventDefault();
        const formData = new FormData(elements.measurementForm);
        const id = document.getElementById('edit-id').value;

        const parseFieldValue = (val) => {
            if (!val) return 0;
            // Replace comma with dot for proper parseFloat
            const normalized = val.toString().replace(',', '.');
            const parsed = parseFloat(normalized);
            return isNaN(parsed) ? 0 : parsed;
        };

        const newRecord = {
            id: id || Date.now().toString(),
            date: formData.get('date'),
            weight: parseFieldValue(formData.get('weight')),
            bmi: parseFieldValue(formData.get('bmi')),
            bodyFat: parseFieldValue(formData.get('bodyFat')),
            fatMass: parseFieldValue(formData.get('fatMass')),
            ffm: parseFieldValue(formData.get('ffm')),
            muscleMass: parseFieldValue(formData.get('muscleMass')),
            muscleRatio: parseFieldValue(formData.get('muscleRatio')),
            skeletalMuscle: parseFieldValue(formData.get('skeletalMuscle')),
            visceralFat: parseFieldValue(formData.get('visceralFat'))
        };

        console.log('Salvando registro:', newRecord);

        if (id) {
            records = records.map(r => r.id === id ? newRecord : r);
        } else {
            records.push(newRecord);
        }

        records.sort((a, b) => a.date.localeCompare(b.date));
        saveToStorage();
        closeModal();
        elements.measurementForm.reset();

        // Final feedback (optional but helpful)
        console.log('Registros totais:', records.length);
    }

    function deleteRecord(id) {
        if (confirm('Deseja realmente excluir este registro?')) {
            records = records.filter(r => r.id !== id);
            saveToStorage();
        }
    }

    function openModal(editingRecord = null) {
        elements.modalForm.style.display = 'flex';
        const titleElement = document.getElementById('modal-title');
        const idInput = document.getElementById('edit-id');

        if (editingRecord) {
            titleElement.textContent = 'Editar Medição';
            idInput.value = editingRecord.id;
            // Fill form fields
            Object.keys(editingRecord).forEach(key => {
                const el = document.getElementById(key);
                if (el) el.value = editingRecord[key];
            });
        } else {
            titleElement.textContent = 'Nova Medição';
            idInput.value = '';
            elements.measurementForm.reset();
            // Default current date in YYYY-MM-DD format (local time)
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            const day = String(now.getDate()).padStart(2, '0');
            document.getElementById('date').value = `${year}-${month}-${day}`;
        }
    }

    function closeModal() {
        elements.modalForm.style.display = 'none';
    }

    // --- Dashboard / Data Visualization ---
    function loadDashboard() {
        if (records.length === 0) {
            elements.latestStats.innerHTML = '<p>Nenhum dado registrado. Clique em "Nova Medição" para começar.</p>';
            elements.insightsList.innerHTML = '';
            return;
        }

        const latest = records[records.length - 1];
        const previous = records.length > 1 ? records[records.length - 2] : null;

        updateStatCards(latest, previous);
        updateCharts();
        updateInsights(latest, previous);
    }

    function updateStatCards(latest, previous) {
        const stats = [
            { label: 'Peso', value: latest.weight, unit: 'kg', key: 'weight' },
            { label: 'Gordura', value: latest.bodyFat, unit: '%', key: 'bodyFat' },
            { label: 'Muscular', value: latest.muscleMass, unit: 'kg', key: 'muscleMass' },
            { label: 'Taxa Muscular', value: latest.muscleRatio, unit: '%', key: 'muscleRatio' },
            { label: 'Visceral', value: latest.visceralFat, unit: 'nível', key: 'visceralFat' }
        ];

        elements.latestStats.innerHTML = stats.map(stat => {
            let trendHtml = '';
            if (previous && previous[stat.key] !== undefined) {
                const diff = (stat.value - previous[stat.key]).toFixed(1);
                const icon = diff > 0 ? '▲' : (diff < 0 ? '▼' : '▬');

                // Color logic: muscle increase is good, fat/visceral increase is bad.
                let colorClass = '';
                if (stat.key === 'muscleMass' || stat.key === 'muscleRatio') {
                    colorClass = diff > 0 ? 'up' : (diff < 0 ? 'down' : 'warning');
                } else if (stat.key === 'weight' || stat.key === 'bodyFat' || stat.key === 'visceralFat') {
                    colorClass = diff < 0 ? 'up' : (diff > 0 ? 'down' : 'warning');
                } else {
                    colorClass = diff == 0 ? 'warning' : '';
                }

                trendHtml = `<div class="trend ${colorClass}">${icon} ${Math.abs(diff)} ${stat.unit === 'nível' ? '' : stat.unit}</div>`;
            }

            return `
                <div class="stat-card">
                    <span class="label">${stat.label}</span>
                    <div class="value">${stat.value} ${stat.unit === 'nível' ? '' : stat.unit}</div>
                    ${trendHtml}
                </div>
            `;
        }).join('');
    }

    function updateCharts() {
        const labels = records.map(r => {
            const [year, month, day] = r.date.split('-');
            return `${day}/${month}`;
        });

        const commonOptions = {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { backgroundColor: 'rgba(0,0,0,0.7)', padding: 10, cornerRadius: 8 }
            },
            scales: {
                x: { grid: { display: false } },
                y: { grid: { color: 'rgba(0,0,0,0.05)' } }
            },
            elements: {
                line: { borderWidth: 3, tension: 0.4 },
                point: { radius: 2, hoverRadius: 5 }
            }
        };

        // 1. Weight Chart (Peso)
        const weightCtx = document.getElementById('weightChart').getContext('2d');
        if (charts.weight) charts.weight.destroy();
        const weightGrad = weightCtx.createLinearGradient(0, 0, 0, 300);
        weightGrad.addColorStop(0, 'rgba(67, 97, 238, 0.2)');
        weightGrad.addColorStop(1, 'rgba(67, 97, 238, 0)');
        charts.weight = new Chart(weightCtx, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Peso (kg)',
                    data: records.map(r => r.weight),
                    borderColor: '#4361ee',
                    backgroundColor: weightGrad,
                    fill: true
                }]
            },
            options: { ...commonOptions, scales: { ...commonOptions.scales, y: { ...commonOptions.scales.y, title: { display: true, text: 'kg' } } } }
        });

        // 2. Body Fat Chart (Gordura %)
        const fatCtx = document.getElementById('bodyFatChart').getContext('2d');
        if (charts.fat) charts.fat.destroy();
        const fatGrad = fatCtx.createLinearGradient(0, 0, 0, 300);
        fatGrad.addColorStop(0, 'rgba(231, 76, 60, 0.2)');
        fatGrad.addColorStop(1, 'rgba(231, 76, 60, 0)');
        charts.fat = new Chart(fatCtx, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Gordura (%)',
                    data: records.map(r => r.bodyFat),
                    borderColor: '#e74c3c',
                    backgroundColor: fatGrad,
                    fill: true
                }]
            },
            options: { ...commonOptions, scales: { ...commonOptions.scales, y: { ...commonOptions.scales.y, title: { display: true, text: '%' } } } }
        });

        // 3. Muscle Ratio Chart (Taxa Muscular %)
        const ratioCtx = document.getElementById('muscleRatioChart').getContext('2d');
        if (charts.muscleRatio) charts.muscleRatio.destroy();
        const ratioGrad = ratioCtx.createLinearGradient(0, 0, 0, 300);
        ratioGrad.addColorStop(0, 'rgba(46, 204, 113, 0.2)');
        ratioGrad.addColorStop(1, 'rgba(46, 204, 113, 0)');
        charts.muscleRatio = new Chart(ratioCtx, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Taxa Muscular (%)',
                    data: records.map(r => r.muscleRatio),
                    borderColor: '#2ecc71',
                    backgroundColor: ratioGrad,
                    fill: true
                }]
            },
            options: { ...commonOptions, scales: { ...commonOptions.scales, y: { ...commonOptions.scales.y, title: { display: true, text: '%' } } } }
        });

        // 4. Muscle Mass Chart (Massa Muscular kg)
        const mMassCtx = document.getElementById('muscleMassChart').getContext('2d');
        if (charts.mMass) charts.mMass.destroy();
        const mMassGrad = mMassCtx.createLinearGradient(0, 0, 0, 300);
        mMassGrad.addColorStop(0, 'rgba(46, 204, 113, 0.2)');
        mMassGrad.addColorStop(1, 'rgba(46, 204, 113, 0)');
        charts.mMass = new Chart(mMassCtx, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'M. Muscular (kg)',
                    data: records.map(r => r.muscleMass),
                    borderColor: '#2ecc71',
                    backgroundColor: mMassGrad,
                    fill: true
                }]
            },
            options: { ...commonOptions, scales: { ...commonOptions.scales, y: { ...commonOptions.scales.y, title: { display: true, text: 'kg' } } } }
        });

        // 5. Fat Mass Chart (Massa Gorda kg)
        const fMassCtx = document.getElementById('fatMassChart').getContext('2d');
        if (charts.fMass) charts.fMass.destroy();
        const fMassGrad = fMassCtx.createLinearGradient(0, 0, 0, 300);
        fMassGrad.addColorStop(0, 'rgba(231, 76, 60, 0.2)');
        fMassGrad.addColorStop(1, 'rgba(231, 76, 60, 0)');
        charts.fMass = new Chart(fMassCtx, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'M. Gorda (kg)',
                    data: records.map(r => r.fatMass || (r.weight * r.bodyFat / 100)),
                    borderColor: '#e74c3c',
                    backgroundColor: fMassGrad,
                    fill: true
                }]
            },
            options: { ...commonOptions, scales: { ...commonOptions.scales, y: { ...commonOptions.scales.y, title: { display: true, text: 'kg' } } } }
        });

        // 6. Visceral Chart
        const viscCtx = document.getElementById('visceralChart').getContext('2d');
        if (charts.visc) charts.visc.destroy();
        charts.visc = new Chart(viscCtx, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Gordura Visceral',
                    data: records.map(r => r.visceralFat),
                    backgroundColor: 'rgba(241, 196, 15, 0.8)',
                    borderRadius: 6,
                    barThickness: 20
                }]
            },
            options: {
                ...commonOptions,
                scales: { ...commonOptions.scales, y: { ...commonOptions.scales.y, suggestedMax: 15, title: { display: true, text: 'Nível' } } }
            }
        });
    }

    function updateInsights(latest, previous) {
        if (!previous) {
            elements.insightsList.innerHTML = '<p>Aguardando mais dados para comparar tendências.</p>';
            return;
        }

        const insights = [];

        // Fat Loss Trend
        if (latest.bodyFat < previous.bodyFat) {
            insights.push({ text: 'Redução de gordura corporal!', type: 'positive', icon: '🔥' });
        } else if (latest.bodyFat > previous.bodyFat) {
            insights.push({ text: 'Aumento de gordura corporal. Fique atento!', type: 'danger', icon: '⚠️' });
        }

        // Muscle Gain Trend
        if (latest.muscleMass > previous.muscleMass) {
            insights.push({ text: 'Ganho de massa muscular detectado. Ótimo trabalho!', type: 'positive', icon: '💪' });
        } else if (latest.muscleMass < previous.muscleMass) {
            insights.push({ text: 'Redução de massa muscular.', type: 'warning', icon: '📉' });
        } else {
            insights.push({ text: 'Manutenção de massa muscular.', type: 'positive', icon: '⚖️' });
        }

        // Visceral Fat
        if (latest.visceralFat > previous.visceralFat) {
            insights.push({ text: 'Atenção: aumento de gordura visceral!', type: 'danger', icon: '🚨' });
        }

        elements.insightsList.innerHTML = insights.map(i => `
            <div class="insight-item ${i.type}">
                <span>${i.icon}</span> ${i.text}
            </div>
        `).join('');
    }

    // --- History Management ---
    function loadHistory() {
        elements.historyBody.innerHTML = records.slice().reverse().map(record => {
            // Display date without UTC shift
            const [year, month, day] = record.date.split('-');
            const displayDate = `${day}/${month}/${year}`;

            return `
                <tr>
                    <td>${displayDate}</td>
                    <td>${record.weight}</td>
                    <td>${record.bmi || '-'}</td>
                    <td>${record.bodyFat}%</td>
                    <td>${record.ffm || '-'}</td>
                    <td>${record.muscleMass}</td>
                    <td>${record.visceralFat}</td>
                    <td class="table-actions">
                        <button class="btn-icon btn-edit" onclick="editRecord('${record.id}')">✏️</button>
                        <button class="btn-icon btn-delete" onclick="deleteRecord('${record.id}')">🗑️</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    window.editRecord = (id) => {
        const record = records.find(r => r.id === id);
        if (record) openModal(record);
    };

    window.deleteRecord = (id) => {
        if (confirm('Deseja realmente excluir este registro?')) {
            records = records.filter(r => r.id !== id);
            saveToStorage();
            loadHistory();
        }
    };

    // --- Analysis Tab ---
    function loadAnalysis() {
        const selectedMonth = elements.analysisMonth.value; // YYYY-MM
        if (!selectedMonth || records.length === 0) return;

        const monthRecords = records.filter(r => r.date.startsWith(selectedMonth));
        if (monthRecords.length < 1) {
            elements.comparisonResults.innerHTML = '<p>Nenhum registro para este mês.</p>';
            return;
        }

        const first = monthRecords[0];
        const last = monthRecords[monthRecords.length - 1];

        const metrics = [
            { label: 'Peso', key: 'weight', unit: 'kg' },
            { label: 'IMC', key: 'bmi', unit: '' },
            { label: 'Gordura', key: 'bodyFat', unit: '%' },
            { label: 'Massa Gorda', key: 'fatMass', unit: 'kg', calc: (r) => r.fatMass || (r.weight * r.bodyFat / 100) },
            { label: 'Massa Livre', key: 'ffm', unit: 'kg' },
            { label: 'Massa Muscular', key: 'muscleMass', unit: 'kg' },
            { label: 'Taxa Muscular', key: 'muscleRatio', unit: '%' },
            { label: 'Músc. Esquelético', key: 'skeletalMuscle', unit: '%' },
            { label: 'Gordura Visceral', key: 'visceralFat', unit: 'nv' }
        ];

        let html = `
            <div class="analysis-summary-grid">
                ${metrics.map(m => {
            const startVal = m.calc ? m.calc(first) : first[m.key];
            const endVal = m.calc ? m.calc(last) : last[m.key];
            const diff = (endVal - startVal).toFixed(1);
            const diffPerc = startVal !== 0 ? ((diff / startVal) * 100).toFixed(1) : 0;

            const isPositive = (m.key === 'muscleMass' ? diff >= 0 : diff <= 0);
            const colorClass = isPositive ? 'positive' : 'danger';
            const icon = diff >= 0 ? '▲' : '▼';

            return `
                        <div class="stat-card">
                            <h3>${m.label}</h3>
                            <div class="comparison-values">
                                <div><small>Início:</small> <strong>${startVal.toFixed(1)}${m.unit}</strong></div>
                                <div><small>Fim:</small> <strong>${endVal.toFixed(1)}${m.unit}</strong></div>
                            </div>
                            <div class="trend ${colorClass}">
                                ${icon} ${Math.abs(diff)} ${m.unit} (${Math.abs(diffPerc)}%)
                            </div>
                        </div>
                    `;
        }).join('')}
            </div>
            <div class="chart-card" style="min-height: 450px; margin-bottom: 2rem;">
                <h3>Comparativo Mensal Agrupado</h3>
                <canvas id="monthlyCompChart"></canvas>
            </div>

            <div class="history-table-container">
                <h3 style="padding: 1.5rem 1.5rem 0.5rem;">Registros do Mês</h3>
                <table style="width: 100%;">
                    <thead>
                        <tr>
                            <th>Data</th>
                            <th>Peso</th>
                            <th>Gordura</th>
                            <th>M. Muscular</th>
                            <th>Visceral</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${monthRecords.map(r => {
            const [y, m, d] = r.date.split('-');
            return `
                                <tr>
                                    <td>${d}/${m}</td>
                                    <td>${r.weight}kg</td>
                                    <td>${r.bodyFat}%</td>
                                    <td>${r.muscleMass}kg</td>
                                    <td>${r.visceralFat}</td>
                                </tr>
                            `;
        }).join('')}
                    </tbody>
                </table>
            </div>
        `;

        elements.comparisonResults.innerHTML = html;

        // Create a single grouped comparative chart
        const ctx = document.getElementById('monthlyCompChart').getContext('2d');
        if (charts.monthly) charts.monthly.destroy();

        charts.monthly = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: metrics.map(m => m.label),
                datasets: [
                    {
                        label: 'Início do Mês',
                        data: metrics.map(m => m.calc ? m.calc(first) : first[m.key]),
                        backgroundColor: 'rgba(141, 153, 174, 0.7)',
                        borderColor: '#8d99ae',
                        borderWidth: 1,
                        borderRadius: 5
                    },
                    {
                        label: 'Fim do Mês',
                        data: metrics.map(m => m.calc ? m.calc(last) : last[m.key]),
                        backgroundColor: 'rgba(67, 97, 238, 0.8)',
                        borderColor: '#4361ee',
                        borderWidth: 1,
                        borderRadius: 5
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top' },
                    tooltip: { mode: 'index', intersect: false }
                },
                scales: {
                    y: { beginAtZero: true }
                }
            }
        });
    }

    // --- Export Functions ---
    async function exportPDF() {
        if (records.length === 0) return alert('Nenhum dado para exportar.');

        const btn = elements.btnExportPdf;
        const originalContent = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = 'Gerando...';

        const printDiv = document.getElementById('print-template');
        printDiv.style.display = 'block';

        const periodText = records.length > 0
            ? `${records[0].date.split('-').reverse().join('/')} a ${records[records.length - 1].date.split('-').reverse().join('/')}`
            : 'Histórico Completo';

        document.getElementById('print-period').textContent = `Período: ${periodText}`;
        document.getElementById('print-gen-date').textContent = `Gerado em: ${new Date().toLocaleString()}`;

        const content = document.getElementById('print-content');
        content.innerHTML = `
            <div class="print-section">
                <h2>Resumo das Últimas Estatísticas</h2>
                <div class="print-stats-grid">
                    ${elements.latestStats.innerHTML}
                </div>
            </div>

            <div class="print-section">
                <h2>Histórico de Medições</h2>
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>Data</th>
                            <th>Peso</th>
                            <th>Gordura</th>
                            <th>M. Muscular</th>
                            <th>Visceral</th>
                            <th>Taxa Muscular</th>
                        </tr>
                    </thead>
                    <tbody>${records.slice().reverse().map(r => `
                        <tr>
                            <td>${r.date.split('-').reverse().join('/')}</td>
                            <td>${r.weight}kg</td>
                            <td>${r.bodyFat}%</td>
                            <td>${r.muscleMass}kg</td>
                            <td>${r.visceralFat}</td>
                            <td>${r.muscleRatio || '-'}%</td>
                        </tr>
                    `).join('')}</tbody>
                </table>
            </div>

            <div class="print-section">
                <h2>Análise e Insights</h2>
                <div class="print-insights">
                    ${elements.insightsList.innerHTML}
                </div>
            </div>
        `;

        const opt = {
            margin: [0.3, 0.3, 0.3, 0.3], // Top, Left, Bottom, Right
            filename: `relatorio-analise-corporal-${new Date().toISOString().split('T')[0]}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: {
                scale: 2,
                useCORS: true,
                letterRendering: true,
                width: 800 // Match the width of the template
            },
            jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
        };

        try {
            // Give a tiny moment for content to settle if needed
            await new Promise(resolve => setTimeout(resolve, 100));
            await html2pdf().set(opt).from(printDiv).save();
        } catch (err) {
            console.error(err);
            alert('Erro ao gerar PDF: ' + err.message);
        } finally {
            printDiv.style.display = 'none';
            btn.disabled = false;
            btn.innerHTML = originalContent;
        }
    }

    function exportCSV() {
        if (records.length === 0) return alert('Nenhum dado para exportar.');

        const headers = ["Data", "Peso(kg)", "IMC", "Gordura(%)", "Massa Gorda(kg)", "Massa Livre Gordura(kg)", "Massa Muscular(kg)", "Taxa Muscular(%)", "Massa Esqueletica(%)", "Gordura Visceral"];
        const rows = records.map(r => [
            r.date, r.weight, r.bmi, r.bodyFat, r.fatMass, r.ffm, r.muscleMass, r.muscleRatio, r.skeletalMuscle, r.visceralFat
        ]);

        let csvContent = "data:text/csv;charset=utf-8,"
            + headers.join(",") + "\n"
            + rows.map(e => e.join(",")).join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "composicao-corporal.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    // --- Backup & Restore Functions ---
    function exportBackup() {
        if (records.length === 0) {
            alert('Não há dados para fazer backup.');
            return;
        }

        const dataStr = JSON.stringify(records, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);

        const link = document.createElement('a');
        const now = new Date().toISOString().split('T')[0];
        link.href = url;
        link.download = `analise_corporal_backup_${now}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    function restoreBackup(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function (e) {
            try {
                const importedRecords = JSON.parse(e.target.result);

                if (!Array.isArray(importedRecords)) {
                    throw new Error('Formato de arquivo inválido. O backup deve ser uma lista de registros.');
                }

                if (confirm(`Atenção: Restaurar o backup irá sobrescrever todos os dados atuais (${records.length} registros). Deseja continuar?`)) {
                    records = importedRecords;
                    saveToStorage();
                    alert('Backup restaurado com sucesso!');
                    location.reload(); // Reload to refresh all charts and views
                }
            } catch (err) {
                console.error(err);
                alert('Erro ao restaurar backup: ' + err.message);
            }
        };
        reader.readAsText(file);

        // Reset input so the same file can be selected again if needed
        event.target.value = '';
    }

    init();
});
