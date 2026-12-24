//! The music of the phone on the watch: what is playing, and the buttons. Ported from Gadgetbridge (AGPL-3.0).

use crate::link::SUCCESS;
use crate::tlv::Tlv;

pub const SERVICE: u8 = 0x25;
/// The watch asks what is playing
pub const ASK: u8 = 0x01;
pub const PLAYING: u8 = 0x02;
pub const BUTTON: u8 = 0x03;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Button {
    Play,
    Pause,
    Previous,
    Next,
    Louder,
    Softer,
}

impl Button {
    pub fn name(self) -> &'static str {
        match self {
            Button::Play => "play",
            Button::Pause => "pause",
            Button::Previous => "previous",
            Button::Next => "next",
            Button::Louder => "louder",
            Button::Softer => "softer",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Playing {
    pub artist: String,
    pub title: String,
    /// `None` when nothing is known to be there to play
    pub playing: Option<bool>,
    pub volume: u8,
    pub loudest: u8,
}

/// The button, and the volume when the watch names one
pub fn pressed(message: &Tlv) -> (Option<Button>, Option<u8>) {
    let last = |tag| message.value(tag).and_then(|value| value.last().copied());
    let button = match last(0x01) {
        Some(1) => Some(Button::Play),
        Some(2) => Some(Button::Pause),
        Some(3) => Some(Button::Previous),
        Some(4) => Some(Button::Next),
        Some(5) => Some(Button::Louder),
        Some(6) => Some(Button::Softer),
        _ => None, // 100: the watch left its music page
    };
    (button, last(0x02))
}

pub fn heard() -> Tlv {
    Tlv::new().with(0x7F, (SUCCESS as u32).to_be_bytes())
}

pub fn playing(now: &Playing) -> Tlv {
    let state = match now.playing {
        Some(true) => 3,
        Some(false) => 2,
        None => 0,
    };
    Tlv::new()
        .with(0x01, now.artist.as_bytes())
        .with(0x02, now.title.as_bytes())
        .with(0x03, [state])
        .with(0x04, [now.loudest])
        .with(0x05, [now.volume])
}
