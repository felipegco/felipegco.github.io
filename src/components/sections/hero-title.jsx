'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

const POOL = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!@#$%^&*()_+');
const SPEED = 60;
const ITERATIONS = 10;
const RADIUS = 1.1;

const isSpace = (char) => /\s/.test(char);
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const widths = new Map();
let context = null;

function advance(font, glyph) {
    const key = `${font}|${glyph}`;
    if (!widths.has(key)) {
        context = context || document.createElement('canvas').getContext('2d');
        context.font = font;
        widths.set(key, context.measureText(glyph).width);
    }
    return widths.get(key);
}

export default function HeroTitle({ id, lines }) {
    const cells = useMemo(
        () => lines.flatMap((line, row) => Array.from(line).map((char) => ({ char, row }))),
        [lines],
    );

    const [frame, setFrame] = useState(() => ({
        shown: cells.map(({ char }, i) => (isSpace(char) ? char : POOL[(char.codePointAt(0) + i * 7) % POOL.length])),
        revealed: cells.map(({ char }) => isSpace(char)),
        tint: cells.map(({ char }) => (isSpace(char) ? 0 : 1)),
        squeeze: cells.map(() => 1),
    }));

    const titleRef = useRef(null);
    const cellRefs = useRef([]);
    const centers = useRef([]);
    const mask = useRef(cells.map(({ char }) => isSpace(char)));
    const heat = useRef(cells.map(() => 0));
    const queue = useRef([]);
    const pointer = useRef(null);
    const timer = useRef(0);
    const font = useRef(null);

    const fit = (i, glyph) => {
        if (!font.current) {
            const style = getComputedStyle(titleRef.current);
            font.current = {
                font: `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
                spacing: parseFloat(style.letterSpacing) || 0,
            };
        }
        const { font: f, spacing } = font.current;
        const room = advance(f, cells[i].char) + spacing;
        const need = advance(f, glyph) + spacing;
        return need > room ? Math.max(0.05, room / need) : 1;
    };

    const paint = () => {
        const next = { shown: [], revealed: [], tint: [], squeeze: [] };
        cells.forEach(({ char }, i) => {
            const blank = isSpace(char);
            const hot = blank ? 0 : heat.current[i];
            const hidden = !blank && !mask.current[i];
            const scrambled = hidden || (hot > 0 && Math.random() < hot * 2);
            const glyph = scrambled ? POOL[Math.floor(Math.random() * POOL.length)] : char;
            next.shown.push(glyph);
            next.revealed.push(!scrambled);
            next.tint.push(!scrambled ? 0 : hidden ? 1 : Math.min(1, hot * 1.5));
            next.squeeze.push(scrambled ? fit(i, glyph) : 1);
        });
        setFrame(next);
    };

    const measure = () => {
        const box = titleRef.current.getBoundingClientRect();
        centers.current = cells.map(({ char }, i) => {
            const cell = cellRefs.current[i];
            if (isSpace(char) || !cell) return null;
            const rect = cell.getBoundingClientRect();
            return { x: rect.left - box.left + rect.width / 2, y: rect.top - box.top + rect.height / 2 };
        });
    };

    const warm = () => {
        const box = pointer.current ? titleRef.current.getBoundingClientRect() : null;
        const radius = parseFloat(getComputedStyle(titleRef.current).fontSize) * RADIUS;
        let active = false;
        cells.forEach(({ char }, i) => {
            if (isSpace(char)) return;
            let target = 0;
            const center = centers.current[i];
            if (box && center) {
                const d = Math.hypot(box.left + center.x - pointer.current.x, box.top + center.y - pointer.current.y) / radius;
                if (d < 1) target = 1 - d * d * (3 - 2 * d);
            }
            const value = Math.max(heat.current[i] - 1 / ITERATIONS, target);
            heat.current[i] = value > 0.001 ? value : 0;
            if (heat.current[i] > 0) active = true;
        });
        return active;
    };

    const tick = () => {
        if (queue.current.length) {
            const i = queue.current.shift();
            mask.current = mask.current.slice();
            mask.current[i] = true;
        }
        const active = warm();
        paint();
        if (!queue.current.length && !active) {
            clearInterval(timer.current);
            timer.current = 0;
        }
    };

    const start = () => {
        if (!timer.current) timer.current = setInterval(() => engine.current.tick(), SPEED);
    };

    const engine = useRef(null);
    useLayoutEffect(() => {
        engine.current = { tick, paint };
    });

    useLayoutEffect(() => {
        if (!reduced()) return;
        mask.current = cells.map(() => true);
        engine.current.paint();
    }, [cells]);

    useEffect(() => {
        const title = titleRef.current;
        if (!title || reduced()) return;
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            queue.current = cells.map((_, i) => i).filter((i) => !mask.current[i]);
            start();
        }, { threshold: 0.1 });
        observer.observe(title);

        const resize = new ResizeObserver(() => {
            font.current = null;
            if (pointer.current) measure();
        });
        resize.observe(title);

        return () => {
            observer.disconnect();
            resize.disconnect();
            clearInterval(timer.current);
            timer.current = 0;
        };
    }, [cells]);

    const track = (e) => {
        if (reduced()) return;
        if (!pointer.current) measure();
        pointer.current = { x: e.clientX, y: e.clientY };
        start();
    };

    const release = () => {
        pointer.current = null;
    };

    const rows = lines.map((_, row) => {
        const words = [];
        let word = null;
        cells.forEach(({ char, row: r }, i) => {
            if (r !== row) return;
            if (isSpace(char)) {
                words.push(char);
                word = null;
                return;
            }
            if (!word) {
                word = { key: i, letters: [] };
                words.push(word);
            }
            word.letters.push(i);
        });
        return words;
    });

    return (
        <h1
            id={id}
            ref={titleRef}
            className="hero-title"
            onPointerEnter={track}
            onPointerMove={track}
            onPointerDown={track}
            onPointerLeave={release}
        >
            <span className="visually-hidden">{lines.join(' ')}</span>
            {rows.map((words, row) => (
                <span key={row} className="line" aria-hidden="true">
                    {words.map((group) =>
                        typeof group === 'string' ? (
                            group
                        ) : (
                            <span key={group.key} className="word">
                                {group.letters.map((i) => {
                                    const revealed = frame.revealed[i];
                                    return (
                                        <span
                                            key={i}
                                            ref={(node) => {
                                                cellRefs.current[i] = node;
                                            }}
                                            className={revealed ? 'cell' : 'cell is-code'}
                                            style={revealed ? undefined : { '--tint': `${Math.round(frame.tint[i] * 100)}%` }}
                                        >
                                            {revealed ? (
                                                cells[i].char
                                            ) : (
                                                <>
                                                    <span className="ghost">{cells[i].char}</span>
                                                    <span className="code" style={{ '--squeeze': frame.squeeze[i] }}>{frame.shown[i]}</span>
                                                </>
                                            )}
                                        </span>
                                    );
                                })}
                            </span>
                        ),
                    )}
                </span>
            ))}
        </h1>
    );
}
