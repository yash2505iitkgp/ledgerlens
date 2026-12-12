# LedgerLens

[Run the live demo](https://yash2505iitkgp.github.io/portfolio-lab/ledgerlens.html). This repository contains the editable source, fixtures and tests for this project.

An offline reconciliation workbench for a fictional processor feed. It links order captures, validates refunds, and explains why it did not post borderline events. All inputs are generated; no payment credentials, real transactions, external API, or dependencies are needed.

## Quick start

Open `index.html` in a current browser. It is self-contained. In the walkthrough, select **Needs review**, then click **E001-03** to see the two otherwise-eligible orders. Click **E001-06** to inspect the over-refund hold, then choose **Evaluation** for the 1,100-event synthetic run.

```sh
node --test engine.test.js       # use Node 20+
node evaluate.js                 # replay the labeled synthetic fixture
node build.js                    # rebuild the offline demo from sources
```

## Reconciliation contract

1. **Explicit capture reference:** auto-match an order only if the claim is unique, minor units and currency match exactly, and it does not precede the order. Contradictory explicit claims hold that order out of fallback assignment.
2. **Constrained capture:** require matching minor units and currency, a 0–72 hour delay, and mutual uniqueness in the candidate graph after valid exact matches. Do not choose the closest timestamp or greedily assign ties.
3. **Refund:** require a posted capture, same currency and valid chronology. If total eligible refunds exceed the capture, hold that entire refund group. Review and unmatched events produce no entries.
4. **Journal:** posted events produce two equal/opposite entries in the same currency. Integer minor units and exact aggregate arithmetic avoid floating-point totals. This is a demonstration of clearing entries, not a complete chart of accounts or an audit certification.

## Reproduced evaluation

100 independent-in-time copies of the same authored case pattern (700 orders, 1,100 events), not a random test set:

| Measure | Result |
| --- | ---: |
| Correct status **and** linked order versus authored fixture | 1,100 / 1,100 |
| Auto-capture precision on fixture | 400 / 400 (100%) |
| Auto-capture coverage of all capture events | 400 / 800 (50%) |
| Posted refund / held review / unmatched | 100 / 500 / 100 |
| Journal entries | 1,000; zero net per currency |

These are regression/behavior checks, not expected production accuracy. The held events include intentionally ambiguous captures, corrupt references and refund conflicts. The separate test suite covers additional boundary and invariant cases; see `engine.test.js`.

## Scope and tradeoffs

- Batch snapshot, one capture per order; no partial captures, FX, fees, settlement files, chargebacks, persistence, manual overrides, or external data import.
- Review is a read-only evidence view, not approval workflow. A synthetic numeric hour and currency code are used rather than real timestamp/time-zone and money metadata.
- Constrained candidate generation scans orders for each unreferenced capture. For large feeds, use amount/currency buckets and windowed lookups, and benchmark before claiming scale.
- Conservative default trades coverage for explainability; it cannot prove that the lone eligible order is the correct real-world order.
- Extend by adding seeded perturbation and dirty-data scenarios, three-way settlement matching, and a durable, auditable review queue.

## Source map

`engine.js` contains the rules and postings; `fixture.js` contains labeled data (the matcher never receives labels); `evaluate.js` reports offline metrics; `shell.html`, `app.js`, and `build.js` produce the static workbench.
