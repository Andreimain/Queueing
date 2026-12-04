import Chart from 'chart.js/auto';

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('statisticsForm');
    const rangeSelect = document.getElementById('rangeSelect');
    const monthSelect = document.getElementById('monthSelect');
    const yearSelect = document.getElementById('yearSelect');
    const weekSelect = document.getElementById('weekSelect');
    const weekWrapper = document.getElementById('weekWrapper');
    const combinedMonth = document.getElementById('combinedMonth');

    const data = window.statisticsData;

    const submitFilters = () => {
        if (!form || !combinedMonth || !yearSelect || !monthSelect) return;

        combinedMonth.value = `${yearSelect.value}-${monthSelect.value}`;
        form.submit();
    };

    rangeSelect?.addEventListener('change', () => {
        weekWrapper?.classList.toggle('hidden', rangeSelect.value === 'monthly');
        submitFilters();
    });

    monthSelect?.addEventListener('change', submitFilters);
    yearSelect?.addEventListener('change', submitFilters);
    weekSelect?.addEventListener('change', submitFilters);

    if (!data) {
        return;
    }

    const cards = [...document.querySelectorAll('[data-stat-card]')];
    const dailyRows = [...document.querySelectorAll('[data-daily-row]')];
    const wholeWeekButton = document.getElementById('wholeWeekButton');
    const dailyExportButton = document.getElementById('exportDailyPdf');
    const weeklyExportButton = document.getElementById('exportWeeklyPdf');
    const monthlyExportButton = document.getElementById('exportMonthlyPdf');

    let selectedDay = null;

    const number = value => Number(value || 0).toLocaleString();

    const updateCards = stats => {
        cards.forEach(card => {
            const key = card.dataset.statCard;
            const valueElement = card.querySelector('[data-stat-value]');

            if (valueElement && stats[key] !== undefined) {
                valueElement.textContent = number(stats[key]);
            }
        });
    };

    const selectDay = date => {
        const day = data.dailyBreakdown?.find(item => item.date === date);

        if (!day) return;

        selectedDay = date;

        updateCards({
            registrations: day.registrations,
            totalTickets: day.totalTickets,
            completed: day.completed,
            skipped: day.skipped,
            transferred: day.transferred,
            students: day.students,
            visitors: day.visitors
        });

        dailyRows.forEach(row => {
            const active = row.dataset.date === date;

            row.classList.toggle('bg-green-50', active);
            row.classList.toggle('ring-1', active);
            row.classList.toggle('ring-green-500', active);
            row.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        if (dailyExportButton) {
            dailyExportButton.disabled = false;
        }
    };

    const restoreWholeWeek = () => {
        selectedDay = null;

        updateCards({
            registrations: data.totalRegistrations,
            totalTickets: data.totalTickets,
            completed: data.completed,
            skipped: data.skipped,
            transferred: data.transferred,
            students: data.students,
            visitors: data.visitors
        });

        dailyRows.forEach(row => {
            row.classList.remove('bg-green-50', 'ring-1', 'ring-green-500');
            row.setAttribute('aria-pressed', 'false');
        });

        if (dailyExportButton) {
            dailyExportButton.disabled = true;
        }
    };

    dailyRows.forEach(row => {
        row.addEventListener('click', () => selectDay(row.dataset.date));
    });

    wholeWeekButton?.addEventListener('click', restoreWholeWeek);

    if (data.range === 'weekly') {
        restoreWholeWeek();
    }

    // Existing on-page statistics chart.
    const canvas = document.getElementById('statsChart');

    if (canvas) {
        if (data.role === 'staff' || data.role === 'head') {
            new Chart(canvas, {
                type: 'bar',
                data: {
                    labels: [
                        'Total Tickets',
                        'Completed',
                        'Skipped',
                        'Transferred',
                        'Students',
                        'Visitors'
                    ],
                    datasets: [{
                        label: 'Statistics',
                        data: [
                            data.totalTickets,
                            data.completed,
                            data.skipped,
                            data.transferred,
                            data.students,
                            data.visitors
                        ],
                        borderWidth: 1,
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            display: true
                        },
                        tooltip: {
                            callbacks: {
                                label: context => ` ${context.raw}`
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                precision: 0
                            },
                            title: {
                                display: true,
                                text: 'Number'
                            }
                        }
                    }
                }
            });
        } else {
            new Chart(canvas, {
                type: 'bar',
                data: {
                    labels: data.labels,
                    datasets: [{
                        label: 'Registrations',
                        data: data.counts,
                        borderWidth: 1,
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            display: true
                        },
                        tooltip: {
                            callbacks: {
                                label: context => ` ${context.raw} registration(s)`
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                precision: 0
                            },
                            title: {
                                display: true,
                                text: 'Number of Registrations'
                            }
                        },
                        x: {
                            ticks: {
                                autoSkip: false
                            }
                        }
                    }
                }
            });
        }
    }

    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[char]);

    // Creates a chart image for PDF exports.
    const createChartImage = (labels, datasets) => {
        if (!labels?.length || !datasets?.length) {
            return '';
        }

        const chartCanvas = document.createElement('canvas');

        chartCanvas.width = 1200;
        chartCanvas.height = 500;

        const chart = new Chart(chartCanvas, {
            type: 'bar',
            data: {
                labels,
                datasets: datasets.map(dataset => ({
                    ...dataset,
                    borderWidth: 1,
                    borderRadius: 5
                }))
            },
            options: {
                responsive: false,
                animation: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    },
                    tooltip: {
                        enabled: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        },
                        title: {
                            display: true,
                            text: 'Number'
                        }
                    },
                    x: {
                        ticks: {
                            autoSkip: false,
                            maxRotation: 45,
                            minRotation: 0
                        }
                    }
                }
            }
        });

        const image = chart.toBase64Image();
        chart.destroy();

        return image;
    };

    // Daily graph.
    const createDailyChartImage = stats => {
        return createChartImage(
            [
                'Total Tickets',
                'Completed',
                'Skipped',
                'Transferred',
                'Students',
                'Visitors'
            ],
            [{
                label: 'Daily Statistics',
                data: [
                    stats.totalTickets,
                    stats.completed,
                    stats.skipped,
                    stats.transferred,
                    stats.students,
                    stats.visitors
                ].map(value => Number(value) || 0)
            }]
        );
    };

    // Weekly graph.
    const createWeeklyChartImage = () => {
        const days = data.dailyBreakdown || [];

        return createChartImage(
            days.map(day => day.label),
            [
                {
                    label: 'Total Tickets',
                    data: days.map(day => Number(day.totalTickets) || 0)
                },
                {
                    label: 'Completed',
                    data: days.map(day => Number(day.completed) || 0)
                },
                {
                    label: 'Skipped',
                    data: days.map(day => Number(day.skipped) || 0)
                },
                {
                    label: 'Transferred',
                    data: days.map(day => Number(day.transferred) || 0)
                }
            ]
        );
    };

    // Monthly graph.
    const createMonthlyChartImage = () => {
        const labels = data.labels || [];
        const counts = data.counts || [];

        if (labels.length && counts.length) {
            return createChartImage(
                labels,
                [{
                    label: data.role === 'admin'
                        ? 'Registrations'
                        : 'Weekly Statistics',
                    data: counts.map(value => Number(value) || 0)
                }]
            );
        }

        return createChartImage(
            [
                'Total Tickets',
                'Completed',
                'Skipped',
                'Transferred',
                'Students',
                'Visitors'
            ],
            [{
                label: 'Monthly Statistics',
                data: [
                    data.totalTickets,
                    data.completed,
                    data.skipped,
                    data.transferred,
                    data.students,
                    data.visitors
                ].map(value => Number(value) || 0)
            }]
        );
    };

    const buildPdf = type => {
        const daily = type === 'daily'
            ? data.dailyBreakdown?.find(item => item.date === selectedDay)
            : null;

        if (type === 'daily' && !daily) {
            return;
        }

        const title = type === 'daily'
            ? 'Daily Statistics Report'
            : type === 'weekly'
                ? 'Weekly Statistics Report'
                : 'Monthly Statistics Report';

        const period = type === 'daily'
            ? daily.label
            : `${data.periodStart} - ${data.periodEnd}`;

        const stats = daily || {
            registrations: data.totalRegistrations,
            totalTickets: data.totalTickets,
            completed: data.completed,
            skipped: data.skipped,
            transferred: data.transferred,
            students: data.students,
            visitors: data.visitors
        };

        const rows = type === 'daily'
            ? ''
            : type === 'weekly'
                ? (data.dailyBreakdown || []).map(day => `
                    <tr>
                        <td>${escapeHtml(day.label)}</td>
                        <td>${number(day.registrations)}</td>
                        <td>${number(day.totalTickets)}</td>
                        <td>${number(day.completed)}</td>
                        <td>${number(day.skipped)}</td>
                        <td>${number(day.transferred)}</td>
                        <td>${number(day.students)}</td>
                        <td>${number(day.visitors)}</td>
                    </tr>
                `).join('')
                : data.role === 'admin'
                    ? (data.officeData || []).map(office => `
                        <tr>
                            <td>${escapeHtml(office.office)}</td>
                            <td>${number(office.totalRegistrations)}</td>
                            <td>${number(office.total)}</td>
                            <td>${number(office.completed)}</td>
                            <td>${number(office.skipped)}</td>
                            <td>${number(office.students)}</td>
                            <td>${number(office.visitors)}</td>
                        </tr>
                    `).join('')
                    : '';

        const summaryRows = [
            ['Registrations', stats.registrations],
            ['Total Tickets', stats.totalTickets],
            ['Completed', stats.completed],
            ['Skipped', stats.skipped],
            ['Transferred', stats.transferred],
            ['Students', stats.students],
            ['Visitors', stats.visitors]
        ].filter(([, value]) => value !== undefined);

        const summaryHtml = summaryRows.map(([label, value]) => `
            <div class="summary-card">
                <span>${escapeHtml(label)}</span>
                <strong>${number(value)}</strong>
            </div>
        `).join('');

        const tableHead = type === 'weekly'
            ? `<tr>
                <th>Date</th><th>Registrations</th><th>Tickets</th>
                <th>Completed</th><th>Skipped</th><th>Transferred</th>
                <th>Students</th><th>Visitors</th>
            </tr>`
            : `<tr>
                <th>Office</th><th>Registrations</th><th>Tickets</th>
                <th>Completed</th><th>Skipped</th><th>Students</th><th>Visitors</th>
            </tr>`;

        // Monthly Office Statistics is only shown to Admin/Super Admin.
        const showOfficeStatistics = type === 'monthly' && data.role === 'admin';

        const tableHtml = type === 'daily'
            ? ''
            : type === 'weekly'
                ? `
                    <h2>Daily Breakdown</h2>
                    <table>
                        <thead>${tableHead}</thead>
                        <tbody>${rows || '<tr><td colspan="8">No data available</td></tr>'}</tbody>
                    </table>
                `
                : showOfficeStatistics
                    ? `
                        <h2>Office Statistics</h2>
                        <table>
                            <thead>${tableHead}</thead>
                            <tbody>${rows || '<tr><td colspan="7">No data available</td></tr>'}</tbody>
                        </table>
                    `
                    : '';

        const chartImage = type === 'daily'
            ? createDailyChartImage(stats)
            : type === 'weekly'
                ? createWeeklyChartImage()
                : createMonthlyChartImage();

        const chartTitle = type === 'daily'
            ? 'Daily Statistics Graph'
            : type === 'weekly'
                ? 'Weekly Statistics Graph'
                : 'Monthly Statistics Graph';

        const chartHtml = chartImage
            ? `
                <div class="chart-section">
                    <h2>${chartTitle}</h2>
                    <img src="${chartImage}" alt="${chartTitle}">
                </div>
            `
            : '';

        const reportWindow = window.open('', '_blank');

        if (!reportWindow) {
            alert('Please allow pop-ups to export the PDF report.');
            return;
        }

        reportWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>${escapeHtml(title)}</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        color: #1f2937;
                        padding: 25px;
                    }

                    h1 {
                        margin-bottom: 5px;
                        font-size: 20px;
                    }

                    h2 {
                        margin-top: 20px;
                        font-size: 15px;
                    }

                    .muted {
                        color: #6b7280;
                        margin-bottom: 15px;
                        font-size: 11px;
                    }

                    .summary {
                        display: grid;
                        grid-template-columns: repeat(4, 1fr);
                        gap: 8px;
                        margin: 12px 0;
                    }

                    .summary-card {
                        border: 1px solid #d1d5db;
                        border-radius: 6px;
                        padding: 8px 10px;
                    }

                    .summary-card span {
                        display: block;
                        color: #6b7280;
                        font-size: 10px;
                    }

                    .summary-card strong {
                        display: block;
                        font-size: 16px;
                        margin-top: 4px;
                    }

                    .chart-section {
                        margin-top: 18px;
                        page-break-inside: avoid;
                    }

                    .chart-section img {
                        display: block;
                        width: 100%;
                        max-width: 100%;
                        height: auto;
                        margin-top: 10px;
                    }

                    table {
                        width: 100%;
                        border-collapse: collapse;
                        font-size: 11px;
                    }

                    th, td {
                        border: 1px solid #d1d5db;
                        padding: 7px;
                        text-align: center;
                    }

                    th {
                        background: #f3f4f6;
                    }

                    td:first-child, th:first-child {
                        text-align: left;
                    }

                    @media print {
                        body {
                            padding: 0;
                        }

                        tr {
                            page-break-inside: avoid;
                        }
                    }
                </style>
            </head>
            <body>
                <h1>${escapeHtml(title)}</h1>
                <p class="muted">Reporting Period: ${escapeHtml(period)}</p>

                <div class="summary">
                    ${summaryHtml}
                </div>

                ${chartHtml}
                ${tableHtml}

                <script>
                    window.onload = () => {
                        window.print();
                    };
                <\/script>
            </body>
            </html>
        `);

        reportWindow.document.close();
    };

    dailyExportButton?.addEventListener('click', () => buildPdf('daily'));
    weeklyExportButton?.addEventListener('click', () => buildPdf('weekly'));
    monthlyExportButton?.addEventListener('click', () => buildPdf('monthly'));
});
