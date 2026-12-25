const mean = values => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
const number = value => value === null || value === undefined || (typeof value === 'string' && value.trim() === '') || (typeof value !== 'number' && typeof value !== 'string') ? NaN : Number(value);
const format = value => Number.isFinite(value) ? value.toFixed(1) : 'Unavailable';
const signed = value => { if (!Number.isFinite(value)) return 'Unavailable'; const rounded = Number(value.toFixed(1)); return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}`; };

export function annualSeries(data) {
    const years = new Map();
    for (const row of Array.isArray(data) ? data : []) {
        const year = number(row?.year), value = number(row?.value);
        if (Number.isInteger(year) && year >= 1800 && year <= 2300 && Number.isFinite(value)) years.set(year, value);
    }
    return [...years.entries()].sort(([a], [b]) => a - b).map(([year, value]) => ({ year, value }));
}

function period(series) {
    return series.length ? { start: series[0].year, end: series.at(-1).year, count: series.length } : null;
}

export function summariseProjection(payload) {
    const models = (Array.isArray(payload?.data) ? payload.data : [])
        .map(model => ({ name: model.model, series: annualSeries(model.yearValue) })).filter(model => model.series.length);
    if (!models.length) return null;
    // Use common available years so each model has equal temporal coverage.
    const lookups = models.map(model => new Map(model.series.map(row => [row.year, row.value])));
    const years = models[0].series.map(row => row.year).filter(year => lookups.every(model => model.has(year)));
    if (!years.length) return null;
    const modelMeans = lookups.map(model => mean(years.map(year => model.get(year))));
    const series = years.map(year => ({ year, value: mean(lookups.map(model => model.get(year))) }));
    return { mean: mean(modelMeans), min: Math.min(...modelMeans), max: Math.max(...modelMeans), modelCount: models.length, series, period: period(series) };
}

export function createDataOverviewBoxData(name, units, observations, projections) {
    const historical = annualSeries(observations?.data);
    const past = mean(historical.map(row => row.value));
    const scenarios = [summariseProjection(projections?.[0]), summariseProjection(projections?.[1])];
    if (past === null && scenarios.every(value => !value)) return null;
    const deltas = scenarios.map(scenario => past !== null && scenario ? scenario.mean - past : null);
    return { name, units, past: format(past), historicalPeriod: period(historical),
        future45: format(scenarios[0]?.mean), future85: format(scenarios[1]?.mean),
        change45: signed(deltas[0]), change85: signed(deltas[1]),
        scenarios, data: [historical, scenarios[0]?.series || [], scenarios[1]?.series || []] };
}

export const iww = {
    createDataOverviewBoxData,
    summariseYearValues: data => format(mean(annualSeries(data).map(row => row.value))),
    averageProjections: payload => summariseProjection(payload)?.series || [],
    mapPromisesToKeys: (keys, values) => Object.fromEntries(keys.map((key, index) => [key, values[index]]))
};
