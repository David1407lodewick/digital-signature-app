export function errorHandler(err, req, res, _next) {
  const status = Number(err.status) || 500;
  if (status >= 500) console.error(`[${req.method} ${req.path}] ${err.message}`);
  res.status(status).json({ error: status >= 500 ? 'Terjadi kesalahan pada server.' : err.message });
}
