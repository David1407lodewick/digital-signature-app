import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createHash, createPublicKey } from 'node:crypto';
import { z } from 'zod';
import { db } from '../database/db.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';

export const api = Router();
const registerSchema = z.object({name:z.string().trim().min(1).max(100),email:z.string().trim().email().max(254),password:z.string().min(8).max(128)});
const loginSchema = z.object({email:z.string().trim().email(),password:z.string().min(1).max(128)});
const publicKeySchema = z.object({label:z.string().trim().min(1).max(100),publicJwk:z.object({kty:z.literal('EC'),crv:z.literal('P-256'),x:z.string().min(1),y:z.string().min(1)}).passthrough()});
const signatureSchema = z.object({document_name:z.string().trim().min(1).max(255),document_hash:z.string().regex(/^[a-fA-F0-9]{64}$/),signature:z.object({r:z.string().regex(/^[a-fA-F0-9]{64}$/),s:z.string().regex(/^[a-fA-F0-9]{64}$/)}),timestamp:z.string().datetime({offset:true}),signer_identity:z.object({key_fingerprint:z.string().min(1).max(128)}),public_key:z.object({kty:z.literal('EC'),crv:z.literal('P-256')}).passthrough()});
const activitySchema = z.object({action:z.enum(['KEY_GENERATED','KEY_PUBLISHED','DOC_SIGNED','DOC_VERIFIED_VALID','DOC_VERIFIED_INVALID']),document_name:z.string().max(255).optional(),detail:z.string().max(500).optional()});
const tokenFor = (user) => jwt.sign({sub:String(user.id),email:user.email,name:user.name},config.jwtSecret,{expiresIn:config.jwtExpiresIn});
const publicUser = (u) => ({id:u.id,name:u.name,email:u.email,created_at:u.created_at});
const bad = (res, message, status=400) => res.status(status).json({error:message});

api.post('/auth/register', async (req,res,next) => {
 try { const p=registerSchema.safeParse(req.body); if(!p.success) return bad(res,'Data registrasi tidak valid. Nama, email, dan password minimal 8 karakter diperlukan.');
  const email=p.data.email.toLowerCase(); if(db.prepare('SELECT id FROM users WHERE email=?').get(email)) return bad(res,'Email sudah terdaftar.',409);
  const hash=await bcrypt.hash(p.data.password,12); const info=db.prepare('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)').run(p.data.name,email,hash);
  const user=db.prepare('SELECT id,name,email,created_at FROM users WHERE id=?').get(info.lastInsertRowid); db.prepare('INSERT INTO activity_logs(user_id,action,detail) VALUES(?,?,?)').run(user.id,'ACCOUNT_REGISTERED','Akun dibuat');
  res.status(201).json({user:publicUser(user),token:tokenFor(user)});
 } catch(e){next(e)}
});
api.post('/auth/login', async (req,res,next) => {
 try {const p=loginSchema.safeParse(req.body); if(!p.success)return bad(res,'Email atau password tidak valid.'); const user=db.prepare('SELECT * FROM users WHERE email=?').get(p.data.email.toLowerCase()); if(!user||!(await bcrypt.compare(p.data.password,user.password_hash)))return bad(res,'Email atau password salah.',401); res.json({user:publicUser(user),token:tokenFor(user)});}catch(e){next(e)}
});
api.get('/auth/me',requireAuth,(req,res)=>{const user=db.prepare('SELECT id,name,email,created_at FROM users WHERE id=?').get(Number(req.user.sub)); if(!user)return bad(res,'Pengguna tidak ditemukan.',404);res.json({user:publicUser(user)});});

api.post('/keys',requireAuth,(req,res,next)=>{try{const p=publicKeySchema.safeParse(req.body);if(!p.success)return bad(res,'Format public key tidak valid. Hanya JWK publik EC P-256 yang diterima.'); if('d' in p.data.publicJwk)return bad(res,'Private key tidak boleh dikirim ke server.');
 let der; try { der=createPublicKey({key:p.data.publicJwk,format:'jwk'}).export({type:'spki',format:'der'}); } catch { return bad(res,'Koordinat public key tidak valid untuk kurva P-256.'); } const fingerprint=createHash('sha256').update(der).digest('hex');
 const info=db.prepare('INSERT INTO public_keys(user_id,label,fingerprint,jwk_json,curve) VALUES(?,?,?,?,?)').run(Number(req.user.sub),p.data.label,fingerprint,JSON.stringify(p.data.publicJwk),'P-256');
 db.prepare('INSERT INTO activity_logs(user_id,action,detail) VALUES(?,?,?)').run(Number(req.user.sub),'KEY_PUBLISHED',`Fingerprint ${fingerprint}`);
 res.status(201).json({key:{id:info.lastInsertRowid,label:p.data.label,fingerprint,publicJwk:p.data.publicJwk,curve:'P-256'}});
 }catch(e){if(String(e.code)==='SQLITE_CONSTRAINT_UNIQUE')return bad(res,'Kunci dengan fingerprint ini sudah terdaftar.',409);next(e)}});
api.get('/keys',(req,res)=>{const rows=db.prepare(`SELECT k.id,k.label,k.fingerprint,k.jwk_json,k.curve,k.created_at,u.name AS owner_name FROM public_keys k JOIN users u ON u.id=k.user_id WHERE k.revoked_at IS NULL ORDER BY k.created_at DESC LIMIT 200`).all();res.json({keys:rows.map(k=>({...k,publicJwk:JSON.parse(k.jwk_json),jwk_json:undefined}))});});
api.get('/keys/:fingerprint',(req,res)=>{const k=db.prepare(`SELECT k.id,k.label,k.fingerprint,k.jwk_json,k.curve,k.created_at,u.name AS owner_name FROM public_keys k JOIN users u ON u.id=k.user_id WHERE k.fingerprint=? AND k.revoked_at IS NULL`).get(req.params.fingerprint);if(!k)return bad(res,'Public key tidak ditemukan.',404);res.json({key:{...k,publicJwk:JSON.parse(k.jwk_json),jwk_json:undefined}})});
api.delete('/keys/:id',requireAuth,(req,res)=>{const id=Number(req.params.id);const result=db.prepare("UPDATE public_keys SET revoked_at=datetime('now') WHERE id=? AND user_id=? AND revoked_at IS NULL").run(id,Number(req.user.sub));if(!result.changes)return bad(res,'Kunci tidak ditemukan.',404);res.json({message:'Public key berhasil dicabut.'});});

api.post('/signatures',requireAuth,(req,res)=>{const p=signatureSchema.safeParse(req.body);if(!p.success)return bad(res,'Metadata signature tidak valid.');const data=p.data;const key=db.prepare('SELECT id FROM public_keys WHERE fingerprint=? AND user_id=? AND revoked_at IS NULL').get(data.signer_identity.key_fingerprint,Number(req.user.sub));if(!key)return bad(res,'Public key belum terdaftar atau sudah dicabut.',422);const info=db.prepare('INSERT INTO document_signatures(user_id,public_key_id,document_name,document_hash,signature_r,signature_s,signed_at) VALUES(?,?,?,?,?,?,?)').run(Number(req.user.sub),key.id,data.document_name,data.document_hash.toLowerCase(),data.signature.r.toLowerCase(),data.signature.s.toLowerCase(),data.timestamp);db.prepare('INSERT INTO activity_logs(user_id,action,document_name,detail) VALUES(?,?,?,?)').run(Number(req.user.sub),'DOC_SIGNED',data.document_name,'Metadata signature disimpan; isi dokumen tidak disimpan.');res.status(201).json({signature:{id:info.lastInsertRowid,document_name:data.document_name,document_hash:data.document_hash, signed_at:data.timestamp}})});
api.post('/activity',requireAuth,(req,res)=>{const p=activitySchema.safeParse(req.body);if(!p.success)return bad(res,'Data aktivitas tidak valid.');const info=db.prepare('INSERT INTO activity_logs(user_id,action,document_name,detail) VALUES(?,?,?,?)').run(Number(req.user.sub),p.data.action,p.data.document_name||null,p.data.detail||null);res.status(201).json({activity:{id:info.lastInsertRowid,...p.data}})});
api.get('/activity',requireAuth,(req,res)=>{const rows=db.prepare('SELECT id,action,document_name,detail,created_at FROM activity_logs WHERE user_id=? ORDER BY id DESC LIMIT 100').all(Number(req.user.sub));res.json({activities:rows})});
api.get('/stats',requireAuth,(req,res)=>{const uid=Number(req.user.sub);const counts=db.prepare(`SELECT COUNT(*) AS total, SUM(action='DOC_SIGNED') AS signed, SUM(action='DOC_VERIFIED_VALID') AS verified_valid, SUM(action='DOC_VERIFIED_INVALID') AS verified_invalid, SUM(action='KEY_PUBLISHED') AS keys_published FROM activity_logs WHERE user_id=?`).get(uid);res.json({stats:{total_activities:counts.total||0,documents_signed:counts.signed||0,documents_verified_valid:counts.verified_valid||0,documents_verified_invalid:counts.verified_invalid||0,public_keys:counts.keys_published||0}})});
