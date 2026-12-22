# Sticky Shoes

A small fitness and water tracker: steps, distance, calories, sleep and water.

- **Watch edition:** reads a Huawei Watch Fit 4 directly over Bluetooth.
- **Phone edition:** reads Apple Health (iOS) or Health Connect (Android).

React Native (JavaScript) screens on a Rust core. Early development: the core handles framing,
health data parsing and HiChain pairing, not yet tried against a real watch. There is no app yet.

## Core

    cd core && cargo test

## Credits and licence

AGPL-3.0. The Huawei watch protocol in `core` is a Rust port of code from
[HuaSideload](https://github.com/burak4arslan/huawei-watch-sideload-ios), which is itself
ported from [Gadgetbridge](https://codeberg.org/Freeyourgadget/Gadgetbridge).
Unofficial: not affiliated with or endorsed by Huawei.

The project is built with AI assistance.
