// Stato condiviso dell'app
import { DEFAULT_SETTINGS } from './defaults.js';
import { productCost, productPrices, orderSchedule } from './calc.js';

export const state = {
  user: null,
  role: null,
  materials: [], products: [], orders: [], mixes: [], users: [],
  settings: { ...DEFAULT_SETTINGS },
  loaded: new Set(),
};

export const isAdmin = () => state.role === 'admin';
export const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
export const matById = () => byId(state.materials);
export const prodById = () => byId(state.products);

export function priced(prod) {
  const cost = productCost(prod, matById(), state.settings);
  return { cost, prices: productPrices(prod, cost, state.settings) };
}

export function scheduleFor(order) {
  return orderSchedule(order, prodById()[order.productId], state.settings);
}

export const go = (hash) => { location.hash = hash; };
export const sortByName = (a, b) => (a.name || '').localeCompare(b.name || '', 'it');
