import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { api } from './api/routes.js';
import { errorHandler } from './middleware/errorHandler.js';
export function createApp(){
 const app=express();
 app.disable('x-powered-by'); app.use(helmet()); app.use(cors({origin:config.clientOrigin})); app.use(express.json({limit:'1mb'}));
 app.get('/api/health',(_req,res)=>res.json({status:'ok',service:'digital-signature-api',time:new Date().toISOString()}));
 app.use('/api',api); app.use('/api',(req,res)=>res.status(404).json({error:'Endpoint tidak ditemukan.'}));
 if(config.nodeEnv==='production'&&fs.existsSync(config.clientDist)){app.use(express.static(config.clientDist));app.get('*',(_req,res)=>res.sendFile(path.join(config.clientDist,'index.html')))}
 app.use(errorHandler); return app;
}
