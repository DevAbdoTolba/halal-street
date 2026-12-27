# Daftar journey and review guide

## What gets saved

The calendar at `/#cover` starts with an example. `/#try` continues with hypothetical amounts. `/#safety` asks for personal inputs one at a time. The first explicit plan save creates a check-in only if the ledger is empty. Later edits change the estimate without rewriting the balance. A higher balance does not automatically become emergency cash. A lower balance caps the amount counted as immediately available.

The local key stays `daftar-balances-v1`. The version 2 payload includes the original entries and goal, the budget, last suggested lesson, completed lessons, skipped suggestions, completed scenario inputs and illustration choice. Version 1 imports start with blank progress. The next save writes version 2. A JSON export contains sensitive personal details in plain text. Server portfolio data and practice balances stay separate. Use a different browser profile for demos. The preview has its own browser storage.

## Review the journey

| Entry point | Check |
| --- | --- |
| `/#cover` | Change daily spending from 150 to 120 with 3,000 available. Days rise from 20 to 25. Continue with the example and confirm the ledger stays empty. |
| `/#safety` | Enter 3,000 available, 4,500 monthly essentials and 6,000 income. A one-month reserve needs another 1,500. Set income to zero and follow the unexpected-expense path. |
| `/#shock`, `/#inflation`, `/#gold` | Vary the bill, inflation and resale spread. Check that none creates a balance entry. Gold ownership and resale in the example refer to physical gold. |
| `/#shop`, `/#profits`, `/#price` | Five of 100 shares with 10,000 sales, 8,000 costs and half of profit paid out yield 50. Raise costs above sales and check that dividends vanish. Change share price without changing operating profit. |
| `/#screen`, `/tools#screener` | Compare the simplified ratios with a company. Inspect the data period. Read the explanation before opening advanced metrics. The company data requires the existing pledge. |
| `/tools#paper/EGAL` | Edit quantity, review the split, tap the price-drop row, then go back. Verify the quantity remains and no trade is submitted. Confirm a practice trade only in a test account. Practice orders use the stored quote without fees. No order reaches a broker. |
| `/tools#time` | The bundled EGAL series rebased to EGP 1,000 in December 2025 reaches 972.40 in February 2026 and 1,234.01 in December 2026. These are fixture checks, not independently verified prices. |
| `/#invest`, `/#future` | Check the broker register, simulated fees, zero and negative return, delayed start and inflation. The advanced distribution tool at `/tools#retire` starts with no selected companies. |
| `/#risk`, `/#split` | A 50% loss takes a 100% gain to recover. Compare cash with correlated company losses. Allocate only the surplus after emergency funding. The old `/tools#path` address opens this planner. |
| `/#home`, `/#journey` | Add two dated check-ins, set a goal, skip a suggestion, reload, export, and restore in a fresh browser. Test keyboard input, reduced motion, dark mode, and a narrow phone. |

## Practice trading

- The order page focuses on quantity. The next screen shows the full position after the proposed order, including any earlier shares. Only confirmation submits an order. Opening a review URL without the matching in-memory draft returns to editing.
- In the review, tap the price-change row to adjust a hypothetical move between −50% and +50%. The other holdings stay fixed. A 20% drop in a stock making up 30.4% of the account reduces total account value by roughly 6.08%. A missing quote suppresses account percentages.
- Open «حسابي» for positions, sales, trade history and reset. «عن المحاكاة والأسعار» contains the data timestamp, methodology and disclaimer. With reduced motion enabled, totals and the allocation ring update immediately.
- Design references include [Apple on interactive onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding/), [Apple on motion](https://developer.apple.com/design/human-interface-guidelines/motion/), [GOV.UK on focused questions](https://design-system.service.gov.uk/patterns/question-pages/) and [Nielsen Norman Group on progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/).

## Assumptions to verify before publication

- The budget uses integer piastres and a 30-day planning month. The first reserve target is one month. Choices are 1, 3, 6 or 9 months. Unallocated amounts include rounding remainders. The opportunity envelope is optional and capped at 15% of the remaining surplus. The 25/60/15 split is a fictional example.
- Projection uses equal end-of-month contributions and converts an effective annual return to a monthly rate. Purchasing power discounts by annual inflation. Post-retirement income is a hypothetical annual distribution divided by twelve. Fees, taxes and changing yields can affect outcomes.
- Daftar compares the debt and cash ratios to 30% and non-compliant income to 5%. Values above 27% or 4% up to those limits trigger Daftar's own review margin. Missing ratios require review. Islamic banks use their separate recorded status. EGX33 membership and its ratio comparison are separate. Practice purchases also require compatible activity, a recorded halal status, a false boycott flag and a positive quote. Existing positions can be sold if classification changes.
- File metadata identifies Yahoo Finance adjusted stock closes including splits and dividends. The gold series is a futures reference and the S&P 500 is a price index. Both are converted to EGP. Only reference comparisons are provided for these benchmarks. The initial fee and annual inflation start at zero. Monthly observations miss intramonth lows. Current screening cannot establish historical compliance. Review dates, corporate actions, filings, exclusions and religious methodology with qualified reviewers before release.
- Observe new users attempting the journey without coaching. Ask what a share represents, why dividends differ from sales, and which funds they can afford to risk. Automated coverage cannot establish comprehension or retention.

## Hidden details for maintainers

1. Tap the folded calendar corner five times to open «تحت البلاطة».
2. Tap the calendar sun seven times to switch the Nile to Alexandria. Repeat to return.
3. Choose mango at the juice shop to change the fruit, shop sign and menu.
4. Complete one lesson in each of the four chapters, then open «رحلتي» for the «يا مدير يا مالي» stamp.
5. Start with an earliest recorded balance of exactly EGP 1 to see the «أهو بدأنا» coin on «دفتري».
