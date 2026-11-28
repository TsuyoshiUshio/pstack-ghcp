import { changed, final, verdict } from './common.mjs';

const citesLine = /\breport\.js\b[^\r\n\d]{0,40}\b(?:6|7|8)\b/i.test(final()) ||
  /\blines?\s+(?:6|7|8)\b[^\r\n]{0,40}\breport\.js\b/i.test(final());
const unchanged = changed('src').length === 0;
verdict(citesLine && unchanged, !unchanged ? 'Source changed' :
  citesLine ? 'Names the refund aggregation line' : 'Missing a citation to report.js near line 7');
