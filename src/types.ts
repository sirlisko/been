declare const _brand: unique symbol;
export type CountryCode = string & { readonly [_brand]: "CountryCode" };
// The years each country was visited, oldest first; absent when none were entered
export type Years = Partial<Record<string, number[]>>;
