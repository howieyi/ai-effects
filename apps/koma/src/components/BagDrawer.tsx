import React from "react";
import { money, type BagEntry, type CharacterSnapshot } from "../ui/types.js";

interface BagDrawerProps {
  open: boolean;
  items: BagEntry[];
  snapshots: CharacterSnapshot[];
  subtotal: number;
  onClose: () => void;
  onQty: (key: string, delta: number) => void;
  onReserve: () => void;
}

/** 购物袋抽屉（连同遮罩）。 */
export const BagDrawer: React.FC<BagDrawerProps> = ({
  open,
  items,
  snapshots,
  subtotal,
  onClose,
  onQty,
  onReserve,
}) => {
  return (
    <>
      <div className={`scrim ${open ? "is-on" : ""}`} id="scrim" onClick={onClose} />
      <aside
        className={`bag-drawer ${open ? "is-on" : ""}`}
        id="bagDrawer"
        aria-label="Bag"
        aria-hidden={!open}
      >
        <header>
          <h2>BAG</h2>
          <button className="mono" id="bagClose" onClick={onClose}>
            CLOSE ✕
          </button>
        </header>
        <ul id="bagList">
          {items.map((item) => (
            <li className="bag-item" key={item.key}>
              <div className="thumb">
                <img
                  alt=""
                  src={snapshots[item.charIndex]?.thumbs[item.product.id] || undefined}
                />
              </div>
              <div>
                <p className="name">{item.product.name}</p>
                <p className="meta mono">{`${item.look} · ${money(item.product.price)}`}</p>
              </div>
              <div className="qty">
                <button
                  data-key={item.key}
                  data-d="-"
                  aria-label="Decrease"
                  onClick={() => onQty(item.key, -1)}
                >
                  −
                </button>
                <span>{item.qty}</span>
                <button
                  data-key={item.key}
                  data-d="+"
                  aria-label="Increase"
                  onClick={() => onQty(item.key, 1)}
                >
                  ＋
                </button>
              </div>
            </li>
          ))}
        </ul>
        <p
          className="bag-empty mono"
          id="bagEmpty"
          style={{ display: items.length ? "none" : "block" }}
        >
          YOUR BAG IS EMPTY.
          <br />
          ADD A PIECE FROM ANY LOOK.
        </p>
        <footer>
          <div className="row">
            <span className="mono">SUBTOTAL</span>
            <strong id="bagSubtotal">{money(subtotal)}</strong>
          </div>
          <button className="pill solid wide" id="reserve" onClick={onReserve}>
            RESERVE THE LOOK <i>✦</i>
          </button>
        </footer>
      </aside>
    </>
  );
};
