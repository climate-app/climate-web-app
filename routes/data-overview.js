import express from 'express';
import { getAddressMetadata, AddressError } from '../backend-functions/getAddressMetadata.js';
import { buildClimateReport } from '../backend-functions/climateReport.js';
import { getMPJson } from '../backend-functions/getMPdata.js';
export const dataOverview = express.Router();

dataOverview.get('/', async (req, res, next) => {
    try {
        const demo = req.query.address === 'demo';
        if (!demo && process.env.USETESTDATA === 'true') {
            throw new AddressError('This environment is in demo mode. Open the sample report to explore the interface.', 503);
        }
        const addressMetadata = demo ? { id: 'demo', label: 'Sample climate report' } : await getAddressMetadata(req.query.address);
        const report = await buildClimateReport(addressMetadata, { demo });
        if (!report.available) throw new AddressError('Climate data is temporarily unavailable for this location. Please try again later.', 503);
        const mpData = !demo && addressMetadata.MP_ID ? await getMPJson(addressMetadata.MP_ID) : null;
        res.render('data-overview', { addressMetadata, ...report, demo, mpData });
    } catch (error) { next(error); }
});
