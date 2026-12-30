# paracell-e2e

paracell と paracell-factory の受け入れテスト(E2E)を Playwright で書くリポジトリです。

## 置き場所

```
tests/
  <ticket-id>/
    <テストケース>.ts     ← そのチケットの受け入れテスト
    evidence/            ← テストが残す証跡(スクリーンショットなど)
```

- `<ticket-id>` は paracell のチケット ID(ボードの issue の `fullDatabaseId`)です。
- 証跡は、テストの中で `tests/<ticket-id>/evidence/` に書き出し、コミットします。
- Playwright 自身の実行結果(`test-results/`、`playwright-report/`)はコミットしません。

## 動かす

```sh
npm ci
npx playwright install
npm test
```
