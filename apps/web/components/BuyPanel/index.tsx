'use client';

import { useState } from 'react';
import {
  availabilityMessage,
  clampQuantity,
  INITIAL_QUANTITY,
  purchaseMessage,
  whatsappUrl,
} from '@/lib/contact';
import styles from './styles.module.css';

interface BuyPanelProps {
  name: string;
  /** The unit price already formatted for display, e.g. `"R$ 12,50"`. */
  price: string;
  /** The stored stock count; zero shows the inquiry instead of the stepper. */
  stock: number;
  /** A validated WhatsApp number from `readContactConfig()`. */
  whatsapp: string;
}

/**
 * The one interactive part of the public catalog: choose whole units and hand the conversation
 * to WhatsApp.
 *
 * The quantity exists only here, in component state — it is a draft in a message, not an order,
 * so it is neither persisted nor put in the URL. The action is a link, not a handler: the message
 * is already in its `href`, and activating it is one navigation.
 */
export function BuyPanel({ name, price, stock, whatsapp }: BuyPanelProps) {
  const [quantity, setQuantity] = useState(INITIAL_QUANTITY);
  const inStock = stock > 0;

  const href = inStock
    ? whatsappUrl(whatsapp, purchaseMessage({ name, price, quantity }))
    : whatsappUrl(whatsapp, availabilityMessage(name));

  return (
    <section className={styles.panel} aria-label="Comprar produto">
      {inStock && (
        <div className={styles.quantity}>
          <span className={styles.label}>Quantidade</span>
          <div className={styles.stepper} role="group" aria-label="Quantidade">
            <button
              type="button"
              className={styles.step}
              aria-label="Diminuir quantidade"
              disabled={quantity <= INITIAL_QUANTITY}
              onClick={() => setQuantity((current) => clampQuantity(current, 'decrement', stock))}
            >
              −
            </button>
            <span className={styles.value} aria-live="polite">
              {quantity}
            </span>
            <button
              type="button"
              className={styles.step}
              aria-label="Aumentar quantidade"
              disabled={quantity >= stock}
              onClick={() => setQuantity((current) => clampQuantity(current, 'increment', stock))}
            >
              +
            </button>
          </div>
          <span className={styles.unit}>un.</span>
        </div>
      )}

      <a className={styles.action} href={href} target="_blank" rel="noopener noreferrer">
        {inStock ? 'Comprar' : 'Perguntar disponibilidade'}
        <span className={styles.arrow} aria-hidden="true" />
      </a>
    </section>
  );
}
