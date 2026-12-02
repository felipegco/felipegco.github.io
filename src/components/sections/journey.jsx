'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { loadMotion } from '@/lib/motion';
import { useToday } from '@/lib/use-today';

const SEMESTER_STARTS = [[2024, 2], [2024, 7], [2025, 2], [2025, 7], [2026, 2], [2026, 7], [2027, 2], [2027, 7]]
    .map(([y, m]) => Date.UTC(y, m, 1));
const TOTAL_SEMS = SEMESTER_STARTS.length;

const IT_SINCE = { year: 2024, month: 2 };

const MARGIN = 32;

const RESUME = '/resume.pdf';

function useCurrentSemester(today) {
    return useMemo(() => {
        const started = SEMESTER_STARTS.filter((start) => start <= today.getTime()).length;
        return Math.min(Math.max(started, 1), TOTAL_SEMS);
    }, [today]);
}

function useTimeInIT(today, { year, month, and }) {
    return useMemo(() => {
        const months = (today.getUTCFullYear() - IT_SINCE.year) * 12 + today.getUTCMonth() - IT_SINCE.month;
        const y = Math.floor(months / 12);
        const m = months % 12;
        const parts = [];
        if (y) parts.push(`${y} ${year[y === 1 ? 0 : 1]}`);
        if (m || !y) parts.push(`${m} ${month[m === 1 ? 0 : 1]}`);
        return parts.join(and ? ` ${and} ` : ' ');
    }, [today, year, month, and]);
}

function Barcode({ seed }) {
    const bars = [];
    let x = 0;
    for (let i = 0; i < 46; i++) {
        const code = seed.charCodeAt(i % seed.length) + i * 7;
        const w = 1 + (code % 3);
        if (i % 2 === 0) bars.push(<rect key={i} x={x} y="0" width={w} height="56" />);
        x += w + (code % 2) + 1;
    }
    return (
        <svg className="journey-barcode" viewBox={`0 0 ${x} 56`} preserveAspectRatio="none" aria-hidden="true">
            {bars}
        </svg>
    );
}

function Line({ label, value }) {
    return (
        <p className="journey-line">
            <span>{label}</span>
            {label && <span className="journey-dots" aria-hidden="true" />}
            <span>{value}</span>
        </p>
    );
}

export default function Journey({ dict, builtAt }) {
    const today = useToday(builtAt);
    const semester = useCurrentSemester(today);
    const timeInIT = useTimeInIT(today, dict.total);
    const sectionRef = useRef(null);
    const feedRef = useRef(null);
    const sheetRef = useRef(null);
    const [printing, setPrinting] = useState(false);

    useEffect(() => {
        const section = sectionRef.current;
        const feed = feedRef.current;
        const sheet = sheetRef.current;
        if (!section || !feed || !sheet) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const blocks = [...sheet.querySelectorAll('[data-print]')];
        let trigger = null;
        let removeStops = null;
        let disposed = false;
        let ends = [];
        let progress = 0;

        const measure = () => {
            ends = blocks.map((b, i) => (i === blocks.length - 1 ? sheet.offsetHeight : b.offsetTop + b.offsetHeight + MARGIN));
        };

        const apply = () => {
            const s = progress * blocks.length;
            const k = Math.min(Math.floor(s), blocks.length - 1);
            const from = k === 0 ? 0 : ends[k - 1];
            const printed = from + (ends[k] - from) * (s - k);
            sheet.style.transform = `translateY(${feed.clientHeight - printed}px)`;
        };

        const fits = () => {
            const room = feed.clientHeight;
            return ends.every((end, i) => end - (i === 0 ? 0 : ends[i - 1]) <= room);
        };

        let motion = null;

        const flatten = () => {
            trigger?.kill();
            trigger = null;
            removeStops?.();
            removeStops = null;
            sheet.style.transform = '';
            section.classList.remove('is-printing');
            motion.ScrollTrigger.refresh();
        };

        let frame = 0;
        const later = (fn) => () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(fn);
        };

        const resize = new ResizeObserver(later(() => {
            if (!trigger) return;
            measure();
            if (!fits()) flatten();
            else apply();
        }));

        const grow = new ResizeObserver(later(() => {
            if (!trigger) return;
            measure();
            apply();
        }));

        Promise.all([loadMotion(), document.fonts.ready]).then(([loaded]) => {
            if (disposed) return;
            motion = loaded;
            section.classList.add('is-printing');
            measure();
            if (!fits()) {
                section.classList.remove('is-printing');
                return;
            }
            setPrinting(true);
            motion.ScrollTrigger.refresh();
            trigger = motion.ScrollTrigger.create({
                trigger: section,
                start: 'top bottom',
                end: 'bottom bottom',
                onUpdate: (self) => {
                    progress = self.progress;
                    apply();
                },
            });
            progress = trigger.progress;
            apply();
            resize.observe(feed);
            grow.observe(sheet);
            removeStops = motion.addStops(() => blocks.map((_, k) => trigger.start + (k + 1) * window.innerHeight));
        });

        return () => {
            disposed = true;
            cancelAnimationFrame(frame);
            resize.disconnect();
            grow.disconnect();
            removeStops?.();
            trigger?.kill();
        };
    }, []);

    const [experience, education, courses] = dict.groups;

    const group = (g) => (
        <div className="journey-group" key={g.name}>
            <h3>{g.name}</h3>
            <ul>
                {g.items.map((item) => (
                    <li key={item.name}>
                        <div className="journey-row">
                            <span>{item.name}</span>
                            <span>{item.when}</span>
                        </div>
                        <p className="journey-desc">
                            {item.desc.replace('{n}', semester).replace('{total}', TOTAL_SEMS)}
                        </p>
                        {item.tools && <p className="journey-tools">{item.tools}</p>}
                        {item.details && (
                            <details className="journey-details">
                                <summary>{dict.more}</summary>
                                <ul>
                                    {item.details.map((d) => <li key={d}>{d}</li>)}
                                </ul>
                            </details>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );

    return (
        <section id="journey" className="journey" ref={sectionRef} aria-labelledby="journey-title" data-slide>
            <div className="journey-stage">
                <div className="journey-feed" ref={feedRef}>
                    <div className="journey-sheet" ref={sheetRef} data-reveal={printing ? undefined : ''}>
                        <div data-print>
                            <h2 id="journey-title">{dict.title}</h2>
                            <p className="journey-note">{dict.note}</p>
                            {group(experience)}
                        </div>

                        <div data-print>
                            {group(education)}
                            {group(courses)}
                        </div>

                        <div data-print className="journey-total">
                            <h3>{dict.total.title}</h3>
                            <Line label={dict.total.time} value={timeInIT} />
                            <Line
                                label={dict.total.semester}
                                value={(
                                    <>
                                        {semester}/{TOTAL_SEMS}{' '}
                                        <span className="journey-meter" style={{ '--done': semester / TOTAL_SEMS }} aria-hidden="true" />
                                    </>
                                )}
                            />
                            {dict.total.studyingValue.map((value, i) => (
                                <Line key={value} label={i === 0 ? dict.total.studying : ''} value={value} />
                            ))}
                            <a href={RESUME} className="journey-download" download>
                                <Barcode seed="felipegco" />
                                <span>{dict.total.download}</span>
                            </a>
                        </div>
                    </div>
                </div>
                <div className="journey-printer" aria-hidden="true">
                    <span className="journey-slot" />
                    <span className="journey-led" />
                </div>
            </div>
        </section>
    );
}
