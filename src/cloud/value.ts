/** Firestore REST 的欄位值與一般 JS 值互轉（只支援本專案用到的型別）。 */
export type Plain = null | boolean | number | string | Plain[] | { [k: string]: Plain };

export type FsValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { timestampValue: string }
  | { arrayValue: { values?: FsValue[] } }
  | { mapValue: { fields?: Record<string, FsValue> } };

export function encodeValue(v: Plain): FsValue {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeValue) } };
  return { mapValue: { fields: encodeFields(v) } };
}

export function encodeFields(obj: { [k: string]: Plain }): Record<string, FsValue> {
  const out: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = encodeValue(v);
  return out;
}

export function decodeValue(v: unknown): Plain {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if ('booleanValue' in o) return Boolean(o.booleanValue);
  if ('integerValue' in o) return Number(o.integerValue);
  if ('doubleValue' in o) return Number(o.doubleValue);
  if ('stringValue' in o) return String(o.stringValue);
  if ('timestampValue' in o) return String(o.timestampValue);
  if ('arrayValue' in o) {
    const values = (o.arrayValue as { values?: unknown[] } | undefined)?.values ?? [];
    return values.map(decodeValue);
  }
  if ('mapValue' in o) return decodeFields((o.mapValue as { fields?: Record<string, unknown> } | undefined)?.fields);
  return null;
}

export function decodeFields(fields: Record<string, unknown> | undefined): { [k: string]: Plain } {
  const out: { [k: string]: Plain } = {};
  if (!fields || typeof fields !== 'object') return out;
  for (const [k, v] of Object.entries(fields)) out[k] = decodeValue(v);
  return out;
}
