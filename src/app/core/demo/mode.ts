// The public preview deliberately has no authenticated account until a BFF is connected.
declare const BOLEXA_DEMO: boolean;
export const demoEnabled = typeof BOLEXA_DEMO === 'undefined' || BOLEXA_DEMO;
