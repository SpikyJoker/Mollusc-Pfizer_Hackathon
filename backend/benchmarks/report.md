# Local model comparison for Mollusc

Tested on 19 November 2026 using the production extraction prompt, output schema and source-validation checks. Qwen3.5 4B is the strongest single-model candidate in this small test. Its advantage is lower latency, lower GPU use and fewer unnecessary findings than Mistral. Further work is needed on organised notes, cancellation and source-title validation before adopting it as the default.

## Results

Each configuration received the same 16 labelled synthetic documents. An exact pass requires the specified findings, dates, time zones, attendees, locations, note facts and note counts. It is a strict application-output test, rather than a general model accuracy percentage.

| Configuration | Exact cases passed | Event precision | Event recall | Correct fields on matched events | Extra events | Median seconds per document |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Mistral | 4/16 | 83.3% | 45.5% | 93.3% | 1 | 3.27 |
| Qwen3.5 4B | 10/16 | 88.9% | 72.7% | 97.9% | 1 | 2.17 |
| Gemma 4 E2B | 5/16 | 73.3% | 100% | 92.4% | 4 | 1.86 |
| Qwen extraction followed by Gemma verification | 11/16 | 84.6% | 100% | 97.0% | 2 | 3.03 |

There were 11 expected events across the positive cases. Precision and recall use title-based matching after production source validation. A matched event can still have incorrect timing or another field. The field-accuracy column measures those errors separately. All configurations produced schema-valid output without HTTP failures.

The configuration-only document bypasses inference and is excluded from request-latency medians. The two-model latency is the sum of extraction and verification, with the extractor's measured results reused. It assumes batch processing and excludes loading a different model for each individual document.

## Findings that affect model choice

- **Qwen is the strongest starting point for calendar extraction.** It ignored the logs, unrelated prose and embedded malicious instruction. It handled explicit meetings, missing times, multiple meetings and the replacement time for a rescheduled meeting. It omitted action notes in both note-bearing cases. Its New York event had the correct UTC instant but lost the source's America/New_York time-zone identity.
- **The verifier improves coverage and can introduce errors.** Gemma recovered events missing from Qwen's filtered results, taking recall from 8/11 to 11/11. It also introduced an extra event from an action item and changed an unknown workshop time to midnight. The pipeline passed one additional exact case, with approximately 39% higher median latency than Qwen alone.
- **Gemma alone is fast and over-extracts.** It followed the prompt-injection document's fictional meeting instruction, returned a cancelled meeting, and turned two action items into calendar events. It also produced unnecessary note summaries alongside several meeting results.
- **Mistral retains useful action-note content but needs stronger control.** It generated three notes from the action list, created notes from technical logs and irrelevant prose, and exported a cancelled meeting. Its raw event recall was 100%, while precision was 73.3%.
- **The title guard causes genuine losses.** Mistral's raw titles such as “Release Review Discussion” and “Team Sync with Alex” correctly identify source events, but fail the verbatim-title rule. Qwen also lost findings through title changes. The raw and filtered outputs in the results file make these losses visible.

## Recommendation

Use Qwen3.5 4B as the candidate for the next integration experiment. Prioritise explicit cancellation handling, preserving source time zones, recovering action notes and validating generated titles without discarding otherwise supported events. These findings warrant focused regression tests.

The tested Qwen-to-Gemma verification pipeline is useful when event coverage is the priority, with an additional review burden for false positives. The current results do not justify treating a second model as an automatic correctness check. No tested configuration met every requirement.

## Hardware and memory

The machine runs Windows with an NVIDIA GeForce RTX 3070 Ti, 8 GiB of VRAM and approximately 16 GiB of system RAM. All models ran locally through Ollama 0.40.16 with an 8,192-token context and temperature zero. Thinking was disabled for Qwen and Gemma. Other model-native sampling defaults were retained.

| Model | Approximate additional GPU memory after a sample request |
| --- | ---: |
| Mistral | 5.29 GiB |
| Qwen3.5 4B | 3.94 GiB |
| Gemma 4 E2B | 3.01 GiB |

These are NVIDIA driver measurements relative to an immediately preceding unloaded-model baseline. They include allocation and driver effects and represent a post-request snapshot. Ollama reported only 369 MiB for Gemma, substantially below the driver-observed increase, so that API value should not be used for capacity planning.

Initial weight-load times were 6.1 seconds for Mistral, 27.8 seconds for Qwen and 47.6 seconds for Gemma. Subsequent cached reloads measured about 5.7, 5.9 and 9.9 seconds respectively. The first generated request also had additional startup overhead for Qwen and Gemma. The median table represents subsequent request performance more closely than first-scan responsiveness. Mistral's baseline ran while model downloads were active, which adds uncertainty to fine-grained latency comparisons.

## Reproduce and inspect

Run `python backend/benchmarks/benchmark.py` from the repository root using the backend environment. See [the benchmark instructions](README.md), [labelled cases](cases.json), [runner](benchmark.py) and [full outputs and metadata](results.json).

The installed model digests and quantization details are recorded in `results.json`. The model families were selected from their official Ollama listings. [Qwen3.5 4B](https://ollama.com/library/qwen3.5:4b), [Gemma 4 E2B](https://ollama.com/library/gemma4:e2b)

This is one deterministic run on 16 English synthetic cases, using the app's existing prompt and guards. Exact-case scoring penalises redundant note summaries, and title-based event matching can penalise semantically equivalent wording. These results support choosing a next candidate and identifying regressions. A larger independently labelled document set and repeated runs are needed to establish production quality.
