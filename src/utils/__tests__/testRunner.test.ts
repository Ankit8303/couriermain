import { describe, expect, it } from 'vitest'
import { runTestScript } from '../testRunner'

function makeContext(overrides: Partial<Parameters<typeof runTestScript>[1]> = {}) {
  return {
    status: 200,
    statusText: 'OK',
    responseTime: 120,
    bodyText: JSON.stringify({
      id: 42,
      name: 'RelayAPI',
      tags: ['api', 'rest'],
      meta: { active: true, count: 3 },
      empty: null,
    }),
    headers: [
      { key: 'Content-Type', value: 'application/json' },
      { key: 'X-Request-Id', value: 'req-999' },
    ],
    envVars: { baseUrl: 'https://api.example.com' },
    globalVars: { appName: 'RelayAPI' },
    ...overrides,
  }
}

describe('runTestScript', () => {
  it('returns empty results when script is empty or whitespace', () => {
    const out = runTestScript('   \n  ', makeContext())
    expect(out).toEqual({
      results: [],
      envUpdates: {},
      globalUpdates: {},
    })
  })

  it('tracks pm.test pass and fail results', () => {
    const script = `
      pm.test("passes", function () {
        pm.expect(pm.response.code).to.equal(200);
      });
      pm.test("fails", function () {
        pm.expect(pm.response.code).to.equal(404);
      });
    `
    const out = runTestScript(script, makeContext())

    expect(out.scriptError).toBeUndefined()
    expect(out.results).toHaveLength(2)
    expect(out.results[0]).toEqual({ name: 'passes', passed: true })
    expect(out.results[1].name).toBe('fails')
    expect(out.results[1].passed).toBe(false)
    expect(out.results[1].error).toContain('200')
    expect(out.results[1].error).toContain('404')
  })

  it('supports all pm.expect assertions and .not negations', () => {
    const script = `
      pm.test("assertions", function () {
        const json = pm.response.json();
        pm.expect(pm.response.code).to.equal(200);
        pm.expect(pm.response.code).to.not.equal(500);
        pm.expect(json.tags).to.eql(['api', 'rest']);
        pm.expect(json.tags).to.not.eql(['graphql']);
        pm.expect(pm.response.responseTime).to.be.above(50);
        pm.expect(pm.response.responseTime).to.be.below(500);
        pm.expect(json.name).to.include('Relay');
        pm.expect(json.tags).to.include('rest');
        pm.expect(json.meta).to.include({ active: true });
        pm.expect(json.name).to.not.include('Other');
        pm.expect(json).to.have.property('id');
        pm.expect(json).to.have.property('id', 42);
        pm.expect(json).to.not.have.property('missing');
        pm.expect(json).to.be.a('object');
        pm.expect(json.tags).to.be.an('array');
        pm.expect(json.tags).to.not.be.a('string');
        pm.expect(json.meta.active).to.be.true;
        pm.expect(false).to.be.false;
        pm.expect(json.empty).to.be.null;
        pm.expect(json.missing).to.be.undefined;
        pm.expect(json.id).to.not.be.null;
      });
    `

    const out = runTestScript(script, makeContext())

    expect(out.scriptError).toBeUndefined()
    expect(out.results).toEqual([{ name: 'assertions', passed: true }])
  })

  it('provides pm.response.json() and case-insensitive pm.response.headers.get()', () => {
    const script = `
      pm.test("response helpers", function () {
        const data = pm.response.json();
        pm.expect(data.name).to.equal('RelayAPI');
        pm.expect(pm.response.headers.get('content-type')).to.equal('application/json');
        pm.expect(pm.response.headers.get('X-REQUEST-ID')).to.equal('req-999');
        pm.expect(pm.response.headers.get('X-Missing')).to.be.undefined;
      });
    `

    const out = runTestScript(script, makeContext())

    expect(out.results).toEqual([{ name: 'response helpers', passed: true }])
  })

  it('supports pm.environment.get/set and pm.globals.get/set', () => {
    const script = `
      pm.test("env and globals", function () {
        pm.expect(pm.environment.get('baseUrl')).to.equal('https://api.example.com');
        pm.expect(pm.globals.get('appName')).to.equal('RelayAPI');
        pm.environment.set('token', 'abc-123');
        pm.environment.set('count', 5);
        pm.globals.set('lastStatus', pm.response.code);
        pm.expect(pm.environment.get('token')).to.equal('abc-123');
        pm.expect(pm.globals.get('lastStatus')).to.equal('200');
      });
    `

    const out = runTestScript(script, makeContext())

    expect(out.results).toEqual([{ name: 'env and globals', passed: true }])
    expect(out.envUpdates).toEqual({ token: 'abc-123', count: '5' })
    expect(out.globalUpdates).toEqual({ lastStatus: '200' })
  })

  it('captures syntax errors and runtime errors in scriptError', () => {
    const syntaxOut = runTestScript('pm.test("broken", () => { const x = ; });', makeContext())
    expect(syntaxOut.scriptError).toBeTruthy()
    expect(syntaxOut.results).toEqual([])

    const runtimeOut = runTestScript(
      `
        pm.test("runs before crash", function () {
          pm.expect(1).to.equal(1);
        });
        nonExistentFunctionCall();
      `,
      makeContext()
    )
    expect(runtimeOut.scriptError).toBeTruthy()
    expect(runtimeOut.results).toEqual([{ name: 'runs before crash', passed: true }])
  })
})
