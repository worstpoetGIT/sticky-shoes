//! A minute of heartbeats at rest, after which the watch measures stress by itself

use super::*;
use crate::calibration;

/// The sensor needs some time before the first beat
const FIRST_BEAT: u64 = 25;
const NEXT_BEAT: u64 = 10;

impl Session {
    /// Listen to the heart until `stress_on`. Ends with `StressSet`, like the ones below. Only once `Ready`.
    pub fn listen(&mut self) -> Output {
        let stage = Stage::Listening { beats: Vec::new() };
        let mut out = self.begin(stage, calibration::HEART, calibration::MEASURE, calibration::measure_request(true));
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

    pub fn stress_off(&mut self) -> Output {
        let stage = Stage::StressSwitch { on: false };
        self.begin(stage, calibration::SERVICE, calibration::SWITCH, calibration::off_request())
    }

    /// `now` is `None` when the watch fell silent, or when it was stopped
    pub(super) fn listened(&mut self, out: &mut Output, now: Option<u32>) -> Result<(), Failure> {
        let stage = std::mem::replace(&mut self.stage, Stage::Ready);
        let Stage::Listening { beats } = stage else { return Ok(()) };
        self.send_aside(out, calibration::HEART, calibration::MEASURE, calibration::measure_request(false))?;
        let found = now.and_then(|now| Some((now, calibration::calibrate(&beats)?)));
        let Some((now, found)) = found else {
            let problem = match beats.len() {
                0 => "The watch sent no heartbeats. Wear it a little tighter and try again.",
                _ => "The heartbeats were not clear enough. Sit still with your arm on a table and try again.",
            };
            self.settle(out, Event::StressSet { on: false, sure: true, problem: Some(problem.into()) });
            return Ok(());
        };
        self.stage = Stage::StressSwitch { on: true };
        self.send(out, calibration::SERVICE, calibration::SWITCH, calibration::on_request(&found, now), 6)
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
