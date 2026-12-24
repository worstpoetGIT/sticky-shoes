//! Lets the watch measure stress by itself. It first wants to know what the heart is like at rest: a minute of
//! heartbeats, summed up in ten numbers, and the stress score that goes with them.
//!
//! The messages, which ten numbers, and the model for the score are known from Gadgetbridge (AGPL-3.0). The numbers
//! themselves are common measures of heart rate variability, worked out here from their definitions.

use crate::tlv::Tlv;
use std::f64::consts::PI;

pub const HEART: u8 = 0x19;
pub const MEASURE: u8 = 0x01;
pub const BEATS: u8 = 0x05;
pub const SERVICE: u8 = 0x20;
pub const SWITCH: u8 = 0x09;

/// Beats that are needed at least, and how sure the watch must be of one
const ENOUGH: usize = 30;
const SURE: u8 = 100;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Beat {
    /// Milliseconds since the one before
    pub gap: u16,
    /// Up to 100
    pub quality: u8,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Calibration {
    pub score: u8,
    pub numbers: [f32; 10],
}

/// Which country the watch is in, for the health features that Huawei allows only in some.
/// `site`: 1 China, 5 Asia, Africa and Latin America, 7 Europe, 8 Russia
pub fn country_request(country: &str, site: u8) -> Tlv {
    Tlv::new().with(0x01, country.as_bytes()).with(0x02, [site])
}

pub fn measure_request(on: bool) -> Tlv {
    Tlv::new().with(0x01, [if on { 3 } else { 4 }])
}

pub fn beats(message: &Tlv) -> Vec<Beat> {
    let Some(all) = message.nested(0x82) else { return Vec::new() };
    let parts = all.items.iter().filter(|(tag, _)| *tag == 0x83).filter_map(|(_, part)| Tlv::parse(part).ok());
    parts
        .filter_map(|part| Some(Beat { gap: part.int(0x04)?.try_into().ok()?, quality: part.int(0x05)?.try_into().ok()? }))
        .filter(|beat| beat.quality > 0)
        .collect()
}

pub fn on_request(found: &Calibration, now: u32) -> Tlv {
    // Twelve places, of which the last two are always empty
    let numbers = found.numbers.iter().chain(&[0.0; 2]).flat_map(|number| number.to_be_bytes()).collect::<Vec<_>>();
    Tlv::new().with(0x01, [1]).with(0x02, [found.score]).with(0x03, numbers).with(0x04, now.to_be_bytes())
}

const PHONE_SIDE: &[u8] = b"hw.health.emotion";
const WATCH_SIDE: &[u8] = b"hw.watch.health.emotion";
const EMOTION: u32 = 900_500_028;

/// Newer watches made stress a part of emotions, and want those turned on first. Sent like a goal, see goals.rs.
pub fn emotion_request(on: bool) -> Tlv {
    let state = Tlv::new().with(0x01, [u8::from(on)]);
    let config = Tlv::new().with(0x05, EMOTION.to_be_bytes()).with(0x06, [1]).with(0x07, state.serialize());
    Tlv::new()
        .with(0x01, PHONE_SIDE)
        .with(0x02, WATCH_SIDE)
        .with(0x83, Tlv::new().with(0x84, config.serialize()).serialize())
}

/// Goals and more share the command
pub fn is_about_emotions(message: &Tlv) -> bool {
    message.value(0x01) == Some(WATCH_SIDE)
}

pub fn off_request() -> Tlv {
    Tlv::new().with(0x01, [2])
}

fn mean(values: impl ExactSizeIterator<Item = f64>) -> f64 {
    let count = values.len() as f64;
    values.sum::<f64>() / count
}

fn variance(values: &[f64]) -> f64 {
    let middle = mean(values.iter().copied());
    mean(values.iter().map(|value| (value - middle).powi(2)))
}

/// `None` when there are too few clear beats, or when they do not look like a heart at rest
pub fn calibrate(beats: &[Beat]) -> Option<Calibration> {
    let mut time = 0.0;
    let clear: Vec<(f64, f64)> = beats
        .iter()
        .filter_map(|beat| {
            time += f64::from(beat.gap) / 1000.0;
            (beat.quality >= SURE).then_some((time, f64::from(beat.gap)))
        })
        .collect();
    let kept = without_slips(&clear);
    if kept.len() < ENOUGH {
        return None;
    }
    let numbers = numbers(&kept)?;
    Some(Calibration { score: score(&numbers), numbers })
}

/// A missed or an extra beat stands out from the average, and from the one before it
fn without_slips(beats: &[(f64, f64)]) -> Vec<(f64, f64)> {
    let near = |gap: f64, other: f64| (gap - other).abs() <= 0.2 * other;
    let possible: Vec<_> = beats.iter().copied().filter(|(_, gap)| (400.0..=1400.0).contains(gap)).collect();
    if possible.is_empty() {
        return possible;
    }
    let usual = mean(possible.iter().map(|(_, gap)| *gap));
    let mut before = None;
    let mut kept = possible;
    kept.retain(|&(_, gap)| {
        let fits = near(gap, usual) && before.is_none_or(|before| near(gap, before));
        if near(gap, usual) {
            before = Some(gap);
        }
        fits
    });
    kept
}

fn numbers(beats: &[(f64, f64)]) -> Option<[f32; 10]> {
    let gaps: Vec<f64> = beats.iter().map(|(_, gap)| *gap).collect();
    let rates: Vec<f64> = gaps.iter().map(|gap| 60_000.0 / gap).collect();
    let steps: Vec<f64> = gaps.windows(2).map(|pair| pair[1] - pair[0]).collect();

    // The most common gap, in groups of 20 ms. Of several equally common ones the middle one.
    let group = |gap: f64| (gap / 20.0).floor() as usize;
    let least = group(gaps.iter().copied().fold(f64::MAX, f64::min));
    let most = group(gaps.iter().copied().fold(0.0, f64::max));
    let mut groups = vec![0usize; most - least + 1];
    for gap in &gaps {
        groups[group(*gap) - least] += 1;
    }
    let highest = *groups.iter().max()?;
    let peaks: Vec<usize> = (0..groups.len()).filter(|&at| groups[at] == highest).collect();
    let peak = mean(peaks.iter().map(|&at| at as f64)).round() as usize;

    // The two widths of the cloud when every gap is drawn against the next one
    let short = variance(&steps) / 2.0;
    let long = 2.0 * variance(&gaps) - short;
    if long <= 0.0 {
        return None;
    }
    let [slow, low, high] = powers(beats)?;
    let all = slow + low + high;
    let spread = variance(&rates).sqrt();
    if all <= 0.0 || !(1.0..=20.0).contains(&spread) {
        return None;
    }
    let found = [
        groups[peak] as f64,
        spread,
        ((most - least) * 20) as f64,
        100.0 * slow / all,
        mean(steps.iter().map(|step| step * step)).sqrt(),
        ((least + peak) * 20) as f64,
        (short / long).sqrt(),
        high,
        low,
        100.0 * low / all,
    ];
    Some(found.map(|number| number as f32))
}

/// How strongly the gaps swing: below 0.04 Hz, up to 0.15 Hz, and with the breath, up to 0.4 Hz
fn powers(beats: &[(f64, f64)]) -> Option<[f64; 3]> {
    const EVERY: f64 = 0.5;
    const STEPS_PER_HERTZ: f64 = 64.0;
    let (start, end) = (beats.first()?.0, beats.last()?.0);
    // Beats do not come evenly: a value for every half second, on the line between the two beats around it
    let count = ((end - start) / EVERY) as usize + 1;
    let mut after = 1;
    let mut even: Vec<f64> = (0..count)
        .map(|index| {
            let at = start + index as f64 * EVERY;
            while after + 1 < beats.len() && beats[after].0 < at {
                after += 1;
            }
            let ((t0, g0), (t1, g1)) = (beats[after - 1], beats[after]);
            g0 + (g1 - g0) * (at - t0) / (t1 - t0)
        })
        .collect();

    // Without the slope of the whole minute, and faded in and out
    let length = even.len() as f64;
    let middle = (length - 1.0) / 2.0;
    let level = mean(even.iter().copied());
    let across: f64 = (0..even.len()).map(|index| (index as f64 - middle).powi(2)).sum();
    let slope = even.iter().enumerate().map(|(index, value)| (index as f64 - middle) * value).sum::<f64>() / across;
    for (index, value) in even.iter_mut().enumerate() {
        let fade = 0.5 * (1.0 - (2.0 * PI * (index as f64 + 1.0) / (length + 1.0)).cos());
        *value = (*value - level - slope * (index as f64 - middle)) * fade;
    }

    let mut found = [0.0; 3];
    for step in 0..=(0.4 * STEPS_PER_HERTZ) as usize {
        let hertz = step as f64 / STEPS_PER_HERTZ;
        let (mut across, mut up) = (0.0, 0.0);
        for (index, value) in even.iter().enumerate() {
            let (sin, cos) = (2.0 * PI * hertz * index as f64 * EVERY).sin_cos();
            across += value * cos;
            up += value * sin;
        }
        let band = if hertz < 0.04 { 0 } else if hertz < 0.15 { 1 } else { 2 };
        found[band] += (across * across + up * up) / length / STEPS_PER_HERTZ;
    }
    Some(found)
}

/// Which number counts, what it usually is, how much that differs between people, and its weight
const MODEL: [(usize, f32, f32, f32); 6] = [
    (0, 19.381_044, 9.474_176, 0.166_055_23),
    (1, 5.544_183_7, 1.930_852_3, 0.243_992_79),
    (4, 32.975_01, 16.267_557, -0.070_959_41),
    (5, 677.911, 130.614_85, -0.206_091_15),
    (7, 147.999_15, 170.241_58, -0.145_794_88),
    (8, 208.324_25, 245.643_42, -0.097_869_16),
];

/// 15 to 90, on the same scale as the scores of the watch
fn score(numbers: &[f32; 10]) -> u8 {
    let level: f32 = 3.835_272 + MODEL.iter().map(|&(at, usual, spread, weight)| (numbers[at] - usual) / spread * weight).sum::<f32>();
    (level.clamp(0.0, 7.0) * 14.0 + 1.5).clamp(15.0, 90.0) as u8
}

#[cfg(test)]
pub mod tests {
    use super::*;

    /// A made-up heart: gaps around `middle`, swinging `swing` ms with a breath every `breath` seconds
    pub fn heart(middle: f64, swing: f64, breath: f64) -> Vec<Beat> {
        let mut time = 0.0;
        let mut all = Vec::new();
        while time < 60.0 {
            let gap = middle + swing * (2.0 * PI * time / breath).sin();
            time += gap / 1000.0;
            all.push(Beat { gap: gap as u16, quality: 100 });
        }
        all
    }

    #[test]
    fn a_heart_that_follows_the_breath() {
        let found = calibrate(&heart(850.0, 60.0, 4.0)).unwrap();
        let [_, spread, range, slow, steps, common, shape, high, low, _] = found.numbers;
        assert!((2.0..5.0).contains(&spread), "{spread}");
        assert!((100.0..=140.0).contains(&range), "{range}");
        assert!((780.0..=920.0).contains(&common), "{common}");
        assert!((50.0..=60.0).contains(&steps), "{steps}");
        assert!(slow < 1.0 && high > 50.0 * low, "slow {slow} low {low} high {high}");
        assert!(shape > 0.5, "{shape}");
        assert!((15..=90).contains(&found.score));
    }

    #[test]
    fn slow_swings_are_told_from_the_breath() {
        let [.., high, low, share] = calibrate(&heart(850.0, 60.0, 10.0)).unwrap().numbers;
        assert!(low > 50.0 * high && share > 90.0, "low {low} high {high} share {share}");
    }

    /// A sine wave of a known height has a known power: height² / 2, and the fading leaves 3/8 of it
    #[test]
    fn the_power_is_right() {
        let beats: Vec<(f64, f64)> = (0..121).map(|n| (n as f64 * 0.5, 800.0 + 40.0 * (2.0 * PI * 0.25 * n as f64 * 0.5).sin())).collect();
        let [slow, low, high] = powers(&beats).unwrap();
        // One side of the spectrum, for values every half second: half of the power, times two for the step
        let whole = 40.0f64.powi(2) / 2.0 * 0.375;
        assert!((high - whole).abs() < 0.03 * whole, "{high} {whole}");
        assert!(slow + low < 0.01 * high);
    }

    #[test]
    fn a_fast_even_heart_is_more_stressed_than_a_slow_lively_one() {
        let [tense, calm] = [heart(560.0, 25.0, 4.0), heart(950.0, 90.0, 5.0)].map(|beats| calibrate(&beats).unwrap().score);
        assert!(tense > calm + 10, "{tense} {calm}");
    }

    #[test]
    fn slips_change_little_and_too_few_beats_are_refused() {
        let clean = heart(850.0, 60.0, 4.0);
        let mut slipped = clean.clone();
        slipped[20].gap = 1700;
        slipped[40].gap = 420;
        slipped[41].quality = 40;
        let (clean, slipped) = (calibrate(&clean).unwrap(), calibrate(&slipped).unwrap());
        assert!(clean.score.abs_diff(slipped.score) <= 3);
        assert_eq!(calibrate(&heart(850.0, 60.0, 4.0)[..25]), None);
        assert_eq!(calibrate(&[]), None);
        // As if the watch lay on a table
        assert_eq!(calibrate(&[Beat { gap: 850, quality: 100 }; 70]), None);
    }

    #[test]
    fn what_the_watch_gets() {
        let found = Calibration { score: 41, numbers: [1.0; 10] };
        let request = on_request(&found, 7200);
        assert_eq!((request.int(0x01), request.int(0x02), request.int(0x04)), (Some(1), Some(41), Some(7200)));
        let numbers = request.value(0x03).unwrap();
        assert_eq!((numbers.len(), &numbers[..4], &numbers[40..]), (48, &1f32.to_be_bytes()[..], &[0; 8][..]));
        assert_eq!(off_request().int(0x01), Some(2));
    }
}
