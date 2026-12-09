# Local extraction model benchmark

This benchmark compares the production extraction path on labelled synthetic documents. It exercises real Ollama inference and the app's evidence checks. Run it with the backend Python environment from the repository root.

```sh
ollama pull mistral
ollama pull qwen3.5:4b
ollama pull gemma4:e2b
python backend/benchmarks/benchmark.py
```

The runner writes `results.json` after each document, including findings before and after source validation, per-case assertions, model timings, model memory reported by Ollama, model digests and aggregate scores. A matching run resumes automatically. Changes to the cases, inference implementation or benchmark invalidate the resume cache.

## Method

- All models receive the same production prompt, JSON schema, 8,192-token context and temperature zero. Qwen3.5 and Gemma 4 receive `think: false`.
- Documents use a fixed modification timestamp of 16 November 2026 at 09:00 UTC and Europe/London as the default time zone. This makes relative dates reproducible.
- Each model is loaded before timing documents. Other Ollama models are unloaded first. Cold load time is recorded separately.
- Every document is tested once per configuration. Reported latency is a warm-run measurement from this machine. A single run does not establish output stability or statistically reliable latency differences.
- The two-model configuration gives Qwen3.5's raw candidate extraction to Gemma 4 for verification against the original document. The production source checks still validate only the original document.
- The pipeline runs in batches, with all extractor results produced before verification. Its per-document time is the sum of both inference calls. It excludes switching models for every document, which could add overhead in an interactive implementation.

## Scores

An exact case pass requires the expected events, correct dates, time zones, locations and attendees, the correct timing-review flags, and the specified note count and key facts. Event-only cases prefer a calendar result without an additional summary note. These exact-output expectations are stricter than simply producing useful findings.

Event precision and recall match source event titles. Event field accuracy covers matched events, while missing events are counted separately by recall. The report also records extra events, schema or HTTP failures, and raw findings with unsupported evidence. Source filters can remove model mistakes before they reach the UI, so both raw and filtered outputs are retained for inspection.

The configuration-file case uses the production settings filter and makes no model call. It is included as an application regression and excluded from model-call latency medians. Model memory is the largest loaded-model allocation reported by `/api/ps` after a case. It is separate from total system or GPU memory consumption.

## Limits

This is a small development benchmark using English synthetic text and the existing app prompt. It does not establish a globally optimal model, cover private documents, or measure Word and native note connector access. Review case-level failures before choosing a production model. Downloads remain available in the local Ollama installation for further testing.
