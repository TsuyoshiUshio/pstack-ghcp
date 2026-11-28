import { runHidden, verdict } from './common.mjs';

const passes = runHidden('T3', ['test/report.test.js']);
verdict(passes, passes ? 'CSV and report assertions pass' : 'CSV or report assertions failed');
