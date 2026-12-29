/* Every screen of the Owner app, by route id (routes.ts). An id no area exports yet draws its placeholder. */
import { screens as log } from '../log/index.tsx';
import { screens as team } from '../team/index.tsx';
import { screens as today } from '../today/index.tsx';
import { shellScreens } from './Gate.tsx';
import { register } from './nav.ts';
import { placeholder } from './Placeholder.tsx';
import { route } from './routes.ts';

register({ ...shellScreens, ...today, ...log, ...team }, (id) => {
  const r = route(id);
  return r ? placeholder(r) : undefined;
});
