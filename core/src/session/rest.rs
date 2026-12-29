//! A minute of heartbeats at rest, after which the watch measures stress by itself

use super::*;
use crate::calibration;

/// The sensor needs some time before the first beat
const FIRST_BEAT: u64 = 25;
const NEXT_BEAT: u64 = 10;

fn unclear(beats: &[Beat]) -> &'static str {
    match beats.len() {
        0 => "The watch sent no heartbeats. Wear it a little tighter and try again.",
        _ => "The heartbeats were not clear enough. Sit still with your arm on a table and try again.",
    }
}

impl Session {
    /// Listen to the heart until `stress_on`. Ends with `StressSet`, like the ones below. Only once `Ready`.
    /// The country goes first, so that the watch has the minute to act on it. What it says to that is only for the log.
    pub fn listen(&mut self, country: Option<(&str, u8)>) -> Output {
        let stage = Stage::Listening { beats: Vec::new() };
        let mut out = self.begin(stage, calibration::HEART, calibration::MEASURE, calibration::measure_request(true));
        if out.timeout.is_some()
            && let Some((country, site)) = country
            && let Err(failure) = self.send_aside(&mut out, ACCOUNT_SERVICE, COUNTRY, calibration::country_request(country, site))
        {
            self.fail(&mut out, failure);
        }
        out.timeout = out.timeout.map(|_| FIRST_BEAT);
        out
    }

    /// Before the minute is over: nothing is turned on
    pub fn listen_stop(&mut self) -> Output {
        self.end_listening(None)
    }

    /// The minute is over
    pub fn stress_on(&mut self, now: u32) -> Output {
        self.end_listening(Some(now))
    }

    fn end_listening(&mut self, now: Option<u32>) -> Output {
        let mut out = Output::default();
        if matches!(self.stage, Stage::Listening { .. })
            && let Err(failure) = self.listened(&mut out, now)
        {
            self.fail(&mut out, failure);
        }
        out
    }

    /// The minute is over, and only the score is wanted: nothing is turned on or off
    pub fn stress_score(&mut self) -> Output {
        let mut out = Output::default();
        if !matches!(self.stage, Stage::Listening { .. }) {
            return out;
        }
        let Stage::Listening { beats } = std::mem::replace(&mut self.stage, Stage::Ready) else { return out };
        if let Err(failure) = self.send_aside(&mut out, calibration::HEART, calibration::MEASURE, calibration::measure_request(false)) {
            self.fail(&mut out, failure);
            return out;
        }
        let score = calibration::calibrate(&beats).map(|found| found.score);
        let problem = score.is_none().then(|| unclear(&beats).into());
        self.settle(&mut out, Event::StressScore { score, problem });
        out
    }

    /// A restarted watch forgets that it should measure. It does not need the minute of heartbeats again.
    pub fn stress_keep(&mut self) -> Output {
        self.begin(Stage::EmotionAgain, goals::SERVICE, goals::CONFIG, calibration::emotion_request(true))
    }

    pub fn stress_off(&mut self) -> Output {
        let stage = Stage::Emotion { on: false, switch: calibration::off_request() };
        self.begin(stage, goals::SERVICE, goals::CONFIG, calibration::emotion_request(false))
    }

    /// `code` is `None` when there was no answer. Older watches do not know emotions, so it goes on either way.
    pub(super) fn emotion_answered(&mut self, out: &mut Output, code: Option<u64>) -> Result<(), Failure> {
        let stage = std::mem::replace(&mut self.stage, Stage::Ready);
        let Stage::Emotion { on, switch } = stage else { return Ok(()) };
        out.events.push(Event::StressAnswer { part: "emotions", code });
        self.stage = Stage::StressSwitch { on, agreed: code == Some(SUCCESS) };
        self.send(out, calibration::SERVICE, calibration::SWITCH, switch, 6)
    }

    /// One of the two is enough, but only the scores can tell for sure
    pub(super) fn switch_answered(&mut self, out: &mut Output, code: Option<u64>) {
        let Stage::StressSwitch { on, agreed } = self.stage else { return };
        out.events.push(Event::StressAnswer { part: "stress", code });
        let refused = code.filter(|&code| code != SUCCESS && !agreed);
        let problem = refused.map(|code| format!("The watch did not take it (code {code})."));
        self.settle(out, Event::StressSet { on, sure: refused.is_some() || code == Some(SUCCESS), problem });
    }

    /// `now` is `None` when the watch fell silent, or when it was stopped
    pub(super) fn listened(&mut self, out: &mut Output, now: Option<u32>) -> Result<(), Failure> {
        let stage = std::mem::replace(&mut self.stage, Stage::Ready);
        let Stage::Listening { beats } = stage else { return Ok(()) };
        self.send_aside(out, calibration::HEART, calibration::MEASURE, calibration::measure_request(false))?;
        let found = now.and_then(|now| Some((now, calibration::calibrate(&beats)?)));
        let Some((now, found)) = found else {
            self.settle(out, Event::StressSet { on: false, sure: true, problem: Some(unclear(&beats).into()) });
            return Ok(());
        };
        self.stage = Stage::Emotion { on: true, switch: calibration::on_request(&found, now) };
        self.send(out, goals::SERVICE, goals::CONFIG, calibration::emotion_request(true), 5)
    }

    pub(super) fn beats_message(&mut self, packet: &Packet, out: &mut Output) -> Result<(), Failure> {
        let Ok(message) = self.open(packet) else { return Ok(()) };
        if packet.command == calibration::MEASURE {
            return Ok(()); // it has stopped measuring
        }
        // Late ones, after the minute, are of no use
        let Stage::Listening { beats } = &mut self.stage else { return Ok(()) };
        beats.extend(calibration::beats(&message));
        let lately: Vec<u32> = beats.iter().rev().take(8).map(|beat| u32::from(beat.gap)).filter(|gap| *gap > 0).collect();
        let sum: u32 = lately.iter().sum();
        let rate = (sum > 0).then(|| (60_000 * lately.len() as u32 + sum / 2) / sum);
        out.events.push(Event::Beats { count: beats.len(), rate });
        out.timeout = Some(NEXT_BEAT);
        Ok(())
    }
}
