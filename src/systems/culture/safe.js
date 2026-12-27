/** 任務系統出錯不可以連累遊戲本身：包起來的函式丟錯就回傳安全值，同一處只警告一次，不洗版 */
const told = new Set();
export function report(name, error) { if (told.has(name)) return; told.add(name); console.warn('[culture]', name, error); }
export const safe = (name, fn, otherwise) => (...args) => { try { return fn(...args) ?? otherwise; } catch (error) { report(name, error); return otherwise; } };
export const safeAsync = (name, fn, otherwise) => async (...args) => { try { return (await fn(...args)) ?? otherwise; } catch (error) { report(name, error); return otherwise; } };
