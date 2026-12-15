import { renderPizza } from '../pizzaArt.js';

/** Illustration generated from ingredient names; no image assets needed. */
export default function PizzaArt({ ingredients, spin = false, className = '' }) {
  return (
    <div
      className={`pizza-art ${spin ? 'spin' : ''} ${className}`}
      dangerouslySetInnerHTML={{ __html: renderPizza(ingredients) }}
    />
  );
}
