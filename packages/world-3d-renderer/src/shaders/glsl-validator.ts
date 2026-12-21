/**
 * Lightweight static GLSL ES 3.00 structural validator for headless unit tests.
 * Verifies balanced delimiters, absence of uninterpolated JS templates or NaN/undefined leaks,
 * and presence of required shader entrypoints/symbols.
 */

export interface GlslValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export function validateGlslShaderSource(
  source: string,
  options: {
    readonly requireMain?: boolean;
    readonly requiredTokens?: readonly string[];
    readonly forbiddenTokens?: readonly string[];
  } = {},
): GlslValidationResult {
  const errors: string[] = [];

  if (!source.trim()) {
    errors.push('Shader source is empty.');
    return { valid: false, errors };
  }

  // Strip // line comments and /* */ block comments before delimiter matching
  const stripped = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

  const stack: string[] = [];
  const pairs: Readonly<Record<string, string>> = {
    ')': '(',
    ']': '[',
    '}': '{',
  };

  for (let i = 0; i < stripped.length; i += 1) {
    const ch = stripped[i];
    if (ch === '(' || ch === '[' || ch === '{') {
      stack.push(ch);
    } else if (ch === ')' || ch === ']' || ch === '}') {
      const expected = pairs[ch];
      const top = stack.pop();
      if (top !== expected) {
        errors.push(
          `Unbalanced delimiter "${ch}" at char ${i} (expected match for "${top ?? 'none'}").`,
        );
        break;
      }
    }
  }
  if (stack.length > 0) {
    errors.push(`Unclosed delimiters at EOF: ${stack.join(' ')}`);
  }

  if (/\$\{/.test(source)) {
    errors.push('Detected uninterpolated JS template literal "${" in GLSL source.');
  }
  if (/\bundefined\b/.test(stripped) || /\bNaN\b/.test(stripped)) {
    errors.push('Detected JS "undefined" or "NaN" token leaked into GLSL source.');
  }

  if (options.requireMain && !/\bvoid\s+main\s*\(\s*\)/.test(stripped)) {
    errors.push('Missing `void main()` entry point.');
  }

  for (const token of options.requiredTokens ?? []) {
    if (!source.includes(token)) {
      errors.push(`Missing required GLSL token: "${token}".`);
    }
  }

  for (const token of options.forbiddenTokens ?? []) {
    if (source.includes(token)) {
      errors.push(`Forbidden GLSL token found: "${token}".`);
    }
  }

  return { valid: errors.length === 0, errors };
}
