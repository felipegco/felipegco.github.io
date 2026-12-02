'use client';

import { useEffect, useRef, useState } from 'react';
import { EGG_IDS, desktop, nightPhase } from '@/lib/eggs';

const KEY = 'felipegco:eggs';
const TOAST_MS = 5200;

const BANNER = [
    '  __      _ _',
    ' / _| ___| (_)_ __   ___',
    '| |_ / _ \\ | | \'_ \\ / _ \\',
    '|  _|  __/ | | |_) |  __/',
    '|_|  \\___|_|_| .__/ \\___|',
    '             |_|',
].join('\n');

const HINT_ORDER = ['teapot', 'hire', 'vim', 'matrix', 'night', 'java'];

let greeted = false;

function load() {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
        return Array.isArray(saved) ? saved.filter((id) => EGG_IDS.includes(id)) : [];
    } catch {
        return [];
    }
}

function save(list) {
    try {
        localStorage.setItem(KEY, JSON.stringify(list));
    } catch {}
}

export default function EasterEggs({ eggs }) {
    const [list, setList] = useState([]);
    const [toast, setToast] = useState(null);
    const [open, setOpen] = useState(false);
    const [bump, setBump] = useState(0);
    const listRef = useRef([]);
    const timer = useRef(0);
    const total = EGG_IDS.length;

    useEffect(() => {
        if (greeted || !desktop()) return;
        greeted = true;
        console.log(`%c${BANNER}`, 'color:#3b82f6;font-family:monospace;font-weight:bold');
        console.log(`%c${eggs.greeting}`, 'font-size:14px;font-weight:bold');
        const seen = load();
        if (seen.length === EGG_IDS.length) {
            console.log(`%c${eggs.complete}`, 'color:#86efac;font-size:13px;font-weight:bold');
            return;
        }
        const hints = { ...eggs.hints, night: eggs.night[nightPhase(new Date().getHours())] };
        const open = HINT_ORDER
            .filter((id) => (id === 'java' ? !(seen.includes('exit') && seen.includes('deprecated')) : !seen.includes(id)))
            .map((id) => `  · ${hints[id]}`);
        console.log(`%c${eggs.progress.replace('{n}', seen.length).replace('{total}', EGG_IDS.length)}`, 'color:#3b82f6');
        console.log(open.join('\n'));
    }, [eggs]);

    useEffect(() => {
        const saved = desktop() ? load() : [];
        listRef.current = saved;
        setList(saved);

        const onFound = (e) => {
            const id = e.detail;
            if (!EGG_IDS.includes(id) || listRef.current.includes(id)) return;
            const next = [...listRef.current, id];
            listRef.current = next;
            save(next);
            setList(next);
            setBump((n) => n + 1);
            setToast({ id, count: next.length });
            clearTimeout(timer.current);
            timer.current = setTimeout(() => setToast(null), next.length === total ? TOAST_MS * 1.6 : TOAST_MS);
        };
        window.addEventListener('easter-egg', onFound);
        return () => {
            window.removeEventListener('easter-egg', onFound);
            clearTimeout(timer.current);
        };
    }, [total]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => {
            if (e.key === 'Escape') setOpen(false);
        };
        const onDown = (e) => {
            if (!e.target.closest?.('.eggs')) setOpen(false);
        };
        document.addEventListener('keydown', onKey);
        document.addEventListener('pointerdown', onDown);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('pointerdown', onDown);
        };
    }, [open]);

    if (!list.length) return null;

    const done = list.length === total;
    const dots = (count) => (
        <span className="eggs-dots" aria-hidden="true">
            {EGG_IDS.map((id, i) => <span key={id} className={i < count ? 'is-on' : undefined} />)}
        </span>
    );

    return (
        <div className="eggs">
            {toast && (
                <div key={toast.id} className={toast.count === total ? 'eggs-toast is-done' : 'eggs-toast'} role="status">
                    <p className="eggs-kicker">{eggs.found} · {toast.count}/{total}</p>
                    <p className="eggs-name">{eggs.names[toast.id]}</p>
                    {dots(toast.count)}
                    {toast.count === total && <p className="eggs-done">{eggs.done}</p>}
                </div>
            )}

            {open && (
                <div className="eggs-panel" id="eggs-panel">
                    <p className="eggs-kicker">{eggs.label} · {list.length}/{total}</p>
                    <ul>
                        {EGG_IDS.map((id) => (
                            <li key={id} className={list.includes(id) ? 'is-found' : undefined}>
                                {list.includes(id) ? eggs.names[id] : eggs.missing}
                            </li>
                        ))}
                    </ul>
                    {done && <p className="eggs-done">{eggs.done}</p>}
                </div>
            )}

            <button
                key={bump}
                type="button"
                className={done ? 'eggs-badge is-done' : 'eggs-badge'}
                aria-expanded={open}
                aria-controls="eggs-panel"
                aria-label={open ? eggs.close : eggs.open}
                onClick={() => setOpen((v) => !v)}
            >
                <span>{eggs.label}</span>
                <strong>{list.length}/{total}</strong>
            </button>
        </div>
    );
}
