import { createClimateClient, iwio } from './indrawebIO.js';
import { createDataOverviewBoxData } from './indrawebWrangle.js';

const demoClient = createClimateClient({ demo: true });
const scenarioNames = ['rcp45', 'rcp85'];
export const indicators = [
    { key: 'temperature', name: 'Annual mean temperature', units: '°C', description: 'The average temperature across each year.', observation: 'getAnnualObservations', projection: 'getAnnualProjections', parameters: { variable: 'tavg' } },
    { key: 'heat', name: 'Hot days', units: 'days/year', description: 'Days with a maximum temperature of 35°C or higher.', observation: 'getAnnualThresholdObservations', projection: 'getAnnualThresholdProjections', parameters: { variable: 'tmax', threshold: 35, operator: '>=' } },
    { key: 'fire', name: 'Fire weather days', units: 'days/year', description: 'Days meeting the Forest Fire Danger Index (FFDI) threshold of 25. This is a weather indicator, not a property bushfire risk rating.', observation: 'getAnnualFFDIObservations', projection: 'getAnnualFFDIProjections', parameters: { threshold: 25 } }
];

export async function buildClimateReport(address, { demo = false, client = demo ? demoClient : iwio } = {}) {
    const position = demo ? {} : { lat: address.LATITUDE, lon: address.LONGITUDE };
    const past = { ...position, startYear: 1993, endYear: 2022 };
    const future = { ...position, years: '2016-2045' };
    const settled = await Promise.all(indicators.map(async indicator => {
        const responses = await Promise.allSettled([
            client[indicator.observation]({ ...past, ...indicator.parameters }),
            ...scenarioNames.map(emission => client[indicator.projection]({ ...future, ...indicator.parameters, emission }))
        ]);
        const data = responses.map(response => response.status === 'fulfilled' ? response.value : null);
        const result = createDataOverviewBoxData(indicator.name, indicator.units, data[0], data.slice(1));
        return { ...indicator, ...result, available: Boolean(result), incomplete: responses.some(response => response.status === 'rejected') || !result?.historicalPeriod || result.scenarios.some(scenario => !scenario) };
    }));
    return { data: settled, partial: settled.some(row => row.incomplete), available: settled.some(row => row.available) };
}
