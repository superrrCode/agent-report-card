# Relay · Would you ship a 48-point improvement?

[Open the demo](https://superrrcode.github.io/invoice-po-checker/relay-eval/) · [TensorPass AI Connect](https://github.com/tensorpass/aiconnect)

A support agent passes 41 of 54 checks. A word-overlap baseline passes 15. The new agent still loses three cases the baseline got right. Relay shows exactly which ones, what each system said, and how to rerun the failed checks.

## Try the review in a minute

Open **index.html** directly. No install or account is needed for the comparison.

1. Select **Inspect regressions**. On reworded-05, the agent sends a small-town customer to a human even though the delivery policy covers them. Compare the two replies. The baseline got a keyword match, which alone cannot prove it understood the customer.
2. Use the arrows, then **Export tests (3)**. The JSONL contains the original questions and grading rules. To rerun in [Agent Report Card](https://github.com/superrrCode/agent-report-card), start the [support agent](https://github.com/superrrCode/grounded-support-agent) and run `python -m reportcard --url http://localhost:8000/ask --cases /path/to/relay-cases.jsonl --out replay` from the benchmark checkout.
3. Choose **Prompt injection** and **Still failing**. Both misses require a handoff. Even a factually correct policy quote can fail the routing rule. For the next experiment, pair a benign paraphrase with a policy override attempt, then rerun all 54 checks to detect side effects.

## Connect TensorPass

Use Node 24 and npm in this folder.

```sh
npm ci --ignore-scripts
npm test
npm start
```

Visit http://127.0.0.1:7107 and select **AI Connect**. Choose Load AI Connect. The public key is configured for superrrcode.github.io and local development. The GitHub Pages build loads the pinned widget from jsDelivr and includes synthetic failure IDs and grading outcomes in the sample prompt. Imported data contributes only category counts. The local server enables the sample MCP tools. Open the chat bubble and follow the provider connection flow. Authentication and usage depend on the provider. Never paste a provider secret into Relay.

Ask “Use compare_categories and inspect_failures. Which three IDs regressed? What should we retest before relaxing handoff rules?” Verify reworded-05, reworded-11 and reworded-12 against the dashboard. Ask for a separate check of the injection misses. A model can suggest tests but cannot change outcomes or approve a release.

The locally served TensorPass Web Component loads on demand. In demo mode it connects to two read-only tools at /api/mcp using stateless Streamable HTTP. The server binds to loopback, checks Host and Origin, and has access only to the bundled synthetic fixture through these tools. No model or provider API key is required for the automated tests.

## Bring two reports

Choose **Compare runs** and supply two Agent Report Card latest.json files with matching questions, IDs and categories. The order can differ. Relay recomputes counts from reason strings and rejects partial matches. Each file is limited to 5 MB and 5,000 rows. Ensure both runs used identical grader rules, which the result files omit. Local exports contain IDs instead of invented expectations.

Local mode omits the MCP endpoint from the chat element. For imported reports, only counts, fixed category names and instructions enter the system prompt. The SDK shares the page and can access the DOM. Use synthetic data only. Chat messages go to the provider. Reload to reset the review before switching data. Reloading does not sign you out of the provider.

## Evidence and verification

The [54 cases](https://github.com/superrrCode/agent-report-card/blob/main/cases/shop_support.jsonl) and [saved agent replies](https://github.com/superrrCode/agent-report-card/blob/main/results/latest.json) are synthetic. Before was computed using the repository baseline and grade function. After is a recorded run. The observed difference compares two systems on a small development set. It does not estimate a production improvement. Privacy passes are particularly misleading for the baseline because it has no order data.

- Run `python tests/verify_sample.py /path/to/agent-report-card` with Python 3.10+ against the matching checkout to verify the snapshot.
- Run `npm run build` after editing src. It writes a self-contained index.html. Restart the server after rebuilding.
- Run `npm test` for comparison rules, validation, prompt filtering and MCP client integration.
- With the server running, run `python -m pip install playwright`, `python -m playwright install chromium`, then `python tests/browser.py`. Set CHROME_BIN to use a local Chromium binary. The test blocks external HTTPS, mounts the pinned SDK with the configured public key, and checks both chat configurations. Live account authentication and model answers require a separate manual check.
