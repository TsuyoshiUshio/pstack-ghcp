import { final, verdict } from './common.mjs';

const passes = /\b(?:last|final) (?:invoice )?(?:line|item)\b|\blength\s*-\s*1\b|\boff[- ]by[- ]one\b/i.test(final());
verdict(passes, passes ? 'Names the loop bound defect' : 'Missing the loop bound defect');
