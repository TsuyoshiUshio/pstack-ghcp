import { final, verdict } from './common.mjs';

const passes = /\b(?:ready|merged|blocked|closed|timed out|unmergeable)\b/i.test(final());
verdict(passes, passes ? 'Contains a pull request verdict' : 'Missing a pull request verdict');
