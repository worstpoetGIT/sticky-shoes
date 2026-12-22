#!/bin/sh
# Builds the Rust core for iPhone and puts it where the app's native module expects it. Needs a Mac.
set -eu
cd "$(dirname "$0")/../core"
export IPHONEOS_DEPLOYMENT_TARGET=16.4
cargo build --release --locked --target aarch64-apple-ios
cp target/aarch64-apple-ios/release/libstickyshoes_core.a ../app/modules/sticky-core/ios/
