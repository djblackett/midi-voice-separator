# Sources inspected

All repositories were shallow-cloned read-only on 2026-12-20 for reading.
**No code from them was copied into the prototype**; the prototype uses only
the Rust standard library and was written for this study. Nothing was
modified, pushed or contacted.

| project | repository | commit (date) | licence (from the repository) | read for |
|---|---|---|---|---|
| JUCE | github.com/juce-framework/JUCE | 2c30378c68f3 (2026-12-19) | AGPLv3 / commercial | `AudioProcessorGraph` rebuild, `RenderSequenceExchange`, `DelayChannelOp` |
| Tracktion Engine | github.com/Tracktion/tracktion_engine | f222a3b23ccf (2026-12-19) | GPLv3+ / commercial | `tracktion_graph`: `Node`, `LatencyNode`, `LockFreeMultiThreadedNodePlayer`, `LockFreeObject` |
| Ardour | github.com/Ardour/ardour | 36cb46edae29 (2026-12-17) | GPLv2+ | `graph.cc`, `session.cc` (graph chain, latency updates), `delayline.cc`, `rt_safe_delete.h` |
| PipeWire | github.com/PipeWire/pipewire (mirror; gitlab.freedesktop.org was not reachable from the study environment) | 6c5a49dd148c (2026-12-18) | MIT | `doc/dox/internals/scheduling.dox`, `latency.dox`, `src/pipewire/private.h` |
| JACK2 | github.com/jackaudio/jack2 | 17959465a722 (2026-01-07) | GPLv2+ / LGPL | `JackAtomicState.h`, `JackConnectionManager`, `JackGraphManager::Connect` |
| CLAP | github.com/free-audio/clap | e0657772aac3 (2026-12-05) | MIT | `include/clap/ext/latency.h` |
| VST3 interfaces | github.com/steinbergmedia/vst3_pluginterfaces | 4f547e8e102b (2026-08-11) | MIT (`LICENSE.txt`) | `vst/ivsteditcontroller.h` (`kLatencyChanged`) |
| LV2 | github.com/lv2/lv2 | 3c57dae600a5 (2026-04-07) | ISC | `lv2core.ttl` (`lv2:latency`, `lv2:hardRTCapable`) |
| FunDSP | github.com/SamiPerttu/fundsp | 559584043aa3 (2026-03-03) | MIT / Apache-2.0 | `net.rs` (`commit`, `migrate`), `realnet.rs` |
| Firewheel | github.com/BillyDM/Firewheel | 964455da1bcf (2026-11-27) | MIT / Apache-2.0 | `firewheel-graph` compiler and processor message handling |
| basedrop | github.com/glowcoil/basedrop | af93bdc15e0d (2025-10-29) | MIT / Apache-2.0 | crate documentation |
| rtrb | github.com/mgeier/rtrb | 778c018221b1 (2026-11-01) | MIT / Apache-2.0 | crate documentation |

Literature entries are listed in `02-literature-and-implementations.md` §2.3
and marked [L]: cited from knowledge of the publications, not re-fetched
during this study.

The JUCE and Tracktion repositories are dual-licensed with GPL-family terms;
they were read to describe behaviour, and no expression from them appears in
this archive beyond short quoted comments used as citations.
