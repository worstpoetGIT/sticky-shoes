//! Looking which maps are on the watch, bringing one, and removing one

use super::apps::Uploaded;
use super::*;
use crate::apps::{self, Upload};
use crate::maps::{self, OnWatch, Said};
use crate::water_app;

const RECEIVED: u64 = 0xCF;
const PATIENCE: u64 = 12;
/// Between two looks whether the watch has worked through a new map
const AGAIN: u64 = 10;

pub struct NewMap {
    pub id: u64,
    pub file: Upload,
    version: u32,
}

impl NewMap {
    /// `None` when it is not a map, or has a number that could be one of Huawei's
    pub fn new(id: u64, file: Upload) -> Option<Self> {
        let version = maps::version(&file).filter(|_| id >= maps::OURS)?;
        Some(NewMap { id, file, version })
    }
}

enum Step {
    Listing,
    Offered,
    Sending,
    /// It has all of it. How often it is still asked for its list.
    Reading { left: u64 },
    Removing,
}

pub enum Wish {
    Look,
    Bring(Box<NewMap>),
    Remove(u64),
}

pub struct Mapping {
    wish: Wish,
    step: Step,
    sequence: u16,
    country: String,
    found: Vec<OnWatch>,
}

impl Session {
    /// Ends with `MapsDone`. `country`: two letters. Only once `Ready`.
    pub fn maps(&mut self, wish: Wish, country: &str) -> Output {
        let mut out = Output::default();
        if !matches!(self.stage, Stage::Ready) {
            return out;
        }
        if !self.support.maps {
            self.maps_over(&mut out, Some("This watch cannot take maps.".into()));
            return out;
        }
        let mapping = Mapping { wish, step: Step::Listing, sequence: 0, country: country.to_string(), found: Vec::new() };
        let sequence = self.next_message();
        let asked = self
            .send_aside(&mut out, water_app::SERVICE, water_app::MESSAGE, maps::friendly(sequence, country))
            .and_then(|()| self.ask_maps(&mut out, Box::new(mapping)));
        if let Err(failure) = asked {
            self.fail(&mut out, failure);
        }
        out
    }

    fn next_message(&mut self) -> u16 {
        self.messages = self.messages % 32_000 + 1;
        self.messages
    }

    fn tell_maps(&mut self, out: &mut Output, mut mapping: Box<Mapping>, request: impl FnOnce(u16) -> Tlv) -> Result<(), Failure> {
        mapping.sequence = self.next_message();
        let request = request(mapping.sequence);
        self.stage = Stage::Maps(mapping);
        self.send(out, water_app::SERVICE, water_app::MESSAGE, request, PATIENCE)
    }

    fn ask_maps(&mut self, out: &mut Output, mut mapping: Box<Mapping>) -> Result<(), Failure> {
        mapping.found.clear();
        self.tell_maps(out, mapping, maps::list)
    }

    fn maps_over(&mut self, out: &mut Output, problem: Option<String>) {
        self.settle(out, Event::MapsDone { problem });
    }

    /// False when it is about something else
    pub(super) fn maps_message(&mut self, message: &Tlv, out: &mut Output) -> Result<bool, Failure> {
        let Stage::Maps(mapping) = &self.stage else { return Ok(false) };
        if message.int(0x01) != Some(u64::from(water_app::DATA)) {
            if message.int(0x02) != Some(u64::from(mapping.sequence)) {
                return Ok(false);
            }
            let code = message.int(0x08).map(|code| code & 0xFF);
            if let Some(code) = code.filter(|&code| code != RECEIVED) {
                self.maps_over(out, Some(format!("The maps of the watch did not answer (code {code}).")));
            }
            return Ok(true);
        }
        let Some(said) = maps::read(message) else { return Ok(false) };
        let Stage::Maps(mut mapping) = std::mem::replace(&mut self.stage, Stage::Ready) else { return Ok(false) };
        match (said, &mapping.step) {
            (Said::Country, _) => {
                let sequence = self.next_message();
                self.send_aside(out, water_app::SERVICE, water_app::MESSAGE, maps::friendly(sequence, &mapping.country))?;
                self.stage = Stage::Maps(mapping);
            }
            (Said::Maps { all, maps }, Step::Listing | Step::Reading { .. }) => {
                mapping.found.extend(maps);
                if mapping.found.len() < all {
                    out.timeout = Some(PATIENCE);
                    self.stage = Stage::Maps(mapping);
                } else {
                    self.maps_listed(out, mapping)?;
                }
            }
            (Said::Offered(0), Step::Offered) => {
                let Wish::Bring(map) = &mapping.wish else { return Ok(true) };
                let request = maps::file_request(map.id, map.file.size());
                mapping.step = Step::Sending;
                self.stage = Stage::Maps(mapping);
                self.send(out, apps::UPLOAD, apps::FILE, request, 35)?;
            }
            (Said::Offered(code), Step::Offered) => self.maps_over(out, Some(maps::why_not(code))),
            (Said::Removed(true), Step::Removing) => {
                // Shown as the watch has it, not as it should be
                (mapping.wish, mapping.step) = (Wish::Look, Step::Listing);
                self.ask_maps(out, mapping)?;
            }
            (Said::Removed(false), Step::Removing) => self.maps_over(out, Some("The watch did not remove the map.".into())),
            _ => self.stage = Stage::Maps(mapping),
        }
        Ok(true)
    }

    fn maps_listed(&mut self, out: &mut Output, mut mapping: Box<Mapping>) -> Result<(), Failure> {
        let has = |id: u64, version: Option<u32>| mapping.found.iter().any(|map| map.id == id && version.is_none_or(|wanted| map.version == wanted));
        match (&mapping.wish, &mapping.step) {
            (Wish::Bring(map), Step::Listing) if !has(map.id, Some(map.version)) => {
                let (size, there, country) = (map.file.size(), has(map.id, None), mapping.country.clone());
                mapping.step = Step::Offered;
                self.tell_maps(out, mapping, |sequence| maps::offer(sequence, &country, size, there))
            }
            (Wish::Bring(map), Step::Reading { .. }) if !has(map.id, Some(map.version)) => {
                out.timeout = Some(AGAIN);
                self.stage = Stage::Maps(mapping);
                Ok(())
            }
            (&Wish::Remove(id), Step::Listing) if has(id, None) => {
                mapping.step = Step::Removing;
                self.tell_maps(out, mapping, |sequence| maps::remove(sequence, id))
            }
            _ => {
                out.events.push(Event::Maps(mapping.found));
                self.maps_over(out, None);
                Ok(())
            }
        }
    }

    pub(super) fn maps_upload(&mut self, packet: &Packet, out: &mut Output) -> Result<(), Failure> {
        let message = self.open(packet)?;
        let Stage::Maps(mut mapping) = std::mem::replace(&mut self.stage, Stage::Ready) else { return Ok(()) };
        let (Wish::Bring(map), Step::Sending) = (&mut mapping.wish, &mapping.step) else {
            self.stage = Stage::Maps(mapping);
            return Ok(());
        };
        match self.upload_step(out, &mut map.file, packet.command, &message)? {
            Uploaded::Refused(why) => {
                self.maps_over(out, Some(why));
                return Ok(());
            }
            Uploaded::Whole => {
                // Huawei Health gives it 5 seconds for every MB, and half a minute
                mapping.step = Step::Reading { left: (30 + 5 * (map.file.size() as u64 >> 20)).div_ceil(AGAIN) };
                out.events.push(Event::AppProgress { sending: false, percent: 0 });
                out.timeout = Some(AGAIN);
            }
            Uploaded::Going => {}
        }
        self.stage = Stage::Maps(mapping);
        Ok(())
    }

    pub(super) fn maps_silent(&mut self, out: &mut Output) -> Result<(), Failure> {
        let Stage::Maps(mut mapping) = std::mem::replace(&mut self.stage, Stage::Ready) else { return Ok(()) };
        match mapping.step {
            Step::Reading { left: 1.. } => {
                if let Step::Reading { left } = &mut mapping.step {
                    *left -= 1;
                }
                self.ask_maps(out, mapping)
            }
            Step::Reading { .. } => {
                self.maps_over(out, Some("The watch got the map but does not list it. Restart the watch and look again.".into()));
                Ok(())
            }
            _ => {
                self.maps_over(out, Some("The watch stopped answering. Please try again.".into()));
                Ok(())
            }
        }
    }
}
