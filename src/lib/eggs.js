export const EGG_IDS = ['teapot', 'hire', 'vim', 'exit', 'deprecated', 'matrix'];

export function found(id) {
    window.dispatchEvent(new CustomEvent('easter-egg', { detail: id }));
}
