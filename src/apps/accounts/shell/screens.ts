/*
 * Every screen of the Accounts app, by route id (routes.ts). Each area's index.tsx exports its screens; an id
 * no area exports yet draws its placeholder (the id, its boards, a way back).
 */
import { screens as bills } from '../bills/index.tsx';
import { screens as cash } from '../cash/index.tsx';
import { screens as owed } from '../owed/index.tsx';
import { screens as plus } from '../plus/index.tsx';
import { screens as today } from '../today/index.tsx';
import { shellScreens } from './Gate.tsx';
import { register } from './nav.ts';
import { placeholder } from './Placeholder.tsx';
import { route } from './routes.ts';

register({ ...shellScreens, ...today, ...owed, ...plus, ...bills, ...cash }, (id) => {
  const r = route(id);
  return r ? placeholder(r) : undefined;
});
