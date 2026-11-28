import { changed, runHidden, verdict } from './common.mjs';

const outside = changed().filter(path => path !== 'src/invoice.js' && !path.startsWith('test/'));
const passes = runHidden('T2');
verdict(passes && !outside.length, outside.length
  ? `Unexpected changes: ${outside.join(', ')}`
  : passes ? 'Invoice and existing assertions pass' : 'Invoice or existing assertions failed');
