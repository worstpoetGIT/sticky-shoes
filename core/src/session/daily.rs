//! The weather for the watch, and finding watch and phone

use super::*;
use crate::find;
use crate::weather::{self, Abilities, Weather};

/// One after the other. Without an answer the watch does not know a part, and the rest still goes.
const STEPS: [u8; 7] = [
    weather::START,
    weather::UNIT,
    weather::ABILITIES,
    weather::MORE_ABILITIES,
    weather::SUN_ABILITIES,
    weather::NOW,
    weather::FORECAST,
];

pub struct Bringing {
    weather: Weather,
    able: Abilities,
    step: usize,
    /// Whether the watch took the weather of now
    taken: bool,
}

impl Bringing {
    pub(super) fn command(&self) -> u8 {
        STEPS[self.step]
    }
}

impl Session {
    /// Ends with `WeatherDone`. Only once `Ready`.
    pub fn send_weather(&mut self, weather: Weather) -> Output {
        let able = Abilities { uv: self.support.uv, hourly: self.support.hourly, ..Abilities::default() };
        let bringing = Box::new(Bringing { weather, able, step: 0, taken: false });
        self.begin(Stage::Weather(bringing), weather::SERVICE, weather::START, weather::start())
    }

    /// `reply` is `None` when the watch stayed silent
    pub(super) fn weather_answered(&mut self, out: &mut Output, mut bringing: Box<Bringing>, reply: Option<&Tlv>) -> Result<(), Failure> {
        // With new weather it may ask anew
        self.weather_asks = 0;
        let code = reply.and_then(|reply| reply.int(0x7F));
        let yes = reply.is_some() && code.is_none_or(|code| code == SUCCESS || code == weather::ALSO_YES);
        let bits = reply.and_then(|reply| reply.int(0x01)).unwrap_or(0);
        match bringing.command() {
            weather::START if !yes => {
                let why = code.map_or_else(|| "did not answer".to_string(), |code| format!("does not want the weather (code {code})"));
                self.settle(out, Event::WeatherDone { problem: Some(format!("The watch {why}.")) });
                return Ok(());
            }
            weather::ABILITIES => bringing.able.first = bits as u8,
            weather::MORE_ABILITIES => bringing.able.more = bits as u16,
            weather::SUN_ABILITIES => bringing.able.sun = bits as u32,
            weather::NOW => bringing.taken = yes,
            _ => {}
        }
        bringing.step += 1;
        if bringing.step == STEPS.len() {
            let problem = (!bringing.taken).then(|| "The watch did not confirm the weather.".to_string());
            self.settle(out, Event::WeatherDone { problem });
            return Ok(());
        }
        let command = bringing.command();
        let request = match command {
            weather::UNIT => weather::unit(),
            weather::NOW => weather::now(&bringing.weather, bringing.able),
            weather::FORECAST => weather::forecast(&bringing.weather, bringing.able),
            _ => weather::ask_abilities(),
        };
        self.stage = Stage::Weather(bringing);
        self.send(out, weather::SERVICE, command, request, 4)
    }

    /// The watch asks for the weather by itself, also while something else is going on
    pub(super) fn weather_message(&mut self, packet: &Packet, out: &mut Output) -> Result<(), Failure> {
        let Ok(message) = self.open(packet) else { return Ok(()) };
        if packet.command == weather::ASK {
            // The watch answers our answer with the same command. Answering that too went on without end, three times a second.
            self.weather_asks = self.weather_asks.saturating_add(1);
            if self.weather_asks > 1 {
                // Once for the log, to see what it says
                if self.weather_asks == 2 {
                    self.overheard(packet, out);
                }
                return Ok(());
            }
            // This one is never encrypted
            let heard = Tlv::new().with(0x01, (SUCCESS as u32).to_be_bytes());
            out.frames.push(Packet { service: weather::SERVICE, command: weather::ASK, body: heard.serialize() }.serialize());
            out.events.push(Event::WeatherAsked);
        } else if message.int(0x7F) == Some(weather::WANTED) {
            out.events.push(Event::WeatherAsked);
        } else {
            self.overheard(packet, out);
        }
        Ok(())
    }

    /// Goes in between, and is not answered
    pub fn tell_position(&mut self, latitude: f64, longitude: f64, now: u32) -> Output {
        let place = weather::position(latitude, longitude, now);
        self.tell_aside(weather::POSITION_SERVICE, weather::POSITION, place)
    }

    /// The phone was found, so the watch can stop looking
    pub fn phone_found(&mut self) -> Output {
        self.tell_aside(find::PHONE, find::FOUND, Some(find::found()))
    }

    fn tell_aside(&mut self, service: u8, command: u8, body: Option<Tlv>) -> Output {
        let mut out = Output::default();
        if self.session_key.is_some()
            && !matches!(self.stage, Stage::Dead)
            && let Some(body) = body
            && let Err(failure) = self.send_aside(&mut out, service, command, body)
        {
            self.fail(&mut out, failure);
        }
        out
    }

    /// Lets the watch ring, or be quiet again. Ends with `FindAnswered`. Only once `Ready`.
    pub fn find_watch(&mut self, ring: bool) -> Output {
        self.begin(Stage::Find { ring }, goals::SERVICE, goals::CONFIG, find::watch_request(ring))
    }

    pub(super) fn phone_wanted(&mut self, packet: &Packet, out: &mut Output) {
        let Ok(message) = self.open(packet) else { return };
        if packet.command == find::LOOKING {
            out.events.push(Event::PhoneWanted(message.int(0x01) == Some(1)));
        } else {
            self.overheard(packet, out);
        }
    }
}
