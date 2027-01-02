import type { ParamMap, Params } from '@angular/router';

export function catalogFilters(params: ParamMap | undefined): Params {
  const result: Params = {};
  for (const key of [
    'search',
    'category',
    'date',
    'city',
    'available',
    'budget',
    'seated',
    'sort',
    'view',
  ]) {
    if (params?.has(key)) result[key] = params.get(key);
  }
  if (params?.get('from') === 'favorites') result['from'] = 'favorites';
  return result;
}
