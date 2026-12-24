//! Installing, listing and removing apps on the watch

use super::*;
use crate::apps::{self, Install, Installed, Package, Upload};

/// Installing may take the watch a while after everything has arrived
const PATIENCE: u64 = 90;
/// Without a request for the next piece
const UPLOAD_PATIENCE: u64 = 35;

/// How an upload stands after a word of the watch
pub(super) enum Uploaded {
    Going,
    /// The watch has all of it
    Whole,
    Refused(String),
}

/// Why the list of apps is asked for
pub enum Reason {
    Look,
    /// `told`: the watch has said that it installed the app
    Installed { package: String, version: String, told: bool },
    Refused(String),
    Removed(String),
}

impl Session {
    /// All of these end with `AppsDone`. Only once `Ready`.
    pub fn apps(&mut self) -> Output {
        self.begin(Stage::Apps(Reason::Look), apps::SERVICE, apps::LIST, apps::list_request())
    }

    pub fn install(&mut self, package: Package) -> Output {
        let install = Install::new(package);
        let request = install.file_request();
        let mut out = self.begin(Stage::Install(Box::new(install)), apps::UPLOAD, apps::FILE, request);
        out.timeout = out.timeout.map(|_| UPLOAD_PATIENCE);
        out
    }

    pub fn remove_app(&mut self, package: &str) -> Output {
        let request = apps::remove_request(package);
        self.begin(Stage::Remove(package.to_string()), apps::SERVICE, apps::REMOVE, request)
    }

    /// Whether this packet belongs to what is going on now
    pub(super) fn is_about_apps(&self, packet: &Packet) -> bool {
        match self.stage {
            Stage::Apps(_) => (packet.service, packet.command) == (apps::SERVICE, apps::LIST),
            Stage::Remove(_) => packet.service == apps::SERVICE && packet.command != apps::LIST,
            Stage::Install(_) => {
                (packet.service == apps::UPLOAD && (apps::FILE..=apps::UPLOAD_ERROR).contains(&packet.command))
                    || (packet.service, packet.command) == (apps::SERVICE, apps::STATUS)
            }
            _ => false,
        }
    }

    pub(super) fn apps_message(&mut self, packet: &Packet, out: &mut Output) -> Result<(), Failure> {
        let message = self.open(packet)?;
        match std::mem::replace(&mut self.stage, Stage::Ready) {
            Stage::Apps(reason) => {
                self.listed(out, reason, apps::list(&message));
                Ok(())
            }
            Stage::Remove(package) => self.removing(out, package, packet.command, &message),
            Stage::Install(install) if packet.service == apps::UPLOAD => {
                self.uploading(out, install, packet.command, &message)
            }
            Stage::Install(install) => self.installing(out, install, &message),
            stage => {
                self.stage = stage;
                Ok(())
            }
        }
    }

    pub(super) fn apps_timed_out(&mut self, out: &mut Output) -> Result<(), Failure> {
        match std::mem::replace(&mut self.stage, Stage::Ready) {
            Stage::Apps(reason) => {
                self.listed(out, reason, None);
                Ok(())
            }
            Stage::Remove(package) => self.look(out, Reason::Removed(package)),
            Stage::Install(install) => {
                let Install { name: package, version, .. } = *install;
                self.look(out, Reason::Installed { package, version, told: false })
            }
            stage => {
                self.stage = stage;
                Ok(())
            }
        }
    }

    fn look(&mut self, out: &mut Output, reason: Reason) -> Result<(), Failure> {
        self.stage = Stage::Apps(reason);
        self.send(out, apps::SERVICE, apps::LIST, apps::list_request(), 6)
    }

    fn removing(&mut self, out: &mut Output, package: String, command: u8, message: &Tlv) -> Result<(), Failure> {
        let refused = message.int(0x7F).filter(|&code| code != SUCCESS);
        let status = message.int(0x01).filter(|_| command == apps::STATUS);
        if let Some(code) = refused {
            return self.look(out, Reason::Refused(format!("The watch did not remove the app (code {code}).")));
        }
        match status {
            Some(apps::REMOVED) => self.look(out, Reason::Removed(package)),
            Some(apps::NOT_REMOVED) => self.look(out, Reason::Refused("The watch did not remove the app.".into())),
            // Heard, but not done yet
            _ => {
                self.stage = Stage::Remove(package);
                out.timeout = Some(6);
                Ok(())
            }
        }
    }

    /// The watch leads: it asks for the hash, the terms and piece after piece
    pub(super) fn upload_step(&mut self, out: &mut Output, upload: &mut Upload, command: u8, message: &Tlv) -> Result<Uploaded, Failure> {
        let code = message.int(0x7F).filter(|&code| code != SUCCESS);
        out.timeout = Some(UPLOAD_PATIENCE);
        match (command, code) {
            (apps::UPLOAD_ERROR, _) | (apps::FILE, Some(_)) => {
                return Ok(Uploaded::Refused(apps::explain_upload(code.unwrap_or_default())));
            }
            (apps::HASH, _) => self.send(out, apps::UPLOAD, apps::HASH, upload.hash(message), UPLOAD_PATIENCE)?,
            (apps::CONSULT, _) => self.send(out, apps::UPLOAD, apps::CONSULT, upload.consult(message), UPLOAD_PATIENCE)?,
            (apps::ASK_CHUNK, _) => {
                let Some((units, percent)) = upload.chunk(message) else {
                    return Ok(Uploaded::Refused("The watch asked for a piece that does not exist.".into()));
                };
                for unit in units {
                    self.send_unit(out, &unit, upload.encrypted)?;
                }
                out.events.push(Event::AppProgress { sending: true, percent });
            }
            (apps::RECEIVED, _) => {
                self.send(out, apps::UPLOAD, apps::RECEIVED, upload.received(), UPLOAD_PATIENCE)?;
                return Ok(Uploaded::Whole);
            }
            _ => {}
        }
        Ok(Uploaded::Going)
    }

    fn uploading(&mut self, out: &mut Output, mut install: Box<Install>, command: u8, message: &Tlv) -> Result<(), Failure> {
        match self.upload_step(out, &mut install.upload, command, message)? {
            Uploaded::Refused(why) => return self.look(out, Reason::Refused(why)),
            Uploaded::Whole => {
                out.events.push(Event::AppProgress { sending: false, percent: 0 });
                out.timeout = Some(PATIENCE);
            }
            Uploaded::Going => {}
        }
        self.stage = Stage::Install(install);
        Ok(())
    }

    fn installing(&mut self, out: &mut Output, mut install: Box<Install>, message: &Tlv) -> Result<(), Failure> {
        match message.int(0x01) {
            Some(apps::INSTALLED) => {
                let Install { name: package, version, .. } = *install;
                return self.look(out, Reason::Installed { package, version, told: true });
            }
            Some(apps::REFUSED) => return self.look(out, Reason::Refused(install.why_refused())),
            Some(percent @ 0..=100) => {
                install.percent = Some(percent);
                out.events.push(Event::AppProgress { sending: false, percent });
            }
            _ => {}
        }
        self.stage = Stage::Install(install);
        out.timeout = Some(PATIENCE);
        Ok(())
    }

    /// `apps` is `None` when the watch did not give the list
    fn listed(&mut self, out: &mut Output, reason: Reason, apps: Option<Vec<Installed>>) {
        let has = |package: &str| apps.iter().flatten().find(|app| app.package == package);
        let problem = match reason {
            Reason::Refused(why) => Some(why),
            Reason::Installed { told: true, .. } => None,
            Reason::Installed { package, version, .. } if has(&package).is_some_and(|app| app.version == version) => None,
            Reason::Installed { .. } => {
                Some("The watch stopped answering, and the app is not in its list. Please try again.".into())
            }
            Reason::Removed(package) if has(&package).is_some() => Some("The watch did not remove the app.".into()),
            Reason::Look | Reason::Removed(_) => {
                apps.is_none().then(|| "The watch did not say which apps it has.".into())
            }
        };
        out.events.extend(apps.map(Event::Apps));
        self.settle(out, Event::AppsDone { problem });
    }

    /// Encrypted as it is, not as a tag list
    fn send_unit(&mut self, out: &mut Output, unit: &[u8], encrypted: bool) -> Result<(), Failure> {
        let body = match (&self.session_key, &self.link) {
            (Some(key), Some(link)) if encrypted => {
                link::seal_bytes(unit, key, link).map_err(|_| Failure::Crypto)?.serialize()
            }
            _ => unit.to_vec(),
        };
        let packet = Packet { service: apps::UPLOAD, command: apps::CHUNK, body };
        out.frames.extend(packet.serialize_sliced(self.slice_size()));
        Ok(())
    }
}
