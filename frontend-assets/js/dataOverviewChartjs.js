function makeDataOverviewChartjs(id, data, units) {
    const canvas = document.getElementById(id);
    if (!canvas || typeof Chart === 'undefined') return;
    const labels = ['Historical observations', 'RCP 4.5', 'RCP 8.5'];
    const colors = ['#1e565c', '#d38d2a', '#b74b45'];
    new Chart(canvas, { type: 'scatter', data: { datasets: data.map((series, i) => ({
        label: labels[i], borderColor: colors[i], backgroundColor: colors[i], borderWidth: 2,
        showLine: true, pointRadius: 1.5, pointHitRadius: 8, data: series.map(row => ({ x: row.year, y: row.value }))
    })) }, options: { responsive: true, maintainAspectRatio: false, animation: false,
        scales: { x: { type: 'linear', ticks: { precision: 0 }, title: { display: true, text: 'Year' } }, y: { title: { display: Boolean(units), text: units } } },
        plugins: { legend: { position: 'bottom' } }, interaction: { mode: 'nearest', intersect: false } } });
}
function initReportCharts() {
    document.querySelectorAll('canvas[data-chart]').forEach(canvas => {
        if (typeof Chart === 'undefined') { canvas.closest('.chart-frame').hidden = true; return; }
        const details = canvas.closest('details');
        const render = () => {
            if (!details.open || canvas.dataset.rendered) return;
            try { makeDataOverviewChartjs(canvas.id, JSON.parse(canvas.dataset.chart), canvas.dataset.units); canvas.dataset.rendered = 'true'; } catch { canvas.closest('.chart-frame').hidden = true; }
        };
        details.addEventListener('toggle', render); render();
    });
}
