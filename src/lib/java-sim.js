const ANNOTATIONS = new Set([
    'RestController',
    'RequestMapping',
    'RequiredArgsConstructor',
    'GetMapping',
    'PostMapping',
    'PutMapping',
    'DeleteMapping',
    'PatchMapping',
]);

const blankStrings = (line) => line.replace(/"(?:[^"\\]|\\.)*"/g, (s) => '"' + ' '.repeat(s.length - 2) + '"');

function fail(lines, line, message, column, detail = []) {
    return { error: { line, message, column: Math.max(column, 0), detail, source: lines[line] ?? '' } };
}

export function analyze(source, known, eggs) {
    const lines = source.split('\n');
    let depth = 0;

    for (let i = 0; i < lines.length; i++) {
        const raw = lines[i];
        if ((raw.match(/"/g) || []).length % 2) return fail(lines, i, 'unclosed string literal', raw.indexOf('"'));
        const code = blankStrings(raw);
        const text = code.trim();
        const annotation = text.match(/^@(\w*)/);
        if (annotation?.[1] === 'Deprecated') {
            const result = fail(lines, i, 'Felipe is not @Deprecated', raw.indexOf('@') + 1, ['  note: still maintained, still shipping']);
            result.error.egg = 'deprecated';
            return result;
        }
        if (annotation && !ANNOTATIONS.has(annotation[1])) {
            return fail(lines, i, 'cannot find symbol', raw.indexOf('@') + 1, [`  symbol: class ${annotation[1] || '?'}`]);
        }
        if (/^(return|private)\b/.test(text) && !text.endsWith(';')) return fail(lines, i, "';' expected", raw.trimEnd().length);
        for (let c = 0; c < code.length; c++) {
            if (code[c] === '{') depth++;
            if (code[c] === '}' && --depth < 0) return fail(lines, i, 'class, interface, enum, or record expected', c);
        }
    }
    if (depth > 0) return fail(lines, lines.length - 1, 'reached end of file while parsing', lines[lines.length - 1].length);

    const classAt = lines.findIndex((line) => /\bclass\s+\w+/.test(line));
    const head = lines.slice(0, Math.max(classAt, 0));
    const controller = head.some((line) => line.trim() === '@RestController');
    const base = head.join('\n').match(/@RequestMapping\("([^"]*)"\)/)?.[1] ?? '';
    const fields = new Set([...source.matchAll(/private\s+final\s+\w+\s+(\w+)\s*;/g)].map((m) => m[1]));
    const routes = [];

    for (let i = 0; i < lines.length; i++) {
        const mapping = lines[i].match(/^\s*@(Get|Post|Put|Delete|Patch)Mapping\("([^"]*)"\)\s*$/);
        if (!mapping) continue;
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;
        if (!/^\s*public\s+.+\s+\w+\s*\(\s*\)\s*\{\s*$/.test(lines[j] ?? '')) {
            return fail(lines, j, '<identifier> expected', (lines[j] ?? '').search(/\S/));
        }
        let level = 0;
        let end = j;
        for (let k = j; k < lines.length; k++) {
            for (const ch of blankStrings(lines[k])) {
                if (ch === '{') level++;
                if (ch === '}') level--;
            }
            if (level === 0) {
                end = k;
                break;
            }
        }
        const path = base + mapping[2];
        if (eggs?.has(mapping[2])) {
            routes.push({ verb: mapping[1], path, call: null, egg: mapping[2], start: i, end });
            continue;
        }
        const at = lines.slice(j + 1, end).findIndex((line) => /^\s*return\b/.test(line));
        if (at < 0) return fail(lines, end, 'missing return statement', lines[end].indexOf('}'));
        const line = j + 1 + at;
        const call = lines[line].trim().replace(/^return\b/, '').replace(/;$/, '').trim();
        const parts = call.match(/^(\w+)\.(\w+)\(\)$/);
        if (!call) return fail(lines, line, 'missing return value', lines[line].indexOf('return'));
        if (!parts) return fail(lines, line, 'not a statement', lines[line].indexOf(call));
        if (!fields.has(parts[1])) {
            return fail(lines, line, 'cannot find symbol', lines[line].indexOf(parts[1]), [`  symbol:   variable ${parts[1]}`]);
        }
        if (!known.has(call)) {
            return fail(lines, line, 'cannot find symbol', lines[line].indexOf('.'), [`  symbol:   method ${parts[2]}()`, `  location: variable ${parts[1]}`]);
        }
        routes.push({ verb: mapping[1], path, call, start: i, end });
    }

    return { controller, routes };
}

export function compileLog(file, error) {
    return [
        `${file}:${error.line + 1}: error: ${error.message}`,
        error.source,
        `${' '.repeat(error.column)}^`,
        ...error.detail,
        '1 error',
    ].join('\n');
}

export function httpError(status, error, path) {
    return { timestamp: new Date().toISOString().slice(0, 19), status, error, path };
}
