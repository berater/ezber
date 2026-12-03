// GET /api/status — senkron ayarlanmış mı? (şifre gerekmez, hiçbir veri döndürmez)
export async function onRequestGet({ env }) {
  return Response.json({ enabled: Boolean(env.DB && env.EZBER_SIFRE) }, { headers: { 'cache-control': 'no-store' } });
}
