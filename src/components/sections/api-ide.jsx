'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { loadMotion } from '@/lib/motion';
import { analyze, compileLog, httpError } from '@/lib/java-sim';
import { desktop, found, nightPhase } from '@/lib/eggs';

const WIDTH = 40;
const VISIBLE = 11;
const Z = { code: -120, request: 70, response: 20, front: 150, back: 30 };
const EGGS = { '/coffee': 'teapot', '/cafe': 'teapot', '/teapot': 'teapot', '/hire': 'hire', '/contratar': 'hire' };
const EGG_PATHS = new Set(Object.keys(EGGS));
const EXIT = /^[ \t]*System\.exit\([^)]*\);?[ \t]*\n?/m;
const VIM_TRIES = ["E21: Cannot make changes, 'modifiable' is off", "E45: 'readonly' option is set (add ! to override)"];

function vimCommand(command, api) {
    if (command === 'q') return 'E37: No write since last change (add ! to override)';
    if (['q!', 'qa!', 'wq', 'wq!', 'x', 'x!'].includes(command)) return api.vim.exit;
    if (command === 'w') return "E45: 'readonly' option is set (add ! to override)";
    if (command === 'w!') return "E212: Can't open file for writing";
    if (!command) return '';
    return `E492: Not an editor command: ${command}`;
}

function format(body) {
    if (Array.isArray(body)) return `[\n${body.map((v) => `  ${JSON.stringify(v)}`).join(',\n')}\n]`;
    const rows = Object.entries(body).map(([k, v]) => {
        const head = `  "${k}": `;
        if (!Array.isArray(v)) return head + JSON.stringify(v);
        const items = v.map((item) => JSON.stringify(item));
        const inline = `[${items.join(', ')}]`;
        if (head.length + inline.length <= WIDTH) return head + inline;
        const lines = [];
        let line = '';
        items.forEach((item) => {
            if (line && line.length + item.length + 2 > WIDTH - 4) {
                lines.push(`${line},`);
                line = item;
            } else {
                line = line ? `${line}, ${item}` : item;
            }
        });
        lines.push(line);
        return `${head}[\n${lines.map((l) => `    ${l}`).join('\n')}\n  ]`;
    });
    return `{\n${rows.join(',\n')}\n}`;
}

const JSON_TOKEN = /("[^"]*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g;

function highlightJson(text) {
    const parts = [];
    let last = 0;
    for (const m of text.matchAll(JSON_TOKEN)) {
        if (m.index > last) parts.push(text.slice(last, m.index));
        if (m[1] && m[2]) parts.push(<span key={m.index} className="k">{m[1]}</span>, m[2]);
        else parts.push(<span key={m.index} className={m[1] ? 's' : 'n'}>{m[0]}</span>);
        last = m.index + m[0].length;
    }
    if (last < text.length) parts.push(text.slice(last));
    return parts;
}

const JAVA_TOKEN = /(@\w+)|("[^"]*")|\b(public|private|final|class|return)\b|\b([A-Z]\w*)\b/g;
const JAVA_CLASS = ['a', 's', 'k', 't'];

function highlightJava(text) {
    const parts = [];
    let last = 0;
    for (const m of text.matchAll(JAVA_TOKEN)) {
        if (m.index > last) parts.push(text.slice(last, m.index));
        const kind = [1, 2, 3, 4].find((g) => m[g]);
        parts.push(<span key={m.index} className={JAVA_CLASS[kind - 1]}>{m[0]}</span>);
        last = m.index + m[0].length;
    }
    if (last < text.length) parts.push(text.slice(last));
    return parts;
}

function controllerSource(api) {
    const lines = [
        '@RestController',
        '@RequestMapping("/api")',
        '@RequiredArgsConstructor',
        `public class ${api.controller} {`,
        '',
        ...api.fields.map((text) => `    ${text}`),
    ];
    api.topics.forEach((topic) => {
        const name = topic.path.split('/').pop();
        lines.push('', `    @GetMapping("/${name}")`, `    public ${topic.type} ${name}() {`, `        return ${topic.call};`, '    }');
    });
    lines.push('}');
    return lines.join('\n');
}

function bodyOf(topic, work, journey) {
    if (topic.body) return topic.body;
    if (topic.id === 'projetos') {
        return Object.fromEntries(
            Object.entries(work.categories).map(([id, label]) => [
                label.toLowerCase(),
                work.projects.filter((p) => p.category === id).map((p) => p.name),
            ]),
        );
    }
    return journey.groups[0].items.map((item) => `${item.name} · ${item.when}`);
}

export default function ApiIde({ api, work, journey }) {
    const topics = api.topics;
    const original = useMemo(() => controllerSource(api), [api]);
    const known = useMemo(() => new Set(topics.map((t) => t.call)), [topics]);
    const paths = useMemo(() => new Set(topics.map((t) => t.path)), [topics]);
    const [code, setCode] = useState(original);
    const [editing, setEditing] = useState(false);
    const [scroll, setScroll] = useState({ top: 0, left: 0 });
    const [index, setIndex] = useState(0);
    const [reply, setReply] = useState(null);
    const [shown, setShown] = useState('');
    const [running, setRunning] = useState(false);
    const [hit, setHit] = useState(false);
    const [extras, setExtras] = useState([]);
    const [vim, setVim] = useState(null);
    const [off, setOff] = useState(false);
    const [night, setNight] = useState(null);
    const rootRef = useRef(null);
    const rigRef = useRef(null);
    const pulseRef = useRef(null);
    const outRef = useRef(null);
    const codePanelRef = useRef(null);
    const editorRef = useRef(null);
    const source = useRef(original);
    const current = useRef(0);
    const editingRef = useRef(false);
    const extrasRef = useRef([]);
    const vimTries = useRef(0);
    const timers = useRef({ type: 0, wait: 0, hit: 0, edit: 0, vim: 0, exit: 0, night: 0 });

    const analysis = useMemo(() => analyze(code, known, EGG_PATHS), [code, known]);
    const lines = code.split('\n');
    const endpoints = [...topics, ...extras];
    const topic = endpoints[index] ?? topics[0];
    const route = analysis.routes?.find((r) => r.path === topic.path);
    const anchorOf = (result, path) => {
        if (result.error) return result.error.line;
        return result.routes.find((r) => r.path === path)?.start ?? 0;
    };
    const shiftOf = (anchor, count) => Math.min(Math.max(anchor - 1, 0), Math.max(count - VISIBLE, 0));
    const shift = shiftOf(anchorOf(analysis, topic.path), lines.length);

    const stop = () => {
        clearInterval(timers.current.type);
        clearTimeout(timers.current.wait);
        clearTimeout(timers.current.hit);
    };

    const extrasOf = (result) => {
        if (result.error || !result.controller) return [];
        return result.routes
            .filter((r) => r.egg && !paths.has(r.path))
            .map((r) => ({ id: r.path, name: r.path.split('/').pop(), path: r.path, about: api[EGGS[r.egg]].about, custom: true }));
    };

    const respond = (i) => {
        const result = analyze(source.current, known, EGG_PATHS);
        const t = [...topics, ...extrasRef.current][i] ?? topics[0];
        if (result.error) return { ok: false, compile: true, status: api.compileError, text: compileLog(api.file, result.error), anchor: result.error.line, egg: result.error.egg };
        const r = result.controller ? result.routes.find((x) => x.path === t.path) : null;
        const anchor = anchorOf(result, t.path);
        if (!r) return { ok: false, status: '404 Not Found', text: format(httpError(404, 'Not Found', t.path)), anchor };
        if (r.verb !== 'Get') return { ok: false, status: '405 Method Not Allowed', text: format(httpError(405, 'Method Not Allowed', t.path)), anchor };
        if (EGGS[r.egg] === 'teapot') {
            return { ok: false, status: "418 I'm a teapot", text: format({ ...httpError(418, "I'm a teapot", t.path), message: api.teapot.message }), anchor, egg: 'teapot' };
        }
        if (EGGS[r.egg] === 'hire') return { ok: true, status: '201 Created', text: format(api.hire.body), anchor, egg: 'hire' };
        const served = topics.find((x) => x.call === r.call);
        return { ok: true, status: '200 OK', text: format(bodyOf(served, work, journey)), anchor };
    };

    const fly = (i, anchor) => {
        const rig = rigRef.current;
        const pulse = pulseRef.current;
        if (!rig || !pulse || editingRef.current || window.matchMedia('(max-width: 1024px)').matches) return 0;
        const offset = (el) => {
            let x = 0;
            let y = 0;
            let node = el;
            while (node && node !== rig) {
                x += node.offsetLeft;
                y += node.offsetTop;
                node = node.offsetParent;
            }
            return { x, y };
        };
        const chip = rig.querySelector(`[data-topic="${i}"]`);
        const line = rig.querySelector(`[data-line="${anchor}"]`);
        const out = outRef.current;
        if (!chip || !line || !out) return 0;
        const c = offset(chip);
        const l = offset(line);
        const o = offset(out);
        const lineHeight = line.offsetHeight;
        const count = source.current.split('\n').length;
        const a = { x: c.x + chip.offsetWidth / 2, y: c.y + chip.offsetHeight / 2, z: Z.request + 2 };
        const b = { x: l.x + 60, y: l.y - shiftOf(anchor, count) * lineHeight + lineHeight / 2, z: Z.code + 2 };
        const d = { x: o.x + 24, y: o.y + 22, z: Z.response + 2 };
        const at = (p) => `translate3d(${p.x}px, ${p.y}px, ${p.z}px) translate(-50%, -50%)`;
        pulse.animate(
            [
                { transform: at(a), opacity: 0 },
                { transform: at(a), opacity: 1, offset: 0.06 },
                { transform: at(b), opacity: 1, offset: 0.48 },
                { transform: at(b), opacity: 1, offset: 0.58 },
                { transform: at(d), opacity: 1, offset: 0.94 },
                { transform: at(d), opacity: 0 },
            ],
            { duration: 1300, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' },
        );
        return 1200;
    };

    const run = (target, { instant = false } = {}) => {
        stop();
        const i = target < topics.length + extrasRef.current.length ? target : 0;
        setIndex(i);
        current.current = i;
        const result = respond(i);
        if (result.egg) found(result.egg);
        setReply({ ...result, ms: result.compile ? 0 : 24 + Math.round(Math.random() * 30) });
        if (instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setHit(true);
            setRunning(false);
            setShown(result.text);
            return;
        }
        setHit(false);
        setRunning(true);
        setShown('');
        const travel = fly(i, result.anchor);
        timers.current.hit = setTimeout(() => setHit(true), travel ? travel * 0.45 : 0);
        timers.current.wait = setTimeout(() => {
            let at = 0;
            if (outRef.current) outRef.current.scrollTop = 0;
            timers.current.type = setInterval(() => {
                at = Math.min(at + 6, result.text.length);
                setShown(result.text.slice(0, at));
                const out = outRef.current;
                if (out) out.scrollTop = out.scrollHeight;
                if (at === result.text.length) {
                    clearInterval(timers.current.type);
                    setRunning(false);
                }
            }, 16);
        }, travel);
    };

    const edit = (value) => {
        setCode(value);
        source.current = value;
        const result = analyze(value, known, EGG_PATHS);
        if (!result.error) {
            const next = extrasOf(result);
            extrasRef.current = next;
            setExtras(next);
        }
        clearTimeout(timers.current.edit);
        timers.current.edit = setTimeout(() => {
            if (EXIT.test(source.current)) shutdown();
            else run(current.current, { instant: true });
        }, 280);
    };

    const restore = (e) => {
        e.stopPropagation();
        edit(original);
    };

    const open = () => {
        if (editingRef.current || window.matchMedia('(max-width: 1024px)').matches) return;
        editingRef.current = true;
        setEditing(true);
    };

    const close = () => {
        editingRef.current = false;
        setEditing(false);
    };

    const shutdown = () => {
        stop();
        close();
        setOff(true);
        found('exit');
        timers.current.exit = setTimeout(() => {
            edit(source.current.replace(EXIT, ''));
            setOff(false);
        }, 2200);
    };

    const onEditorKey = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            close();
            return;
        }
        if (e.key === 'Tab') {
            e.preventDefault();
            const el = e.currentTarget;
            const { selectionStart: s, selectionEnd: f } = el;
            edit(`${el.value.slice(0, s)}    ${el.value.slice(f)}`);
            requestAnimationFrame(() => el.setSelectionRange(s + 4, s + 4));
        }
    };

    useEffect(() => {
        if (!editing) return;
        const editor = editorRef.current;
        const line = codePanelRef.current?.querySelector('[data-line="0"]');
        if (editor) {
            editor.scrollTop = shift * (line?.offsetHeight ?? 0);
            setScroll({ top: editor.scrollTop, left: 0 });
            editor.focus({ preventScroll: true });
        }
        const onDown = (e) => {
            if (!codePanelRef.current?.contains(e.target) && !e.target.closest?.('.ide-topics')) close();
        };
        document.addEventListener('pointerdown', onDown);
        return () => document.removeEventListener('pointerdown', onDown);
    }, [editing]);

    const say = (text, hold = false) => {
        clearTimeout(timers.current.vim);
        setVim(text ? { text, command: hold } : null);
        if (text && !hold) timers.current.vim = setTimeout(() => setVim(null), 4000);
    };

    const nightCheck = () => {
        const now = new Date();
        if (!desktop() || nightPhase(now.getHours()) !== 'now') return;
        const time = now.toLocaleTimeString(document.documentElement.lang || undefined, { hour: '2-digit', minute: '2-digit' });
        setNight(api.night.text.replace('{time}', time));
        found('night');
    };

    const tryEdit = () => {
        const n = vimTries.current;
        vimTries.current = n + 1;
        found('vim');
        say(VIM_TRIES[n] ?? api.vim.hint);
    };

    const onOutClick = () => {
        if (window.matchMedia('(max-width: 1024px)').matches) return;
        if (!window.getSelection()?.isCollapsed) return;
        tryEdit();
    };

    const onOutKey = (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (vim?.command) {
            e.preventDefault();
            if (e.key === 'Escape') return say(null);
            if (e.key === 'Enter') {
                found('vim');
                return say(vimCommand(vim.text.slice(1), api));
            }
            if (e.key === 'Backspace') return vim.text.length > 1 ? say(vim.text.slice(0, -1), true) : say(null);
            if (e.key.length === 1) say(vim.text + e.key, true);
            return;
        }
        if (e.key === ':') {
            e.preventDefault();
            return say(':', true);
        }
        if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Enter') {
            e.preventDefault();
            tryEdit();
        }
    };

    useEffect(() => {
        loadMotion().then((motion) => motion.followHash());
    }, []);

    useEffect(() => {
        const root = rootRef.current;
        if (!root) return;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let wait = 0;
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            wait = setTimeout(() => run(0), reduced ? 0 : 1400);
            timers.current.night = setTimeout(nightCheck, reduced ? 600 : 4200);
        }, { threshold: 0.4 });
        observer.observe(root);

        let frame = 0;
        const onPointer = (e) => {
            if (e.pointerType === 'touch' || frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                root.style.setProperty('--px', (e.clientX / window.innerWidth - 0.5).toFixed(3));
                root.style.setProperty('--py', (e.clientY / window.innerHeight - 0.5).toFixed(3));
            });
        };
        if (!reduced) window.addEventListener('pointermove', onPointer, { passive: true });

        return () => {
            observer.disconnect();
            clearTimeout(wait);
            clearTimeout(timers.current.edit);
            clearTimeout(timers.current.vim);
            clearTimeout(timers.current.exit);
            clearTimeout(timers.current.night);
            cancelAnimationFrame(frame);
            window.removeEventListener('pointermove', onPointer);
            stop();
        };
    }, []);

    const lineClass = (n) => {
        if (analysis.error?.line === n) return 'is-error';
        if (route && n >= route.start && n <= route.end) return hit ? 'is-on is-hit' : 'is-on';
        return undefined;
    };

    return (
        <div className={['ide', editing && 'is-editing', off && 'is-off'].filter(Boolean).join(' ')} ref={rootRef}>
            <div className="ide-rig" ref={rigRef}>
                <figure
                    className="ide-panel ide-code"
                    ref={codePanelRef}
                    style={{ '--z': `${editing ? Z.front : Z.code}px`, '--d': '0ms' }}
                    title={editing ? undefined : api.edit}
                    onClick={open}
                >
                    <figcaption className="ide-tab ide-file">
                        <span>{api.file}</span>
                        <span className="ide-edit">
                            {code !== original && (
                                <button type="button" onClick={restore}>{api.restore}</button>
                            )}
                            <span>{editing ? api.editing : api.edit}</span>
                        </span>
                    </figcaption>
                    <div className="ide-code-view">
                        <ol
                            aria-hidden="true"
                            style={editing ? { transform: `translate(${-scroll.left}px, ${-scroll.top}px)`, transition: 'none' } : { '--shift': shift }}
                        >
                            {lines.map((text, n) => (
                                <li key={n} data-line={n} className={lineClass(n)}>
                                    {text ? highlightJava(text) : ' '}
                                </li>
                            ))}
                        </ol>
                        {editing && (
                            <textarea
                                ref={editorRef}
                                className="ide-editor"
                                value={code}
                                onChange={(e) => edit(e.target.value)}
                                onScroll={(e) => setScroll({ top: e.currentTarget.scrollTop, left: e.currentTarget.scrollLeft })}
                                onKeyDown={onEditorKey}
                                spellCheck={false}
                                autoCapitalize="off"
                                autoComplete="off"
                                wrap="off"
                                aria-label={api.file}
                                data-lenis-prevent
                            />
                        )}
                    </div>
                </figure>

                <div className="ide-panel ide-request" style={{ '--z': `${editing ? Z.back : Z.request}px`, '--d': '180ms' }}>
                    <h2 className="ide-title">{api.title}</h2>
                    <p className="ide-hint">{api.hint}</p>
                    <div className="ide-topics" role="group" aria-label={api.topicsLabel}>
                        {endpoints.map((t, i) => (
                            <button key={t.id} type="button" className={t.custom ? 'is-custom' : undefined} data-topic={i} aria-pressed={i === index} onClick={() => run(i, { instant: editing })}>
                                {t.name}
                            </button>
                        ))}
                    </div>
                    <p className="ide-about">
                        <code><span className="ide-get">GET</span> {topic.path}</code>
                        <span>{topic.about}</span>
                    </p>
                    <p className="ide-desktop">{api.desktop}</p>
                </div>

                <div className={night ? 'ide-panel ide-response is-warned' : 'ide-panel ide-response'} style={{ '--z': `${Z.response}px`, '--d': '360ms' }}>
                    <p className="ide-tab">
                        <span>{api.response}</span>
                        {reply && (
                            <span className={reply.ok ? 'ide-status' : 'ide-status is-error'}>
                                {reply.status}{reply.ms ? ` · ${reply.ms} ms` : ''}
                            </span>
                        )}
                    </p>
                    {night && (
                        <div className="ide-warn" role="alert">
                            <p>
                                <strong>{api.night.label}</strong>
                                <span>{night}</span>
                            </p>
                            <button type="button" onClick={() => setNight(null)} aria-label={api.night.close}>×</button>
                        </div>
                    )}
                    <pre className={reply?.compile ? 'ide-out is-log' : 'ide-out'} ref={outRef} aria-live="polite" tabIndex={0} onClick={onOutClick} onKeyDown={onOutKey} data-lenis-prevent><code>
                        {reply?.compile ? shown : highlightJson(shown)}
                        {running && <span className="ide-caret" aria-hidden="true" />}
                    </code></pre>
                    {vim && (
                        <p className={vim.command ? 'ide-vim is-command' : 'ide-vim'} role="status">
                            {vim.text}
                            {vim.command && <span className="ide-caret" aria-hidden="true" />}
                        </p>
                    )}
                </div>

                <span className="ide-pulse" ref={pulseRef} aria-hidden="true" />
            </div>
        </div>
    );
}
