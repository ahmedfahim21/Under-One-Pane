export const get = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
