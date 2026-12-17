const cache = new Map();
const inflight = new Map();

exports.handler = async event => {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' };
  const reply = (statusCode, value, ttl = 0) => ({
    statusCode, headers: { ...headers, 'Cache-Control': ttl ? `public, max-age=${ttl}` : 'no-store' }, body: JSON.stringify(value)
  });
  if (event.httpMethod !== 'GET') return reply(405, { error: 'GET required' });
  const { lat, lon } = event.queryStringParameters || {};
  if (!/^\d{2}(?:\.\d)?$/.test(lat || '') || !/^\d{2}(?:\.\d)?$/.test(lon || '') ||
      Number(lat) < 36 || Number(lat) > 42.2 || Number(lon) < 25.5 || Number(lon) > 44.9) {
    return reply(400, { error: 'Invalid forecast point' });
  }
  const key = `${Number(lat)},${Number(lon)}`;
  const existing = cache.get(key);
  if (existing?.expires > Date.now()) return reply(200, existing.value, Math.floor((existing.expires - Date.now()) / 1000));
  if (!inflight.has(key)) {
    inflight.set(key, (async () => {
      const query = new URLSearchParams({ lat: String(Number(lat)), lon: String(Number(lon)) });
      const response = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?${query}`, {
        headers: { 'User-Agent': 'KemalOgretmenimAgenda/1.0 (https://kemalogretmenim.com.tr/iletisim.html)' },
        signal: AbortSignal.timeout(6500)
      });
      if (!response.ok) throw new Error('Provider unavailable');
      const series = (await response.json()).properties?.timeseries;
      const point = series?.find(item => Date.parse(item.time) >= Date.now() - 30 * 60000);
      const temperature = point?.data?.instant?.details?.air_temperature;
      if (!Number.isFinite(temperature)) throw new Error('No forecast');
      const value = { temperature, symbol: point.data.next_1_hours?.summary?.symbol_code || point.data.next_6_hours?.summary?.symbol_code || '' };
      // Önümüzdeki 18 saatin en düşük / en yüksek sıcaklığı (günün aralığı için).
      const until = Date.parse(point.time) + 18 * 3600000;
      const temps = series.filter(item => Date.parse(item.time) >= Date.parse(point.time) && Date.parse(item.time) <= until)
        .map(item => item?.data?.instant?.details?.air_temperature).filter(Number.isFinite);
      if (temps.length) { value.min = Math.min(...temps); value.max = Math.max(...temps); }
      const upstreamExpiry = Date.parse(response.headers.get('expires'));
      const expires = Math.max(Date.now() + 1800000, Number.isFinite(upstreamExpiry) ? upstreamExpiry : 0);
      if (cache.size >= 256) cache.delete(cache.keys().next().value);
      cache.set(key, { value, expires });
      return { value, expires };
    })().finally(() => inflight.delete(key)));
  }
  try {
    const { value, expires } = await inflight.get(key);
    return reply(200, value, Math.floor((expires - Date.now()) / 1000));
  } catch {
    return reply(503, { error: 'Forecast unavailable' });
  }
};
