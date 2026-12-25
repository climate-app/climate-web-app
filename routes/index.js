import express from 'express';
export const route = express.Router();
route.get('/', (_req, res) => res.render('index', { demoMode: process.env.USETESTDATA === 'true' }));
