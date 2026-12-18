import type { ResponseHeader, TestResult } from '../types/relayapi'

export const TEST_SNIPPETS: { label: string; code: string }[] = [
  {
    label: 'Status 200',
    code: `pm.test("Status code is 200", function () {\n  pm.expect(pm.response.code).to.equal(200);\n});`,
  },
  {
    label: 'Response time < 500ms',
    code: `pm.test("Response time is less than 500ms", function () {\n  pm.expect(pm.response.responseTime).to.be.below(500);\n});`,
  },
  {
    label: 'JSON property check',
    code: `pm.test("Response has expected property", function () {\n  const json = pm.response.json();\n  pm.expect(json).to.be.a("object");\n  pm.expect(json).to.have.property("id");\n});`,
  },
  {
    label: 'Save token to env',
    code: `pm.test("Save token from response", function () {\n  const json = pm.response.json();\n  pm.expect(json).to.have.property("token");\n  pm.environment.set("token", json.token);\n});`,
  },
]

function formatValue(val: unknown): string {
  if (val === undefined) return 'undefined'
  if (val === null) return 'null'
  if (typeof val === 'string') return JSON.stringify(val)
  if (typeof val === 'number' || typeof val === 'boolean') return String(val)
  try {
    return JSON.stringify(val)
  } catch {
    return String(val)
  }
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return false
  }
  if (Array.isArray(a) !== Array.isArray(b)) {
    return false
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i += 1) {
      if (!deepEqual(a[i], b[i])) return false
    }
    return true
  }

  const objA = a as Record<string, unknown>
  const objB = b as Record<string, unknown>
  const keysA = Object.keys(objA)
  const keysB = Object.keys(objB)
  if (keysA.length !== keysB.length) return false

  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(objB, key)) return false
    if (!deepEqual(objA[key], objB[key])) return false
  }
  return true
}

function getValueType(val: unknown): string {
  if (val === null) return 'null'
  if (Array.isArray(val)) return 'array'
  return typeof val
}

interface Expectation {
  readonly to: Expectation
  readonly be: Expectation
  readonly have: Expectation
  readonly not: Expectation
  readonly true: void
  readonly false: void
  readonly null: void
  readonly undefined: void
  equal(expected: unknown): void
  eql(expected: unknown): void
  above(n: number): void
  below(n: number): void
  include(sub: unknown): void
  property(prop: string, val?: unknown): void
  a(typeName: string): void
  an(typeName: string): void
}

function createExpectation(actual: unknown, negated = false): Expectation {
  const assertCondition = (condition: boolean, positiveMsg: string, negativeMsg: string) => {
    const passed = negated ? !condition : condition
    if (!passed) {
      throw new Error(negated ? negativeMsg : positiveMsg)
    }
  }

  const expectation: Expectation = {
    get to() {
      return createExpectation(actual, negated)
    },
    get be() {
      return createExpectation(actual, negated)
    },
    get have() {
      return createExpectation(actual, negated)
    },
    get not() {
      return createExpectation(actual, !negated)
    },
    get true() {
      assertCondition(
        actual === true,
        `Expected ${formatValue(actual)} to be true`,
        `Expected ${formatValue(actual)} not to be true`
      )
      return undefined
    },
    get false() {
      assertCondition(
        actual === false,
        `Expected ${formatValue(actual)} to be false`,
        `Expected ${formatValue(actual)} not to be false`
      )
      return undefined
    },
    get null() {
      assertCondition(
        actual === null,
        `Expected ${formatValue(actual)} to be null`,
        `Expected ${formatValue(actual)} not to be null`
      )
      return undefined
    },
    get undefined() {
      assertCondition(
        actual === undefined,
        `Expected ${formatValue(actual)} to be undefined`,
        `Expected ${formatValue(actual)} not to be undefined`
      )
      return undefined
    },
    equal(expected: unknown) {
      assertCondition(
        actual === expected,
        `Expected ${formatValue(actual)} to equal ${formatValue(expected)}`,
        `Expected ${formatValue(actual)} not to equal ${formatValue(expected)}`
      )
    },
    eql(expected: unknown) {
      assertCondition(
        deepEqual(actual, expected),
        `Expected ${formatValue(actual)} to deeply equal ${formatValue(expected)}`,
        `Expected ${formatValue(actual)} not to deeply equal ${formatValue(expected)}`
      )
    },
    above(n: number) {
      if (typeof actual !== 'number' || Number.isNaN(actual)) {
        throw new Error(`Expected ${formatValue(actual)} to be a number`)
      }
      assertCondition(
        actual > n,
        `Expected ${actual} to be above ${n}`,
        `Expected ${actual} not to be above ${n}`
      )
    },
    below(n: number) {
      if (typeof actual !== 'number' || Number.isNaN(actual)) {
        throw new Error(`Expected ${formatValue(actual)} to be a number`)
      }
      assertCondition(
        actual < n,
        `Expected ${actual} to be below ${n}`,
        `Expected ${actual} not to be below ${n}`
      )
    },
    include(sub: unknown) {
      let includes = false
      if (typeof actual === 'string') {
        includes = actual.includes(String(sub))
      } else if (Array.isArray(actual)) {
        includes = actual.some((item) => item === sub || deepEqual(item, sub))
      } else if (actual !== null && typeof actual === 'object' && sub !== null && typeof sub === 'object') {
        const targetObj = actual as Record<string, unknown>
        const subObj = sub as Record<string, unknown>
        includes = Object.keys(subObj).every(
          (k) => Object.prototype.hasOwnProperty.call(targetObj, k) && deepEqual(targetObj[k], subObj[k])
        )
      }
      assertCondition(
        includes,
        `Expected ${formatValue(actual)} to include ${formatValue(sub)}`,
        `Expected ${formatValue(actual)} not to include ${formatValue(sub)}`
      )
    },
    property(prop: string, val?: unknown) {
      const hasValArg = arguments.length >= 2
      const isObjectLike = actual !== null && (typeof actual === 'object' || typeof actual === 'function')
      const hasProp =
        isObjectLike && Object.prototype.hasOwnProperty.call(actual, prop)

      if (!hasValArg) {
        assertCondition(
          hasProp,
          `Expected ${formatValue(actual)} to have property ${JSON.stringify(prop)}`,
          `Expected ${formatValue(actual)} not to have property ${JSON.stringify(prop)}`
        )
        return
      }

      const propValue = hasProp ? (actual as Record<string, unknown>)[prop] : undefined
      const matches = hasProp && deepEqual(propValue, val)
      assertCondition(
        matches,
        `Expected ${formatValue(actual)} to have property ${JSON.stringify(prop)} equal to ${formatValue(val)}`,
        `Expected ${formatValue(actual)} not to have property ${JSON.stringify(prop)} equal to ${formatValue(val)}`
      )
    },
    a(typeName: string) {
      const normalizedExpected = typeName.toLowerCase()
      const actualType = getValueType(actual)
      assertCondition(
        actualType === normalizedExpected,
        `Expected ${formatValue(actual)} to be a ${normalizedExpected}, got ${actualType}`,
        `Expected ${formatValue(actual)} not to be a ${normalizedExpected}`
      )
    },
    an(typeName: string) {
      this.a(typeName)
    },
  }

  return expectation
}

export function runTestScript(
  script: string,
  context: {
    status: number
    statusText: string
    responseTime: number
    bodyText: string
    headers: ResponseHeader[]
    envVars: Record<string, string>
    globalVars: Record<string, string>
  }
): {
  results: TestResult[]
  envUpdates: Record<string, string>
  globalUpdates: Record<string, string>
  scriptError?: string
} {
  if (!script.trim()) {
    return {
      results: [],
      envUpdates: {},
      globalUpdates: {},
    }
  }

  const results: TestResult[] = []
  const envState: Record<string, string> = { ...context.envVars }
  const globalState: Record<string, string> = { ...context.globalVars }
  const envUpdates: Record<string, string> = {}
  const globalUpdates: Record<string, string> = {}

  const pm = {
    test(name: string, fn: () => void) {
      try {
        fn()
        results.push({ name, passed: true })
      } catch (err) {
        results.push({
          name,
          passed: false,
          error: err instanceof Error ? err.message : String(err),
        })
      }
    },
    expect(val: unknown) {
      return createExpectation(val)
    },
    response: {
      code: context.status,
      status: context.statusText,
      responseTime: context.responseTime,
      text(): string {
        return context.bodyText
      },
      json(): unknown {
        return JSON.parse(context.bodyText)
      },
      headers: {
        get(name: string): string | undefined {
          const target = name.toLowerCase()
          const found = context.headers.find((h) => h.key.toLowerCase() === target)
          return found?.value
        },
      },
    },
    environment: {
      get(key: string): string | undefined {
        return envState[key]
      },
      set(key: string, val: unknown): void {
        const strVal = val === null || val === undefined ? '' : String(val)
        envState[key] = strVal
        envUpdates[key] = strVal
      },
    },
    globals: {
      get(key: string): string | undefined {
        return globalState[key]
      },
      set(key: string, val: unknown): void {
        const strVal = val === null || val === undefined ? '' : String(val)
        globalState[key] = strVal
        globalUpdates[key] = strVal
      },
    },
  }

  try {
    const runner = new Function('pm', script) as (pmApi: typeof pm) => void
    runner(pm)
    return {
      results,
      envUpdates,
      globalUpdates,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return {
      results,
      envUpdates,
      globalUpdates,
      scriptError: message,
    }
  }
}
