const assert = require('node:assert/strict');
const { test } = require('node:test');
const { handler } = require('../netlify/functions/agenda-weather');

test('forecast validates coordinates, coalesces provider calls, and returns only display fields', async t => {
  const fake = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).origin, 'https://api.met.no');
    assert.match(options.headers['User-Agent'], /kemalogretmenim\.com\.tr/);
    return new Response(JSON.stringify({ properties: { timeseries: [{
      time: new Date().toISOString(),
      data: { instant: { details: { air_temperature: 13, relative_humidity: 68 } }, next_6_hours: { summary: { symbol_code: 'fair_day' } } }
    }] } }));
  });
  const event = { httpMethod:'GET', queryStringParameters:{lat:'39.9',lon:'32.9'} };
  assert.equal((await handler({...event, httpMethod:'POST'})).statusCode,405);
  assert.equal((await handler({...event, queryStringParameters:{lat:'39.912',lon:'32.9'}})).statusCode,400);
  const replies = await Promise.all([handler(event),handler(event)]);
  for (const reply of [...replies, await handler(event)]) {
    assert.equal(reply.statusCode,200);
    assert.deepEqual(JSON.parse(reply.body),{temperature:13,symbol:'fair_day',min:13,max:13});
    assert.match(reply.headers['Cache-Control'],/^public, max-age=[1-9]\d+$/);
  }
  assert.equal(fake.mock.callCount(),1);
  fake.mock.mockImplementation(async () => new Response('unavailable',{status:503}));
  assert.equal((await handler({...event,queryStringParameters:{lat:'41',lon:'29'}})).statusCode,503);
});
