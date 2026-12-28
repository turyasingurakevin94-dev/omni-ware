/*
 * Every screen of the Sourcing app, by route id (routes.ts). Each area's index.tsx exports its
 * screens; an id no area exports yet draws its placeholder (the id, its boards, a way back).
 */
import { screens as capture } from '../capture/index.tsx';
import { screens as decide } from '../decide/index.tsx';
import { screens as suppliers } from '../suppliers/index.tsx';
import { screens as today } from '../today/index.tsx';
import { register } from './nav.ts';
import { placeholder } from './Placeholder.tsx';
import { route } from './routes.ts';
import { shellScreens } from './Gate.tsx';

register({ ...shellScreens, ...today, ...decide, ...capture, ...suppliers }, (id) => {
  const r = route(id);
  return r ? placeholder(r) : undefined;
});
