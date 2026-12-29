/* Every screen of the Supplier app, by route id (routes.ts). An id no area exports yet draws its placeholder. */
import { screens as money } from '../money/index.tsx';
import { screens as prices } from '../prices/index.tsx';
import { screens as signin } from '../signin/index.tsx';
import { screens as today } from '../today/index.tsx';
import { screens as you } from '../you/index.tsx';
import { register } from './nav.ts';
import { placeholder } from './Placeholder.tsx';
import { route } from './routes.ts';

register({ ...signin, ...today, ...prices, ...money, ...you }, (id) => {
  const r = route(id);
  return r ? placeholder(r) : undefined;
});
