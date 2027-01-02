#!/bin/bash
# Opens the app on an emulator, and measures a way with the screen off. Leaves pictures and the log in tried/.
set -u
app=com.stickyshoes.app
mkdir -p tried
bad=0
check() { if eval "$2"; then echo "ok: $1"; else echo "NOT OK: $1"; bad=1; fi | tee -a tried/result.txt; eval "$2" || bad=1; }

adb install -r "$1"
adb logcat -c
adb shell monkey -p $app -c android.intent.category.LAUNCHER 1 >/dev/null
# The opening: a picture as often as the emulator can
for shot in $(seq -w 1 16); do adb exec-out screencap -p > "tried/0-opening-$shot.png"; done
sleep 15
adb exec-out screencap -p > tried/1-opened.png
check "the app runs" 'adb shell pidof $app >/dev/null'
check "it did not crash" '! adb logcat -d | grep -qE "FATAL EXCEPTION|Fatal signal|ReactNativeJS.*(Error|TypeError)"'
adb logcat -d > tried/log-opened.txt

# Most people have no Pixel: other sizes, and three buttons at the bottom instead of a line
bars=com.android.internal.systemui.navbar
for phone in "samsung 1080x2340 480 threebutton" "xiaomi 1080x2400 440 threebutton" "small 720x1600 320 threebutton" "tiny 720x1280 360 gestural" "big 1440x3120 560 gestural"; do
  read -r name size density buttons <<< "$phone"
  adb shell am force-stop $app
  adb shell wm size "$size"; adb shell wm density "$density"
  for one in gestural threebutton; do adb shell cmd overlay disable $bars.$one; done
  adb shell cmd overlay enable $bars.$buttons
  sleep 3
  adb logcat -c
  adb shell monkey -p $app -c android.intent.category.LAUNCHER 1 >/dev/null
  sleep 12
  adb exec-out screencap -p > "tried/1-size-$name.png"
  check "it runs on a phone like $name, $size" 'adb shell pidof $app >/dev/null && ! adb logcat -d | grep -qE "FATAL EXCEPTION|Fatal signal|ReactNativeJS.*(Error|TypeError)"'
done
adb shell wm size reset; adb shell wm density reset

# The recording by itself, with the app closed and the screen off
adb root >/dev/null; sleep 3
adb shell am force-stop $app
# Android tells everyone that the app was closed, and takes the GPS away from it. On a busy emulator that comes seconds later.
sleep 20
for one in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS ACTIVITY_RECOGNITION; do adb shell pm grant $app android.permission.$one; done
adb shell settings put secure location_mode 3
adb emu geo fix -6.2600 53.3400
adb shell am start-foreground-service -n $app/com.stickyshoes.core.TrackService
sleep 3
adb shell input keyevent KEYCODE_SLEEP
for step in $(seq 1 20); do adb emu geo fix -6.26$(printf %02d "$step") 53.34$(printf %02d "$step") 40 >/dev/null; sleep 2; done
adb shell dumpsys power | grep -m1 mWakefulness | tee -a tried/result.txt
adb shell cat /data/data/$app/files/track.jsonl > tried/track.jsonl
echo "$(wc -l < tried/track.jsonl) places measured with the screen off" | tee -a tried/result.txt
check "places were measured with the screen off" '[ "$(wc -l < tried/track.jsonl)" -ge 10 ]'
adb shell dumpsys notification --noredact | grep -A25 "pkg=$app" > tried/notification.txt
adb shell input keyevent KEYCODE_WAKEUP; sleep 2
adb exec-out screencap -p > tried/2-locked.png
adb shell wm dismiss-keyguard; adb shell cmd statusbar expand-notifications; sleep 2
adb exec-out screencap -p > tried/3-notification.png
adb logcat -d > tried/log.txt
cat tried/result.txt
exit $bad
