//! Bringing a planned route to the watch

use super::apps::Uploaded;
use super::*;
use crate::apps::{self, Upload};
use crate::course::{self, Answer, Course};
use crate::water_app;

/// After the last piece, for the watch to say that it has it
const PATIENCE: u64 = 25;
const RECEIVED: u64 = 0xCF;

pub struct Sending {
    course: Course,
    /// Of the offer
    sequence: u16,
    /// Once the watch wants it
    upload: Option<Upload>,
    whole: bool,
}

impl Session {
    /// Ends with `CourseDone`. Only once `Ready`.
    pub fn send_course(&mut self, course: Course) -> Output {
        if matches!(self.stage, Stage::Ready) && !self.support.courses {
            let mut out = Output::default();
            self.settle(&mut out, Event::CourseDone { sure: false, problem: Some("This watch cannot take routes.".into()) });
            return out;
        }
        self.messages = self.messages % 32_000 + 1;
        let (sequence, offer) = (self.messages, course.offer(self.messages));
        let sending = Sending { course, sequence, upload: None, whole: false };
        let mut out = self.begin(Stage::Course(Box::new(sending)), water_app::SERVICE, water_app::MESSAGE, offer);
        out.timeout = out.timeout.map(|_| 12);
        out
    }

    fn course_over(&mut self, out: &mut Output, sure: bool, problem: Option<String>) {
        self.settle(out, Event::CourseDone { sure, problem });
    }

    /// A message of the watch while a route is on its way. False when it is about something else.
    pub(super) fn course_message(&mut self, message: &Tlv, out: &mut Output) -> Result<bool, Failure> {
        let Stage::Course(sending) = &mut self.stage else { return Ok(false) };
        if message.int(0x01) != Some(u64::from(water_app::DATA)) {
            if message.int(0x02) != Some(u64::from(sending.sequence)) {
                return Ok(false);
            }
            // Only that the offer has arrived: whether it is wanted comes in a message of its own
            let code = message.int(0x08).map(|code| code & 0xFF);
            if let Some(code) = code.filter(|&code| code != RECEIVED && sending.upload.is_none()) {
                self.course_over(out, false, Some(format!("The watch did not listen to the route (code {code}).")));
            }
            return Ok(true);
        }
        match course::read(message) {
            None => return Ok(false),
            Some(Answer::Wanted { points }) if sending.upload.is_none() => {
                self.messages = self.messages % 32_000 + 1;
                let upload = Upload::new(sending.course.upload(self.messages, points));
                let request = course::file_request(upload.size());
                sending.upload = Some(upload);
                self.send(out, apps::UPLOAD, apps::FILE, request, PATIENCE)?;
            }
            Some(Answer::Wanted { .. }) => {}
            Some(Answer::Stored) => self.course_over(out, true, None),
            Some(Answer::Refused { offered: true }) => {
                let why = "The watch does not want the route now. Is a workout running on it, or are there many routes on it already?";
                self.course_over(out, false, Some(why.into()));
            }
            Some(Answer::Refused { offered: false }) => {
                self.course_over(out, false, Some("The watch got the route but could not read it.".into()));
            }
        }
        Ok(true)
    }

    /// Also when the watch asks before its own answer has come
    pub(super) fn course_upload(&mut self, packet: &Packet, out: &mut Output) -> Result<(), Failure> {
        let message = self.open(packet)?;
        let Stage::Course(mut sending) = std::mem::replace(&mut self.stage, Stage::Ready) else { return Ok(()) };
        let Some(upload) = &mut sending.upload else {
            self.stage = Stage::Course(sending);
            return Ok(());
        };
        match self.upload_step(out, upload, packet.command, &message)? {
            Uploaded::Refused(why) => {
                self.course_over(out, false, Some(why));
                return Ok(());
            }
            Uploaded::Whole => {
                sending.whole = true;
                out.timeout = Some(PATIENCE);
            }
            Uploaded::Going => {}
        }
        self.stage = Stage::Course(sending);
        Ok(())
    }

    pub(super) fn course_silent(&mut self, out: &mut Output) {
        let Stage::Course(sending) = &self.stage else { return };
        // All of it is there, only the last word is missing
        let whole = sending.whole;
        self.course_over(out, false, (!whole).then(|| "The watch stopped answering. Please try again.".into()));
    }
}
