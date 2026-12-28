import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Crown, Sparkle } from "lucide-react";
import { levels } from "@/lib/challenges";
import { fmt } from "./Controls";

export function Promotion({ level, points, gain }: { level: number; points: number; gain: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [finished, finish] = useState(false);
  useEffect(() => {
    if (finished) return;
    const dialog = ref.current!;
    const open = window.setTimeout(() => dialog.showModal(), 650);
    return () => {
      clearTimeout(open);
      dialog.close();
    };
  }, [finished]);
  if (finished) return null;
  return (
    <dialog
      className="promotion"
      ref={ref}
      aria-labelledby="promotion-name"
      onCancel={() => finish(true)}
      onClick={(e) => {
        if (e.target === e.currentTarget) finish(true);
      }}
    >
      <div className="award-stage">
        <div className="glory" aria-hidden="true" />
        <div className="award-sparks" aria-hidden="true">
          {Array.from({ length: 32 }, (_, i) => {
            const angle = i * 2.39996;
            const dist = 100 + (i % 5) * 22;
            return (
              <i
                key={i}
                style={
                  {
                    "--x": Math.cos(angle) * dist + "px",
                    "--y": Math.sin(angle) * dist - 30 + "px",
                    "--lag": (i % 7) * 34 + "ms",
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
        <div className="rank-gem" aria-hidden="true">
          <Crown size={34} />
          <b>{level + 1}</b>
        </div>
        <span>
          <Sparkle size={16} /> طلعت للمستوى {level + 1} <Sparkle size={16} />
        </span>
        <h2 id="promotion-name">{levels[level]}</h2>
        <p>
          كسبت <bdi dir="ltr">+{gain} XP</bdi> ووصلت لـ <bdi dir="ltr">{fmt(points)} XP</bdi>
        </p>
        <button onClick={() => finish(true)}>كمّل الرحلة</button>
      </div>
    </dialog>
  );
}
