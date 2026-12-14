import { useEffect, useRef, useState } from "react";
import { flavors } from "./flavors";
import "./bag.css";

const drinks = flavors.map(({ brand, fruit }) => brand + " · " + fruit);
const size = 12;

type BagProps = {
  open: boolean;
  close: () => void;
  cart: number[][];
  setCart: React.Dispatch<React.SetStateAction<number[][]>>;
  images: string[];
};

function describe(pack: number[]) {
  const kinds = flavors.flatMap(({ fruit }, i) => {
    const count = pack.filter((n) => n === i).length;
    return count ? [fruit + " × " + count] : [];
  });
  return kinds.length === 1
    ? { name: drinks[pack[0]!], text: "每箱十二罐", price: 48 }
    : { name: "自选混合装", text: kinds.join("　"), price: 52 };
}

export default function Bag({ open, close, cart, setCart, images }: BagProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mix, setMix] = useState<number[]>([]);
  const [receipt, setReceipt] = useState<{
    count: number;
    total: number;
    cans: number[];
  }>();
  useEffect(() => {
    const panel = dialog.current!;
    if (open) {
      panel.showModal();
      panel.scrollTop = 0;
    } else {
      panel.close();
      setReceipt(undefined);
    }
  }, [open]);

  const groups = new Map<string, { pack: number[]; count: number }>();
  const keyOf = (pack: number[]) => [...pack].sort().join(",");
  for (const pack of cart) {
    const key = keyOf(pack);
    const entry = groups.get(key);
    if (entry) entry.count++;
    else groups.set(key, { pack, count: 1 });
  }
  const total = cart.reduce((sum, pack) => sum + describe(pack).price, 0);
  const can = (i: number, key = i) => (
    <img key={key} src={images[i]} alt="" draggable={false} />
  );
  const toTop = () => dialog.current?.scrollTo({ top: 0, behavior: "smooth" });

  return (
    <dialog
      ref={dialog}
      className="bag-panel"
      aria-label="我的冰箱"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.clientX < e.currentTarget.getBoundingClientRect().left) close();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="bag-title">
        <h2>我的冰箱</h2>
        <span aria-live="polite">{cart.length * size} 罐</span>
        <button aria-label="关闭冰箱" onClick={close}>
          ×
        </button>
      </div>
      {receipt ? (
        <div className="bag-receipt">
          <div>{receipt.cans.map((i, j) => can(i, j))}</div>
          <h2>干杯！</h2>
          <p>
            共 {receipt.count} 罐　合计 ¥{receipt.total}.00
          </p>
          <small>模拟结算完成，未实际扣款或发货。</small>
          <button className="bag-action" onClick={close}>
            返回饮品展台
          </button>
        </div>
      ) : (
        <>
          {cart.length > 0 ? (
            <div className="bag-fridge">
              {cart.map((pack, row) => (
                <div key={row}>{pack.map((i, j) => can(i, j))}</div>
              ))}
            </div>
          ) : (
            <p className="bag-empty">冰箱还是空的，挑几罐喜欢的汽水吧。</p>
          )}

          {Array.from(groups, ([key, { pack, count }]) => {
            const { name, text, price } = describe(pack);
            return (
              <div key={key} className="bag-line">
                {can(pack[0]!)}
                <div>
                  <h4>{name}</h4>
                  <small>{text}</small>
                </div>
                <div className="bag-step">
                  <button
                    aria-label={`减少一箱${name}`}
                    onClick={() =>
                      setCart((list) => {
                        const index = list.findIndex(
                          (item) => keyOf(item) === key,
                        );
                        return list.filter((_, i) => i !== index);
                      })
                    }
                  >
                    −
                  </button>
                  {count}
                  <button
                    aria-label={`增加一箱${name}`}
                    onClick={() => setCart((list) => [...list, pack])}
                  >
                    +
                  </button>
                </div>
                <strong>¥{price * count}</strong>
              </div>
            );
          })}

          <div className="bag-mix">
            <div className="bag-row">
              <h3>自选一箱</h3>
              <small aria-live="polite">
                {mix.length} / {size} 罐　
                {mix.length === size ? "¥" + describe(mix).price : "混装 ¥52"}
              </small>
            </div>
            <div className="bag-tray">
              {Array.from({ length: size }, (_, j) => {
                const i = mix[j];
                return i === undefined ? (
                  <span key={j} />
                ) : (
                  <button
                    key={j}
                    aria-label={`取出第${j + 1}罐${drinks[i]}`}
                    onClick={() => setMix(mix.filter((_, k) => k !== j))}
                  >
                    {can(i)}
                  </button>
                );
              })}
            </div>
            <div className="bag-picks">
              {drinks.map((name, i) => (
                <button
                  key={name}
                  aria-label={`添加${name}`}
                  disabled={mix.length === size}
                  onClick={() => setMix([...mix, i])}
                >
                  {can(i)}
                  {flavors[i]!.fruit}
                </button>
              ))}
            </div>
            <div className="bag-row">
              <button
                className="bag-link"
                disabled={mix.length === size}
                onClick={() =>
                  setMix([
                    ...mix,
                    ...Array.from({ length: size - mix.length }, () =>
                      Math.floor(Math.random() * drinks.length),
                    ),
                  ])
                }
              >
                随机补满
              </button>
              <button
                className="bag-link"
                disabled={!mix.length}
                onClick={() => setMix([])}
              >
                清空
              </button>
              <button
                className="bag-action"
                disabled={mix.length !== size}
                onClick={() => {
                  setCart((list) => [...list, mix]);
                  setMix([]);
                  toTop();
                }}
              >
                加入冰箱
              </button>
            </div>
          </div>
          <div className="bag-row bag-total">
            <h3>合计</h3>
            <b>¥{total}.00</b>
          </div>
          <button
            className="bag-action bag-checkout"
            disabled={!cart.length}
            onClick={() => {
              const cans = [...new Set(cart.flat())];
              setReceipt({
                count: cart.length * size,
                total,
                cans: [cans[0]!, cans[1] ?? cans[0]!, cans[2] ?? cans[0]!],
              });
              setCart([]);
              toTop();
            }}
          >
            模拟结算
          </button>
        </>
      )}
    </dialog>
  );
}
