#!/bin/sh
# Builds the Rust core for Android and puts it where the app's native module expects it: build-core-android.sh arm64-v8a
# Needs the NDK of Android, in ANDROID_NDK_HOME.
set -eu
cd "$(dirname "$0")/../core"
case "$1" in
  arm64-v8a) target=aarch64-linux-android ;;
  x86_64) target=x86_64-linux-android ;;
  *) echo "unknown: $1" >&2; exit 1 ;;
esac
clang="$ANDROID_NDK_HOME/toolchains/llvm/prebuilt/linux-x86_64/bin/${target}24-clang"
test -x "$clang"
export "CARGO_TARGET_$(echo "$target" | tr 'a-z-' 'A-Z_')_LINKER=$clang"
# Newer phones have memory pages of 16 kB
export RUSTFLAGS="-C link-arg=-Wl,-z,max-page-size=16384"
cargo rustc --release --locked --lib --crate-type cdylib --target "$target"
place="../app/modules/sticky-core/android/src/main/jniLibs/$1"
mkdir -p "$place"
cp "target/$target/release/libstickyshoes_core.so" "$place/"
