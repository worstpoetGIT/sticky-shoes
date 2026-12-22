# Sticky Shoes

A small fitness and water tracker: rings, steps, distance, calories, sleep and water.

- **Watch edition:** reads a Huawei Watch Fit 4 directly over Bluetooth.
- **Phone edition:** reads Apple Health (iOS) or Health Connect (Android). Not started.

React Native screens (TypeScript) on a Rust core.

**Status:** a test version of the watch edition for iPhone. It pairs, reads today's totals and sends ring goals,
but has not been tried against a real watch yet.

## Layout

- `core`: the watch protocol in Rust, with no Bluetooth or timers in it. `cd core && cargo test`
- `app`: the app. `cd app && npm ci && npm run check`
- `app/modules/sticky-core`: the small Swift module between the two

The *iPhone app (unsigned)* workflow builds an IPA and puts it on the Releases page. On a Mac:

    scripts/build-core-ios.sh
    cd app && npm ci && npx expo run:ios --device

## Privacy

The Huawei account ID and the pairing key stay in the iPhone's Keychain. The app has no server.

## Credits and licence

AGPL-3.0. The Huawei watch protocol in `core` is a Rust port of code from
[HuaSideload](https://github.com/burak4arslan/huawei-watch-sideload-ios), which is itself
ported from [Gadgetbridge](https://codeberg.org/Freeyourgadget/Gadgetbridge). Ring goals are ported from
Gadgetbridge directly.
Unofficial: not affiliated with or endorsed by Huawei.

The app icon (`app/assets/icon.png`) was drawn by [worstpoetGIT](https://github.com/worstpoetGIT). All rights reserved:
it is not covered by the AGPL licence of the code.

The project is built with AI assistance.
