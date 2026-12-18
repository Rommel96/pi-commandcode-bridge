# Changelog

## [0.5.0](https://github.com/Rommel96/pi-commandcode-bridge/compare/pi-commandcode-bridge-v0.4.0...pi-commandcode-bridge-v0.5.0) (2026-12-18)


### Features

* add lean pure-Pi mode to eliminate ~18K cmd system prompt and tool overhead ([b2b0d0f](https://github.com/Rommel96/pi-commandcode-bridge/commit/b2b0d0f441e4f59480f36f5a0f2a4741f3c71dcd))


### Documentation

* document lean mode default and CMDCODE_BRIDGE_CMD_LOOP opt-out ([7e8eb8e](https://github.com/Rommel96/pi-commandcode-bridge/commit/7e8eb8ed2df31ce26c444a66c46174ffc806c725))

## [0.4.0](https://github.com/Rommel96/pi-commandcode-bridge/compare/pi-commandcode-bridge-v0.3.0...pi-commandcode-bridge-v0.4.0) (2026-12-18)


### Features

* add cold-start model discovery notice and collision-free cache writes ([33c9780](https://github.com/Rommel96/pi-commandcode-bridge/commit/33c97802617a2804638ac7137078b4bac20c4e68))


### Bug Fixes

* harden MCP IPC, token file auth, and provider turn lifecycle ([54c1de3](https://github.com/Rommel96/pi-commandcode-bridge/commit/54c1de3d0dcbb801c4c79c9cb3fe655d7f439a43))


### Documentation

* highlight  Go plan positioning, Quickstart, badges, and gallery preview ([acc2d8c](https://github.com/Rommel96/pi-commandcode-bridge/commit/acc2d8c8c2c2a2d13364174c91374f44b65dc25b))

## [0.3.0](https://github.com/Rommel96/pi-commandcode-bridge/compare/pi-commandcode-bridge-v0.2.0...pi-commandcode-bridge-v0.3.0) (2026-12-17)


### Features

* add z-ai/glm-5.3-flash and drop the bundled skill ([ccb820d](https://github.com/Rommel96/pi-commandcode-bridge/commit/ccb820dd405b4abc107595332133262e34650d5f))
* bridge Pi tools into cmd with an MCP round-trip ([3f1c546](https://github.com/Rommel96/pi-commandcode-bridge/commit/3f1c5467c918232be64bb5404fcb2b8b01845b21))
* default to cmdc on Windows, rewrite the README and prepare the package for publishing ([931f87b](https://github.com/Rommel96/pi-commandcode-bridge/commit/931f87b690d771c3a25511a7ad1d538e459ede51))
* discover the model list and effort levels from the cmd CLI ([ae21be8](https://github.com/Rommel96/pi-commandcode-bridge/commit/ae21be8ee3c41e25e4f720cd9185edf6bc272890))
* implement commandcode provider that runs each Pi request through cmd -p ([f32e5f4](https://github.com/Rommel96/pi-commandcode-bridge/commit/f32e5f4f593b56e75cbfa45b35f8c3432edba283))
* pass --yolo to cmd by default, opt out with CMDCODE_BRIDGE_YOLO=0 ([32e5aae](https://github.com/Rommel96/pi-commandcode-bridge/commit/32e5aae8c6bf3271cd2fc7903c807d23c5fee7d5))
* redirect cmd's native agent to Pi subagent_run ([d286e2d](https://github.com/Rommel96/pi-commandcode-bridge/commit/d286e2d92dc322f10f3941d8cf93a3506462926d))
* ship the commandcode-low-cost skill with the bridge package ([275babe](https://github.com/Rommel96/pi-commandcode-bridge/commit/275babe60530087d96803f2458e0ddefc8a2a7c1))
* support tool delegation and subagent orchestration ([7c21de9](https://github.com/Rommel96/pi-commandcode-bridge/commit/7c21de98bf946680d20f7fce6ab807c980035537))


### Bug Fixes

* authenticate shim frames with a per-run token and route results to the caller only ([ffd5e57](https://github.com/Rommel96/pi-commandcode-bridge/commit/ffd5e5740d1a26a1f07d877d96fad0abbc0b1ed0))
* clean up empty .commandcode/taste/taste.md created by cmd in clean repos ([5f17568](https://github.com/Rommel96/pi-commandcode-bridge/commit/5f1756890b494a24a8e095aa4212ab1185d9352f))
* clean up empty .commandcode/taste/taste.md created by cmd in clean repos ([497a788](https://github.com/Rommel96/pi-commandcode-bridge/commit/497a78857346dc6f159a9210ef9f79e5dcad138d))
* correlate parallel tool results by toolCallId ([be805e9](https://github.com/Rommel96/pi-commandcode-bridge/commit/be805e9ac7d504af60e83258be3e51cbf372c196))
* give bridged MCP calls time for long subagent tasks ([f9d96f1](https://github.com/Rommel96/pi-commandcode-bridge/commit/f9d96f190991f7528a845b614e9ece583957474a))
* keep MCP registrations of live concurrent sessions during stale cleanup ([38c686b](https://github.com/Rommel96/pi-commandcode-bridge/commit/38c686bb3bed0dc795c0a116726112136264587c))
* pass shim tool schemas through a private file to avoid Linux E2BIG ([60ebc16](https://github.com/Rommel96/pi-commandcode-bridge/commit/60ebc16fe5658bd8ca84a1d99c3691351c493a16))
* refuse bridged calls from another session's cmd sharing the local MCP scope ([9130c84](https://github.com/Rommel96/pi-commandcode-bridge/commit/9130c84f643e48ab31619df8f19f6d4b3ad55740))
* report per-request usage, send the prompt on stdin, keep finalText ([2f3dae8](https://github.com/Rommel96/pi-commandcode-bridge/commit/2f3dae8ac39d852e60c28da52be91d492edc9860))
* strip cmd's co-author trailer and skip repeated skill context ([b24c7b3](https://github.com/Rommel96/pi-commandcode-bridge/commit/b24c7b3a960551a503f96d886c8c8f795d164679))
* strip cmd's CommandCodeBot co-author trailer from commits made through the bridge ([1bc1a03](https://github.com/Rommel96/pi-commandcode-bridge/commit/1bc1a0387fde343253063a95f1bf4096a7ad6385))


### Performance Improvements

* skip cmd's skill catalog by default since Pi already sends its skills ([1b13ef8](https://github.com/Rommel96/pi-commandcode-bridge/commit/1b13ef87247b6679f9e044b5d492f3e2fc59fc4b))


### Documentation

* document installing straight from GitHub with pi install git: ([dac21f2](https://github.com/Rommel96/pi-commandcode-bridge/commit/dac21f2000ccc4ff1fa69bef6f39d1a316ff56e2))
* explain how to turn off cmd's taste-learning request ([8065431](https://github.com/Rommel96/pi-commandcode-bridge/commit/80654317e71c50cecd4ae80c6597ade9a61b9aac))
* explain tool delegation safety and how the bridge differs from API providers ([feb69dc](https://github.com/Rommel96/pi-commandcode-bridge/commit/feb69dc9179bc522af50b35ba433829e59f2d8b0))
* explain why the CLI transport matters ([a1e5d11](https://github.com/Rommel96/pi-commandcode-bridge/commit/a1e5d11c06132b1c43fdb342b479c60b92a9dc95))
* improve npm/pi.dev package metadata and prioritize npm install ([c979b13](https://github.com/Rommel96/pi-commandcode-bridge/commit/c979b133e0c9907f44d6ad0d7711aade72ca0848))
* lead with subagent delegation in the description and README ([47d8a3f](https://github.com/Rommel96/pi-commandcode-bridge/commit/47d8a3f11266e0757948cec25c2829e35ab64270))
