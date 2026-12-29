//! The door between the app and the core: one C function, JSON in, JSON out.
//!
//! Requests are `{"do": "start" | "receive" | "timeout" | "sync" | "goals" | "sleep" | "stress" | "workouts" |
//! "ping_app" | "tell_app" | "device_id" | "package" | "apps" | "install" | "remove_app" |
//! "faces" | "show_face" | "music" | "course" | "maps" | "send_map" |
//! "remove_map" | "raise_to_wake" | "alert" | "weather" | "position" |
//! "find_watch" | "phone_found", ...}`, and `trip_...` for a session that the phone records.
//! Bytes travel as base64, which is also what the Bluetooth library speaks.

use std::ffi::{CStr, CString, c_char};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::{Mutex, PoisonError};

use base64::{Engine, prelude::BASE64_STANDARD as BASE64};
use serde_json::{Value, json};

use crate::apps::Package;
use crate::course::Course;
use crate::goals::Goal;
use crate::health::{Person, Sample};
use crate::music::Playing;
use crate::apps::Upload;
use crate::session::{Config, Event, Failure, NewMap, Output, Session, Wish, new_device_id};
use crate::dictionary::List;
use crate::sleep::Night;
use crate::lead;
use crate::streets::Streets;
use crate::trip::{Fix, Trip};
use crate::workouts::Workout;

static SESSION: Mutex<Option<Session>> = Mutex::new(None);
static STREETS: Mutex<Option<Streets>> = Mutex::new(None);
static TRIP: Mutex<Option<Trip>> = Mutex::new(None);

/// # Safety
/// `request` must be a valid C string. Give the result back to `sticky_free`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sticky_call(request: *const c_char) -> *mut c_char {
    let answer = if request.is_null() { error("no request") } else { safely(unsafe { CStr::from_ptr(request) }.to_bytes()) };
    // serde_json escapes NUL, so this cannot fail
    CString::new(answer.to_string()).unwrap_or_default().into_raw()
}

fn safely(request: &[u8]) -> Value {
    catch_unwind(AssertUnwindSafe(|| call(request))).unwrap_or_else(|_| error("the core crashed"))
}

/// The same door for Kotlin, see Core.kt
#[cfg(target_os = "android")]
#[unsafe(no_mangle)]
pub extern "system" fn Java_com_stickyshoes_core_Core_call<'a>(mut env: jni::JNIEnv<'a>, _: jni::objects::JClass<'a>, request: jni::objects::JString<'a>) -> jni::sys::jstring {
    let answer = match env.get_string(&request) {
        Ok(text) => safely(String::from(text).as_bytes()),
        Err(_) => error("no request"),
    };
    env.new_string(answer.to_string()).map_or(std::ptr::null_mut(), |text| text.into_raw())
}

/// # Safety
/// `text` must come from `sticky_call`, and be given back only once.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sticky_free(text: *mut c_char) {
    if !text.is_null() {
        drop(unsafe { CString::from_raw(text) });
    }
}

fn error(what: &str) -> Value {
    json!({ "error": what })
}

/// `start`, `load`, `fixes`, `pause`, `resume` and `status` all answer with how the session stands at `now`
fn trip(action: &str, request: &Value) -> Value {
    let mut slot = TRIP.lock().unwrap_or_else(PoisonError::into_inner);
    let now = request["now"].as_f64().unwrap_or_default();
    match action {
        "start" => {
            let plan = serde_json::from_value(request["plan"].clone()).unwrap_or_default();
            *slot = Some(Trip::start(plan, request["fastest"].as_f64().unwrap_or(10.0), now));
        }
        "load" => match serde_json::from_value(request["saved"].clone()) {
            Ok(saved) => *slot = Some(saved),
            Err(_) => return error("this session cannot be read"),
        },
        "end" => {
            *slot = None;
            return json!({});
        }
        _ => {}
    }
    let Some(trip) = slot.as_mut() else { return error("no session") };
    match action {
        "fixes" => {
            let fixes: Vec<Fix> = serde_json::from_value(request["fixes"].clone()).unwrap_or_default();
            fixes.into_iter().for_each(|fix| trip.fix(fix));
        }
        "pause" => trip.pause(now),
        "resume" => trip.resume(now),
        "lead" => return lead::lead(trip),
        "save" => return json!({ "saved": trip }),
        "path" => return json!({ "spans": trip.spans(), "parts": trip.parts() }),
        _ => {}
    }
    json!(trip.status(now))
}

/// Makes a street map for the watch: `start`, then `piece` after piece from files, then `finish` into a file
fn streets(action: &str, request: &Value) -> Value {
    let mut slot = STREETS.lock().unwrap_or_else(PoisonError::into_inner);
    let number = |name: &str| request[name].as_u64().and_then(|number| u32::try_from(number).ok());
    let path = request["path"].as_str().unwrap_or_default();
    match action {
        "start" => {
            let edges = || Some(((number("west")?, number("north")?), (number("east")?, number("south")?)));
            let Some((from, to)) = edges().filter(|(from, to)| from.0 <= to.0 && from.1 <= to.1) else { return error("no place") };
            *slot = Some(Streets::new(request["name"].as_str().unwrap_or_default(), from, to));
            json!({})
        }
        "piece" => {
            let Some(streets) = slot.as_mut() else { return error("no map begun") };
            let (Some(x), Some(y), Ok(bytes)) = (number("x"), number("y"), std::fs::read(path)) else { return error("no piece") };
            if streets.piece(x, y, &bytes) { json!({}) } else { error("not a piece of this map") }
        }
        "finish" => {
            let (Some(streets), Some(version)) = (slot.take(), number("version")) else { return error("no map begun") };
            let file = streets.finish(version);
            match std::fs::write(path, &file) {
                Ok(()) => json!({ "size": file.len() }),
                Err(_) => error("no space on this phone"),
            }
        }
        _ => {
            *slot = None;
            json!({})
        }
    }
}

fn call(request: &[u8]) -> Value {
    let Ok(request) = serde_json::from_slice::<Value>(request) else { return error("not JSON") };
    let number = |name: &str| request[name].as_u64();
    if let Some(action) = request["do"].as_str().and_then(|action| action.strip_prefix("trip_")) {
        return trip(action, &request);
    }
    if let Some(action) = request["do"].as_str().and_then(|action| action.strip_prefix("streets_")) {
        return streets(action, &request);
    }
    let mut slot = SESSION.lock().unwrap_or_else(PoisonError::into_inner);

    let action = request["do"].as_str().unwrap_or_default();
    if action == "device_id" {
        return new_device_id().map_or_else(|| error("no random numbers"), |id| json!({ "id": id }));
    }
    let package = || Package::read(BASE64.decode(request["file"].as_str()?).ok()?);
    if action == "package" {
        return package().map_or_else(|| error("not a watch app"), |app| json!({ "package": app.name, "version": app.version }));
    }
    if action == "start" {
        let Some(config) = config(&request) else { return error("incomplete start request") };
        let (session, out) = Session::start(config);
        *slot = Some(session);
        return output(out);
    }
    let Some(session) = slot.as_mut() else { return error("not started") };
    match action {
        "receive" => match request["bytes"].as_str().and_then(|text| BASE64.decode(text).ok()) {
            Some(bytes) => output(session.receive(&bytes)),
            None => error("no bytes"),
        },
        "timeout" => output(session.timed_out()),
        "sync" | "sleep" | "stress" | "moods" | "breathing" | "workouts" => match (number("from"), number("to")) {
            (Some(from), Some(to)) => {
                let (from, to) = (from as u32, to as u32);
                output(match action {
                    "sleep" => session.sleep(from, to),
                    "stress" => session.stress(from, to),
                    "moods" => session.dictionary(List::Moods, from, to),
                    "breathing" => session.dictionary(List::Breathing, from, to),
                    "workouts" => {
                        let known = request["known"].as_array().into_iter().flatten().filter_map(Value::as_u64);
                        session.workouts(from, to, known.collect())
                    }
                    _ => session.sync(from, to),
                })
            }
            _ => error("no times"),
        },
        "person" => {
            let byte = |name: &str| u8::try_from(number(name)?).ok().filter(|&value| value > 0);
            let person = || {
                let (height, weight, age) = (byte("height")?, byte("weight")?, byte("age")?);
                let born = u16::try_from(number("born")?).ok()?;
                Some(Person { height, weight, age, born, female: request["female"].as_bool()? })
            };
            person().map_or_else(|| error("incomplete person"), |person| output(session.tell_person(person)))
        }
        "ping_app" => output(session.ping_app()),
        "tell_app" => match request["message"].as_str() {
            Some(message) => output(session.tell_app(message)),
            None => error("no message"),
        },
        "apps" => output(session.apps()),
        "install" => package().map_or_else(|| error("not a watch app"), |app| output(session.install(app))),
        "remove_app" => match request["package"].as_str() {
            Some(package) => output(session.remove_app(package)),
            None => error("no package"),
        },
        "course" => {
            let pairs = |name: &str| serde_json::from_value::<Vec<[f64; 2]>>(request[name].clone()).unwrap_or_default();
            let course = Course::new(request["name"].as_str().unwrap_or_default(), &pairs("line"), &pairs("heights"));
            course.map_or_else(|| error("not a route"), |course| output(session.send_course(course)))
        }
        // Numbers of maps are too large for JavaScript, so they travel as text
        "maps" | "send_map" | "remove_map" => {
            let id = request["id"].as_str().and_then(|id| id.parse::<u64>().ok());
            let file = || Upload::open(request["path"].as_str()?).ok();
            let wish = match action {
                "maps" => Some(Wish::Look),
                "remove_map" => id.map(Wish::Remove),
                _ => id.zip(file()).and_then(|(id, file)| NewMap::new(id, file)).map(|map| Wish::Bring(Box::new(map))),
            };
            let country = request["country"].as_str().filter(|country| country.len() == 2).unwrap_or("IE");
            wish.map_or_else(|| error("not a map"), |wish| output(session.maps(wish, country)))
        }
        "faces" => output(session.faces()),
        "listen" => {
            let site = number("site").and_then(|site| u8::try_from(site).ok());
            output(session.listen(request["country"].as_str().zip(site)))
        }
        "stress_on" => number("now").map_or_else(|| error("no time"), |now| output(session.stress_on(now as u32))),
        "stress_score" => output(session.stress_score()),
        "listen_stop" => output(session.listen_stop()),
        "alert" => match (request["on"].as_bool(), number("now")) {
            (Some(on), Some(now)) => output(session.set_alert(on, now as u32)),
            _ => error("incomplete alert"),
        },
        "weather" => match serde_json::from_value(request["weather"].clone()) {
            Ok(weather) => output(session.send_weather(weather)),
            Err(_) => error("incomplete weather"),
        },
        "position" => match (request["lat"].as_f64(), request["lon"].as_f64(), number("now")) {
            (Some(lat), Some(lon), Some(now)) => output(session.tell_position(lat, lon, now as u32)),
            _ => error("no position"),
        },
        "find_watch" => output(session.find_watch(request["ring"].as_bool().unwrap_or_default())),
        "phone_found" => output(session.phone_found()),
        "raise_to_wake" => output(session.raise_to_wake()),
        "stress_off" => output(session.stress_off()),
        "stress_keep" => output(session.stress_keep()),
        "show_face" => match (request["id"].as_str(), request["version"].as_str()) {
            (Some(id), Some(version)) => output(session.show_face(id, version)),
            _ => error("no face"),
        },
        "music" => {
            // The watch shows only a line of each
            let text = |name: &str| request[name].as_str().unwrap_or_default().chars().take(60).collect();
            let byte = |name: &str| u8::try_from(number(name).unwrap_or_default()).unwrap_or(u8::MAX);
            output(session.tell_music(&Playing {
                artist: text("artist"),
                title: text("title"),
                playing: request["playing"].as_bool(),
                volume: byte("volume"),
                loudest: byte("loudest"),
            }))
        }
        "goals" => {
            let wanted = |goal: Goal| Some((goal, u32::try_from(request["goals"][goal.name()].as_u64()?).ok()?));
            let goals: Vec<_> = Goal::ALL.into_iter().filter_map(wanted).collect();
            number("now").map_or_else(|| error("no time"), |now| output(session.send_goals(&goals, now)))
        }
        _ => error("unknown request"),
    }
}

fn config(request: &Value) -> Option<Config> {
    let text = |name: &str| request[name].as_str().map(str::to_string);
    let saved_key = match text("key") {
        Some(key) => Some(BASE64.decode(key).ok()?),
        None => None,
    };
    Some(Config {
        device_id: text("device_id")?,
        account_id: text("account_id")?,
        watch_name: text("watch_name")?,
        saved_key,
        now: request["now"].as_u64()?,
        utc_offset: i32::try_from(request["utc_offset"].as_i64()?).ok()?,
        max_write: usize::try_from(request["max_write"].as_u64()?).ok()?,
    })
}

fn output(out: Output) -> Value {
    json!({
        "frames": out.frames.iter().map(|frame| BASE64.encode(frame)).collect::<Vec<_>>(),
        "events": out.events.iter().map(event).collect::<Vec<_>>(),
        "timeout": out.timeout,
    })
}

fn event(event: &Event) -> Value {
    match event {
        Event::ConfirmOnWatch => json!({ "is": "confirm" }),
        Event::SaveKey(key) => json!({ "is": "key", "key": BASE64.encode(key) }),
        Event::Ready => json!({ "is": "ready" }),
        Event::Totals { totals, raw } => json!({
            "is": "totals", "steps": totals.steps, "calories": totals.calories, "distance": totals.distance,
            "raw": hex(raw),
        }),
        Event::Samples(samples) => json!({ "is": "samples", "samples": samples.iter().map(sample).collect::<Vec<_>>() }),
        Event::SyncDone => json!({ "is": "synced" }),
        Event::Rings { supported, capabilities } => {
            json!({ "is": "rings", "supported": supported, "capabilities": hex(capabilities) })
        }
        Event::GoalAnswered { goal, code } => json!({ "is": "goal_answer", "goal": goal.name(), "code": code }),
        Event::GoalsDone => json!({ "is": "goals_done" }),
        Event::PersonAnswered(code) => json!({ "is": "person_answer", "code": code }),
        Event::WatchGoal { goal, value } => json!({ "is": "watch_goal", "goal": goal.name(), "value": value }),
        Event::Nights(nights) => json!({ "is": "nights", "nights": nights.iter().map(night).collect::<Vec<_>>() }),
        Event::Stress(scores) => {
            json!({ "is": "stress", "scores": scores.iter().map(|one| [one.time, one.score.into()]).collect::<Vec<_>>() })
        }
        Event::Workout(one) => json!({ "is": "workout", "workout": workout(one) }),
        Event::WorkoutsDone => json!({ "is": "workouts_done" }),
        Event::Skipped { what, why } => json!({ "is": "skipped", "what": what, "why": why }),
        Event::AppAnswered(code) => json!({ "is": "app_answer", "code": code }),
        Event::Battery(level) => json!({ "is": "battery", "level": level }),
        Event::AppSaid(text) => json!({ "is": "app_said", "text": text }),
        Event::AppProgress { sending, percent } => json!({ "is": "app_progress", "sending": sending, "percent": percent }),
        Event::Apps(apps) => json!({
            "is": "apps",
            "apps": apps.iter()
                .map(|app| json!({ "package": app.package, "name": app.name, "version": app.version })).collect::<Vec<_>>(),
        }),
        Event::AppsDone { problem } => json!({ "is": "apps_done", "problem": problem }),
        Event::WeatherAsked => json!({ "is": "weather_asked" }),
        Event::WeatherDone { problem } => json!({ "is": "weather_done", "problem": problem }),
        Event::FindAnswered { ring, code } => json!({ "is": "find_answer", "ring": ring, "code": code }),
        Event::WatchFound => json!({ "is": "watch_found" }),
        Event::PhoneWanted(looking) => json!({ "is": "phone_wanted", "looking": looking }),
        Event::AlertAnswered { on, code } => json!({ "is": "alert_answer", "on": on, "code": code }),
        Event::WatchAlert { on } => json!({ "is": "watch_alert", "on": on }),
        Event::RaiseSet { off, on } => json!({ "is": "raise_set", "off": off, "on": on }),
        Event::Maps(maps) => json!({
            "is": "maps",
            "maps": maps.iter().map(|map| json!({ "id": map.id.to_string(), "version": map.version })).collect::<Vec<_>>(),
        }),
        Event::MapsDone { problem } => json!({ "is": "maps_done", "problem": problem }),
        Event::CourseDone { sure, problem } => json!({ "is": "course_done", "sure": sure, "problem": problem }),
        Event::Faces(faces) => json!({
            "is": "faces",
            "faces": faces.iter()
                .map(|face| json!({
                    "id": face.id, "version": face.version, "name": face.name, "current": face.current, "factory": face.factory,
                }))
                .collect::<Vec<_>>(),
        }),
        Event::FacesDone { problem } => json!({ "is": "faces_done", "problem": problem }),
        Event::Beats { count, rate } => json!({ "is": "beats", "count": count, "rate": rate }),
        Event::StressSet { on, sure, problem } => json!({ "is": "stress_set", "on": on, "sure": sure, "problem": problem }),
        Event::Moods { list, done } => {
            let list: Vec<_> = list.iter().map(|mood| json!([mood.time, mood.state, mood.pleasant, mood.stirred])).collect();
            json!({ "is": "moods", "list": list, "done": done })
        }
        Event::Breathing { list, done } => json!({ "is": "breathing", "list": list, "done": done }),
        Event::StressScore { score, problem } => json!({ "is": "stress_score", "score": score, "problem": problem }),
        Event::StressAnswer { part, code } => json!({ "is": "stress_answer", "part": part, "code": code }),
        Event::StressKept { code } => json!({ "is": "stress_kept", "code": code }),
        Event::MusicAsked => json!({ "is": "music_asked" }),
        Event::MusicPressed { button, volume } => {
            json!({ "is": "music_pressed", "button": button.map(|button| button.name()), "volume": volume })
        }
        Event::Other { service, command, body } => {
            json!({ "is": "other", "service": service, "command": command, "body": hex(body) })
        }
        Event::Failed(failure) => json!({ "is": "failed", "why": explain(failure) }),
    }
}

fn sample(sample: &Sample) -> Value {
    json!({
        "time": sample.time, "steps": sample.steps, "calories": sample.calories, "distance": sample.distance,
        "heart": sample.heart_rate, "spo2": sample.spo2, "resting": sample.resting_heart_rate,
    })
}

fn night(night: &Night) -> Value {
    json!({
        "start": night.start, "end": night.end, "stages": night.stages, "score": night.score,
        "heart": night.heart, "oxygen": night.oxygen, "breaths": night.breaths, "hrv": night.hrv,
        "ranges": {
            "heart": night.heart_range, "oxygen": night.oxygen_range, "breaths": night.breaths_range, "hrv": night.hrv_range,
        },
    })
}

fn workout(workout: &Workout) -> Value {
    json!({
        "start": workout.start, "end": workout.end, "kind": workout.kind, "seconds": workout.seconds,
        "calories": workout.calories, "distance": workout.distance,
        "heart": workout.heart.map(|heart| json!({ "low": heart.low, "high": heart.high, "average": heart.average })),
        "beats": workout.beats, "load": workout.load, "recovery": workout.recovery, "steps": workout.steps,
        "route": workout.route.iter()
            .map(|point| json!([point.latitude, point.longitude, point.altitude, point.time])).collect::<Vec<_>>(),
        "route_missing": workout.route_missing,
    })
}

fn explain(failure: &Failure) -> String {
    match failure {
        Failure::Frame => "The watch sent something unreadable.".into(),
        Failure::Crypto => "Encryption failed.".into(),
        Failure::Rejected(what, code) => format!("The watch refused: {what} (code {code})."),
        Failure::NoAnswer(what) => format!("The watch did not answer: {what}."),
        Failure::UnsupportedPairing => "The watch asked for a kind of pairing this app does not know.".into(),
        Failure::PairingReplaced => "The watch has forgotten this pairing. Forget it here too, then pair again.".into(),
        Failure::WrongKey => "The saved pairing does not match the watch. Forget it, then pair again.".into(),
        Failure::Unexpected(what) => format!("Unexpected answer during pairing: {what}."),
    }
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02X}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ask(request: Value) -> Value {
        let request = CString::new(request.to_string()).unwrap();
        unsafe {
            let answer = sticky_call(request.as_ptr());
            let value = serde_json::from_slice(CStr::from_ptr(answer).to_bytes()).unwrap();
            sticky_free(answer);
            value
        }
    }

    #[test]
    fn records_a_session() {
        assert_eq!(ask(json!({ "do": "trip_status", "now": 1 })), json!({ "error": "no session" }));
        let started = ask(json!({ "do": "trip_start", "plan": [[53.0, -6.0], [53.01, -6.0]], "fastest": 9, "now": 100 }));
        assert_eq!((started["paused"].as_bool(), started["to_go"].as_f64().map(f64::round)), (Some(false), Some(1113.0)));
        let fix = |north: f64, time: f64| json!({ "lat": 53.0 + north / 111_320.0, "lon": -6.0, "altitude": null, "accuracy": 4, "time": time });
        ask(json!({ "do": "trip_fixes", "now": 110, "fixes": [fix(0.0, 101.0), fix(20.0, 108.0)] }));
        let saved = ask(json!({ "do": "trip_save" }))["saved"].clone();
        ask(json!({ "do": "trip_end" }));
        ask(json!({ "do": "trip_load", "saved": saved, "now": 110 }));
        let paused = ask(json!({ "do": "trip_pause", "now": 120 }));
        assert!(paused["metres"].as_f64().unwrap() > 15.0 && paused["seconds"] == 20.0, "{paused}");
        assert_eq!(ask(json!({ "do": "trip_path" }))["spans"], json!([[100.0, 120.0]]));
    }

    #[test]
    fn makes_a_street_map_in_a_file() {
        let path = std::env::temp_dir().join(format!("sticky-streets-{}", std::process::id()));
        let place = path.to_str().unwrap();
        std::fs::write(&path, []).unwrap();
        assert_eq!(ask(json!({ "do": "streets_finish", "path": place, "version": 1 })), json!({ "error": "no map begun" }));
        assert_eq!(ask(json!({ "do": "streets_start", "name": "Sea", "west": 5, "north": 5, "east": 5, "south": 5 })), json!({}));
        assert_eq!(ask(json!({ "do": "streets_piece", "x": 5, "y": 5, "path": place })), json!({}));
        assert_eq!(ask(json!({ "do": "streets_piece", "x": 6, "y": 5, "path": place })), json!({ "error": "not a piece of this map" }));
        let size = ask(json!({ "do": "streets_finish", "path": place, "version": 26122510 }))["size"].as_u64().unwrap();
        let file = std::fs::read(&path).unwrap();
        assert_eq!((file.len() as u64, &file[..6]), (size, &b"offvmp"[..]));
        assert!(NewMap::new(crate::maps::OURS, Upload::open(place).unwrap()).is_some(), "it can be sent");
        std::fs::remove_file(path).unwrap();
    }

    // One test, because the session is shared
    #[test]
    fn speaks_json() {
        *SESSION.lock().unwrap() = None;
        assert_eq!(ask(json!({ "do": "timeout" })), json!({ "error": "not started" }));
        assert_eq!(ask(json!({ "do": "start" })), json!({ "error": "incomplete start request" }));
        let id = ask(json!({ "do": "device_id" }))["id"].clone();
        assert_eq!(id.as_str().unwrap().len(), 32);

        let started = ask(json!({
            "do": "start", "device_id": id, "account_id": "", "watch_name": "Fit 4",
            "now": 1_798_000_000u64, "utc_offset": -3600, "max_write": 244,
        }));
        assert_eq!(started["timeout"], 10);
        let frame = BASE64.decode(started["frames"][0].as_str().unwrap()).unwrap();
        assert_eq!((frame[0], &frame[4..6]), (0x5A, &[1, 1][..]));

        let failed = ask(json!({ "do": "timeout" }));
        assert_eq!(failed["events"][0]["why"], "The watch did not answer: link parameters.");
    }
}
