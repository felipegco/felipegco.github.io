'use client';

import { useEffect, useRef, useState } from 'react';
import WorkStage from '@/components/sections/work-stage';

const PAGES = { emove: 'e-move' };

function ProjectDetail({ project, index, dict, lang }) {
    const page = PAGES[project.id];
    return (
        <div className="work-detail">
            <p>{project.desc}</p>
            <p className="stack">{project.stack}</p>
            <div className="work-links">
                {page && <a href={`/${lang}/${page}`} className="button" data-open={index}>{dict.inside}</a>}
                {project.code && <a href={project.code} target="_blank" rel="noopener noreferrer">{dict.code}</a>}
                {project.demo && <a href={project.demo} target="_blank" rel="noopener noreferrer">{dict.demo}</a>}
                {!project.code && <span className="private">{project.private ?? dict.private}</span>}
            </div>
        </div>
    );
}

export default function Work({ dict, lang }) {
    const projects = dict.projects;
    const categories = Object.keys(dict.categories).filter((id) => projects.some((p) => p.category === id));
    const [category, setCategory] = useState(categories[0]);
    const shown = projects.map((project, index) => ({ project, index })).filter(({ project }) => project.category === category);
    const [active, setActive] = useState(shown[0].index);
    const [slide, setSlide] = useState(0);
    const listRef = useRef(null);
    const stageRef = useRef(null);
    const switched = useRef(false);

    useEffect(() => {
        const list = listRef.current;
        if (!list) return;
        let frame = 0;
        const update = () => {
            frame = 0;
            const items = [...list.children];
            const start = list.scrollLeft + parseFloat(getComputedStyle(list).paddingLeft);
            let best = 0;
            items.forEach((item, i) => {
                if (Math.abs(item.offsetLeft - start) < Math.abs(items[best].offsetLeft - start)) best = i;
            });
            setSlide(best);
        };
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };
        list.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            list.removeEventListener('scroll', onScroll);
            cancelAnimationFrame(frame);
        };
    }, []);

    useEffect(() => {
        if (!switched.current) return;
        const list = listRef.current;
        if (!list) return;
        let inner = 0;
        const outer = requestAnimationFrame(() => {
            inner = requestAnimationFrame(() => {
                [...list.children].forEach((item) => item.classList.add('in'));
            });
        });
        return () => {
            cancelAnimationFrame(outer);
            cancelAnimationFrame(inner);
        };
    }, [category]);

    const pick = (id) => {
        if (id === category) return;
        switched.current = true;
        setCategory(id);
        setActive(projects.findIndex((p) => p.category === id));
        setSlide(0);
        listRef.current?.scrollTo({ left: 0 });
    };

    const onTabKey = (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = categories[(categories.indexOf(category) + step + categories.length) % categories.length];
        pick(next);
        e.currentTarget.parentElement.querySelector(`[data-category="${next}"]`)?.focus();
    };

    const goTo = (i) => {
        const list = listRef.current;
        const item = list?.children[i];
        if (!item) return;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        list.scrollTo({ left: item.offsetLeft - parseFloat(getComputedStyle(list).paddingLeft), behavior: reduced ? 'auto' : 'smooth' });
    };

    const current = projects[active];

    const onOpen = (e) => {
        const link = e.target.closest('a[data-open]');
        if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const stage = stageRef.current;
        if (!stage) return;
        e.preventDefault();
        stage.open(Number(link.dataset.open)).then(() => {
            window.location.href = link.href;
        });
    };

    return (
        <section id="projects" className="work" data-slide aria-labelledby="projects-title" onClick={onOpen}>
            <h2 id="projects-title" className="lead" data-reveal>{dict.title}</h2>

            <div className="work-aside">
                <WorkStage projects={projects} active={active} slide={shown[slide]?.index ?? active} control={stageRef} />
                <div className="work-aside-detail" aria-live="polite">
                    <ProjectDetail project={current} index={active} dict={dict} lang={lang} />
                </div>
            </div>

            <div className="work-main">
                <div className="work-tabs" role="tablist" aria-label={dict.tabs} data-reveal>
                    {categories.map((id) => (
                        <button
                            key={id}
                            type="button"
                            role="tab"
                            id={`work-tab-${id}`}
                            data-category={id}
                            aria-selected={id === category}
                            aria-controls="work-list"
                            tabIndex={id === category ? 0 : -1}
                            onClick={() => pick(id)}
                            onKeyDown={onTabKey}
                        >
                            {dict.categories[id]}
                            <sup>{projects.filter((p) => p.category === id).length}</sup>
                        </button>
                    ))}
                </div>

                <ul className="work-list" id="work-list" ref={listRef} role="tabpanel" aria-labelledby={`work-tab-${category}`}>
                    {shown.map(({ project, index }, i) => (
                        <li key={project.id} data-reveal style={{ '--i': i }}>
                            {PAGES[project.id] ? (
                                <a
                                    href={`/${lang}/${PAGES[project.id]}`}
                                    className="work-name"
                                    data-open={index}
                                    aria-current={index === active ? 'true' : undefined}
                                    onPointerEnter={() => setActive(index)}
                                    onFocus={() => setActive(index)}
                                >
                                    <strong>{project.name}</strong>
                                    <span>{project.meta}, {project.year}</span>
                                    {project.wip && <small className="wip">{dict.wip}</small>}
                                </a>
                            ) : (
                                <button
                                    type="button"
                                    className="work-name"
                                    aria-pressed={index === active}
                                    onClick={() => setActive(index)}
                                    onPointerEnter={() => setActive(index)}
                                    onFocus={() => setActive(index)}
                                >
                                    <strong>{project.name}</strong>
                                    <span>{project.meta}, {project.year}</span>
                                    {project.wip && <small className="wip">{dict.wip}</small>}
                                </button>
                            )}
                            <div className="work-mobile">
                                <ProjectDetail project={project} index={index} dict={dict} lang={lang} />
                            </div>
                        </li>
                    ))}
                </ul>
            </div>

            <div className="work-dots">
                <span className="work-count" aria-hidden="true">{slide + 1} / {shown.length}</span>
                <div>
                    {shown.map(({ project }, i) => (
                        <button
                            key={project.id}
                            type="button"
                            aria-label={dict.slide.replace('{n}', i + 1).replace('{total}', shown.length)}
                            aria-current={i === slide ? 'true' : undefined}
                            onClick={() => goTo(i)}
                        />
                    ))}
                </div>
            </div>
        </section>
    );
}
