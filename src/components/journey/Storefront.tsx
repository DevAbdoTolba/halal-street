export function Storefront({ mango, shares }: { mango: boolean; shares: number }) {
  return (
    <div className="storefront jot">
      <svg
        viewBox="0 0 240 186"
        aria-label="محل العصير"
        role="img"
        stroke="#144c39"
        strokeWidth="2.5"
        strokeLinejoin="round"
      >
        <ellipse cx="121" cy="173" rx="109" ry="6" fill="#bfcbad" stroke="none" />
        <path fill="#fed895" d="M37 46h166v125H37z" />
        <path fill="#23614d" d="M49 78h142v55H49z" />
        <path d="M91 79v52M139 79v52M50 112h140" fill="none" />
        {Array.from({ length: 8 }, (_, i) => (
          <ellipse
            cx={62 + i * 17}
            cy={i % 2 ? 123 : 101}
            rx={mango ? 10 : 9}
            ry={mango ? 7 : 9}
            fill={mango ? "#ffc135" : "#fa8c34"}
            key={i}
          />
        ))}
        <rect x="30" y="127" width="180" height="11" fill="#fff7db" rx="3" />
        {Array.from({ length: 8 }, (_, i) => (
          <path
            d={`M${40 + 20 * i} 29h20l${(i - 3) * 4} 32q-12 26 -24 0Z`}
            fill={i % 2 ? "#fff8df" : "#248363"}
            key={i}
          />
        ))}
        <rect x="34" y="14" width="172" height="28" rx="4" fill="#fff8df" />
        <text x="120" y="34" textAnchor="middle" fontSize="16" fontWeight="800" stroke="none" fill="#154e3e">
          {mango ? "مانجا الموسم" : "عصير البلد"}
        </text>
        <text x="120" y="160" textAnchor="middle" fontSize="14" stroke="none" fill="#154e3e">
          {mango ? "الكوباية بـ ٣٠ جنيه" : "برتقال فريش"}
        </text>
      </svg>
      <div>
        <div className="share-grid" aria-hidden="true">
          {Array.from({ length: 100 }, (_, i) => (
            <i key={i} className={i < shares ? "mine" : ""} />
          ))}
        </div>
        <b>نصيبك {shares}٪ من المحل</b>
      </div>
    </div>
  );
}
