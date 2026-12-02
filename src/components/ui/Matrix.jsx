'use client';

import { useEffect, useRef, useState } from 'react';
import { desktop, found } from '@/lib/eggs';

const WORD = 'matrix';
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*()+=-_[]{}<>?/\\|;:';
const SIZE = 16;
const TYPE_MS = 75;
const HOLD_MS = 1700;
const FADE_MS = 700;

const pick = () => CHARS[Math.floor(Math.random() * CHARS.length)];

function rain(canvas, reduced) {
    const ctx = canvas.getContext('2d');
    const mono = getComputedStyle(document.body).getPropertyValue('--font-geist-mono').trim() || 'ui-monospace';
    let cols = 0;
    let rows = 0;
    let grid = [];
    let streams = [];
    let raf = 0;
    const start = performance.now();

    const spawn = (initial) => ({
        head: initial ? -Math.random() * rows * 0.9 : -Math.random() * rows * 0.4,
        len: 6 + Math.floor(Math.random() * rows * 0.7),
        speed: 0.22 + Math.random() * 0.55,
    });

    const resize = () => {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = window.innerWidth * ratio;
        canvas.height = window.innerHeight * ratio;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        cols = Math.ceil(window.innerWidth / SIZE);
        rows = Math.ceil(window.innerHeight / SIZE) + 1;
        grid = Array.from({ length: cols * rows }, pick);
        streams = Array.from({ length: cols }, () => spawn(true));
        if (reduced) streams.forEach((s) => { s.head = Math.random() * rows * 1.4; });
    };

    const draw = (now) => {
        const fade = reduced ? 1 : Math.min((now - start) / 1400, 1);
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        ctx.fillStyle = `rgba(0, 0, 0, ${0.93 * fade})`;
        ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
        ctx.font = `${SIZE}px ${mono}, monospace`;
        ctx.textBaseline = 'top';

        for (let i = 0; i < cols * 0.6; i++) grid[Math.floor(Math.random() * grid.length)] = pick();

        streams.forEach((s, c) => {
            if (!reduced) s.head += s.speed;
            const head = Math.floor(s.head);
            for (let r = Math.max(head - s.len, 0); r <= Math.min(head, rows - 1); r++) {
                const age = head - r;
                ctx.fillStyle = age === 0 ? '#e6ffe6' : age < 4 ? '#5dff7a' : age < s.len * 0.6 ? '#00d636' : '#007a1f';
                ctx.fillText(grid[c * rows + r], c * SIZE, r * SIZE);
            }
            if (head - s.len > rows) streams[c] = spawn(false);
        });
    };

    const tick = (now) => {
        draw(now);
        raf = requestAnimationFrame(tick);
    };

    resize();
    if (reduced) draw(performance.now());
    else raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);

    return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', resize);
    };
}

export default function Matrix({ text }) {
    const [active, setActive] = useState(false);
    const [leaving, setLeaving] = useState(false);
    const [typed, setTyped] = useState('');
    const [pills, setPills] = useState(false);
    const [red, setRed] = useState(false);
    const canvasRef = useRef(null);
    const blueRef = useRef(null);
    const activeRef = useRef(false);
    const timers = useRef([]);

    const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));

    const leave = () => {
        if (!activeRef.current) return;
        setLeaving(true);
        later(() => {
            activeRef.current = false;
            timers.current.forEach(clearTimeout);
            timers.current = [];
            document.documentElement.classList.remove('is-matrix');
            setActive(false);
            setLeaving(false);
            setTyped('');
            setPills(false);
            setRed(false);
            found('matrix');
        }, FADE_MS);
    };

    useEffect(() => {
        let buffer = '';
        const onKey = (e) => {
            if (activeRef.current) {
                if (e.key === 'Escape') leave();
                return;
            }
            if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1 || !desktop()) return;
            if (e.target.closest?.('input, textarea, select, [contenteditable], .ide-out')) return;
            buffer = (buffer + e.key.toLowerCase()).slice(-WORD.length);
            if (buffer !== WORD) return;
            buffer = '';
            activeRef.current = true;
            document.documentElement.classList.add('is-matrix');
            setActive(true);
        };
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('keydown', onKey);
            timers.current.forEach(clearTimeout);
            document.documentElement.classList.remove('is-matrix');
        };
    }, []);

    useEffect(() => {
        if (!active || !canvasRef.current) return;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const stop = rain(canvasRef.current, reduced);

        let at = 1600;
        text.lines.forEach((line) => {
            for (let i = 1; i <= line.length; i++) {
                const slice = line.slice(0, i);
                later(() => setTyped(slice), at + i * TYPE_MS);
            }
            at += line.length * TYPE_MS + HOLD_MS;
            later(() => setTyped(''), at);
            at += 400;
        });
        later(() => setPills(true), at);

        return stop;
    }, [active, text]);

    useEffect(() => {
        if (pills) blueRef.current?.focus();
    }, [pills]);

    if (!active) return null;

    return (
        <div className={leaving ? 'matrix is-leaving' : 'matrix'} data-lenis-prevent>
            <canvas ref={canvasRef} className="matrix-rain" aria-hidden="true" />
            {!red && (
                <div className="matrix-term" role="status">
                    {pills ? (
                        <div className="matrix-pills">
                            <button ref={blueRef} type="button" className="is-blue" onClick={leave}>
                                <strong>{text.blue}</strong>
                                <span>{text.blueHint}</span>
                            </button>
                            <button type="button" className="is-red" onClick={() => setRed(true)}>
                                <strong>{text.red}</strong>
                                <span>{text.redHint}</span>
                            </button>
                        </div>
                    ) : (
                        <p>
                            {typed}
                            <span className="matrix-caret" aria-hidden="true" />
                        </p>
                    )}
                </div>
            )}
            <button type="button" className="matrix-exit" onClick={leave}>{text.exit}</button>
        </div>
    );
}
