export const EGG_IDS = ['teapot', 'hire', 'vim', 'exit', 'deprecated', 'matrix', 'night'];

export const NIGHT_START = 2;
export const NIGHT_END = 5;

export function nightPhase(hour) {
    if (hour >= NIGHT_START && hour < NIGHT_END) return 'now';
    if (hour >= NIGHT_END && hour < 12) return 'earlier';
    return 'later';
}

export function desktop() {
    return window.matchMedia('(min-width: 1025px)').matches;
}

export function found(id) {
    if (!desktop()) return;
    window.dispatchEvent(new CustomEvent('easter-egg', { detail: id }));
}
