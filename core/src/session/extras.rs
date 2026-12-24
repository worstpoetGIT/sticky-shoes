//! Watch faces, and the music of the phone

use super::*;
use crate::faces::{self, Face};
use crate::music::{self, Playing};

/// Where showing another face stands
pub enum Look {
    /// `wanted`: the face that should be shown by now
    List { wanted: Option<String> },
    Names { faces: Vec<Face>, problem: Option<String> },
    Show { wanted: String },
}

impl Session {
    /// Ends with `FacesDone`, like the one below. Only once `Ready`.
    pub fn faces(&mut self) -> Output {
        self.begin(Stage::Faces(Look::List { wanted: None }), faces::SERVICE, faces::LIST, faces::list_request())
    }

    pub fn show_face(&mut self, id: &str, version: &str) -> Output {
        let stage = Stage::Faces(Look::Show { wanted: id.to_string() });
        self.begin(stage, faces::SERVICE, faces::SHOW, faces::show_request(id, version))
    }

    pub(super) fn faces_command(look: &Look) -> u8 {
        match look {
            Look::List { .. } => faces::LIST,
            Look::Names { .. } => faces::NAMES,
            Look::Show { .. } => faces::SHOW,
        }
    }

    /// `reply` is `None` when the watch stayed silent
    pub(super) fn faces_message(&mut self, out: &mut Output, look: Look, reply: Option<&Tlv>) -> Result<(), Failure> {
        let refused = reply.and_then(|reply| reply.int(0x7F)).filter(|&code| code != SUCCESS);
        match look {
            // Refused or silent: the list tells what the watch shows now
            Look::Show { wanted } => {
                self.stage = Stage::Faces(Look::List { wanted: Some(wanted) });
                self.send(out, faces::SERVICE, faces::LIST, faces::list_request(), 6)
            }
            Look::List { wanted } => {
                let Some(faces) = reply.and_then(faces::list) else {
                    let why = refused.map_or_else(String::new, |code| format!(" (code {code})"));
                    self.faces_done(out, Some(format!("The watch did not say which faces it has{why}.")));
                    return Ok(());
                };
                let shown = |id: &String| faces.iter().any(|face| face.current && face.id == *id);
                let problem = wanted.filter(|id| !shown(id)).map(|_| "The watch did not change its face.".to_string());
                let request = faces::names_request(&faces);
                self.stage = Stage::Faces(Look::Names { faces, problem });
                self.send(out, faces::SERVICE, faces::NAMES, request, 5)
            }
            Look::Names { mut faces, problem } => {
                if let Some(reply) = reply {
                    faces::add_names(&mut faces, reply);
                }
                out.events.push(Event::Faces(faces));
                self.faces_done(out, problem);
                Ok(())
            }
        }
    }

    fn faces_done(&mut self, out: &mut Output, problem: Option<String>) {
        self.settle(out, Event::FacesDone { problem });
    }

    /// Whatever else is going on, this goes in between
    pub fn tell_music(&mut self, now: &Playing) -> Output {
        let mut out = Output::default();
        if self.session_key.is_some()
            && !matches!(self.stage, Stage::Dead)
            && let Err(failure) = self.send_aside(&mut out, music::SERVICE, music::PLAYING, music::playing(now))
        {
            self.fail(&mut out, failure);
        }
        out
    }

    pub(super) fn music_message(&mut self, packet: &Packet, out: &mut Output) -> Result<(), Failure> {
        let Ok(message) = self.open(packet) else { return Ok(()) };
        let code = message.int(0x7F);
        match packet.command {
            music::ASK if code.is_none_or(|code| code == SUCCESS) => {
                self.send_aside(out, music::SERVICE, music::ASK, music::heard())?;
                out.events.push(Event::MusicAsked);
            }
            music::BUTTON => {
                let (button, volume) = music::pressed(&message);
                if button.is_some() || volume.is_some() {
                    self.send_aside(out, music::SERVICE, music::BUTTON, music::heard())?;
                    out.events.push(Event::MusicPressed { button, volume });
                } else {
                    self.overheard(packet, out);
                }
            }
            music::PLAYING if code == Some(SUCCESS) => {}
            _ => self.overheard(packet, out),
        }
        Ok(())
    }
}
